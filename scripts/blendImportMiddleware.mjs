import { execFile } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { access, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const script = fileURLToPath(new URL('./blender_extract.py', import.meta.url));
const maxUpload = 512 * 1024 * 1024;
const maxOutput = 32 * 1024 * 1024;
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const localAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

async function findBlender() {
  if (process.env.BLENDER_EXECUTABLE) return process.env.BLENDER_EXECUTABLE;
  const macApp = '/Applications/Blender.app/Contents/MacOS/Blender';
  if (process.platform === 'darwin' && await access(macApp).then(() => true, () => false)) {
    return macApp;
  }
  return 'blender';
}

function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function isLocalRequest(req) {
  if (!localAddresses.has(req.socket.remoteAddress)) return false;
  try {
    const url = new URL(`http://${req.headers.host}`);
    return localHosts.has(url.hostname) && req.headers.origin === url.origin;
  } catch {
    return false;
  }
}

export function blendImportPlugin() {
  let busy = false;
  const attach = (server) => {
    server.middlewares.use(async (req, res, next) => {
      if (req.url !== '/api/import-blend') return next();
      if (req.method !== 'POST') return reply(res, 405, { error: 'POST が必要です。' });
      if (!isLocalRequest(req)) return reply(res, 403, { error: 'localhost で Web アプリを開いてください。' });
      if (req.headers['content-type'] !== 'application/octet-stream') {
        return reply(res, 415, { error: '.blend ファイルを選択してください。' });
      }
      const size = Number(req.headers['content-length']);
      if (!Number.isSafeInteger(size) || size < 1 || size > maxUpload) {
        return reply(res, 413, { error: '.blend ファイルは 512 MiB 以下にしてください。' });
      }
      if (busy) return reply(res, 409, { error: '別の .blend ファイルを読み込み中です。' });

      busy = true;
      let dir;
      let bytes = 0;
      const controller = new AbortController();
      const cancel = () => { if (!res.writableEnded) controller.abort(); };
      res.on('close', cancel);
      try {
        dir = await mkdtemp(join(tmpdir(), 'shadergraph-blend-'));
        const input = join(dir, 'project.blend');
        const output = join(dir, 'graphs.json');
        const limit = new Transform({
          transform(chunk, encoding, done) {
            bytes += chunk.length;
            done(bytes > size ? new Error('Invalid upload size') : null, chunk);
          }
        });
        await pipeline(req, limit, createWriteStream(input), { signal: controller.signal });

        await run(await findBlender(), [
          '--background', '--factory-startup', '--disable-autoexec',
          input, '--python-exit-code', '1', '--python', script, '--', output
        ], { timeout: 120_000, maxBuffer: 1024 * 1024, windowsHide: true, signal: controller.signal });

        if ((await stat(output)).size > maxOutput) {
          return reply(res, 413, { error: '抽出したノードツリーのサイズが上限を超えています。' });
        }
        const project = JSON.parse(await readFile(output, 'utf8'));
        reply(res, 200, project);
      } catch (error) {
        if (res.destroyed) return;
        const message = error.code === 'ENOENT'
          ? 'Blender が見つかりません。BLENDER_EXECUTABLE に実行ファイルのパスを指定してください。'
          : 'Blender で .blend を開けませんでした。使用中の Blender がファイルに対応しているか確認してください。';
        server.config.logger.error(`[blend-import] ${error.message}`);
        reply(res, 422, { error: message });
      } finally {
        res.off('close', cancel);
        busy = false;
        if (dir) await rm(dir, { recursive: true, force: true }).catch(error => server.config.logger.error(error.message));
      }
    });
  };

  return { name: 'local-blend-import', configureServer: attach, configurePreviewServer: attach };
}
