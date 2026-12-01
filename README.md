# ShaderGraph-Web

ShaderGraph-Webは、ReactとViteを使って構築されたWebベースのノードエディターアプリケーションです。スタイリングには Tailwind CSS を、バックエンドサービスにはFirebaseを使用しています。

## プロジェクト構造

```text
.
├── .env
├── .gitignore
├── index.html
├── package-lock.json
├── package.json
├── postcss.config.js
├── README.md
├── tailwind.config.js
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── api/
    │   ├── firebase-sample.js
    │   └── firebase.js
    ├── components/
    │   ├── Canvas.jsx
    │   ├── Inspector.jsx
    │   ├── Node.jsx
    │   ├── ShareModal.jsx
    │   └── Toolbar.jsx
    └── hooks/
        └── useGraph.js
```

## セットアップ

### 前提条件

- Node.js 18 以上（推奨: LTS）
- npm が利用可能であること

### 1. 依存関係をインストール

```bash
npm install
```

### 2. 環境変数を設定

Firebase 接続のため、プロジェクトルートの `.env` に以下を設定してください。

```bash
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
```

補足:
- 参照先は `src/api/firebase.js` です。
- `src/api/firebase-sample.js` はサンプルであり、本番値を直書きしないでください。

## 実行

### 開発サーバー

```bash
npm run dev
```

表示されたローカル URL をブラウザで開いてください。

### 本番ビルド

```bash
npm run build
```

### 本番ビルドの確認

```bash
npm run preview
```

## ノードグラフの読み込み

Unity の `.shadergraph` は、ツールバーのアップロードボタンから読み込めます。

### Blender の `.blend` を直接開く

1. Blender 4.2 以降をインストールした端末で `npm run dev` を実行し、`http://localhost:5173` を開きます。
2. ツールバーのアップロードボタンで `.blend` を選びます。
3. 必要なツリーにチェックを入れて読み込みます。「すべて選択」の状態なら一括で取り込めます。対象はマテリアル、ワールド、ライト、シーン、ノードグループです。
4. ツールバーの「ノードツリー」で切り替えます。編集中の内容はページを開いている間、ツリーごとに保持されます。共有または埋め込みには、表示中のツリーを個別に保存してから共有ボタンを使います。

ローカルサーバーが Blender をバックグラウンドで起動し、ノードツリーを抽出します。macOS の標準インストール先または PATH 上の `blender` を使用します。別の場所にある場合は、起動前に環境変数 `BLENDER_EXECUTABLE` に実行ファイルのパスを設定してください。`npm run preview` でもローカルで利用できます。外部ファイルを参照するライブラリのノードツリーを取り込みたい場合は、参照先の `.blend` を選ぶか、先に対象のデータをプロジェクトに含めてください。

### `.blender.json` を開く

静的ホスティングで公開した Web アプリでは、[書き出しアドオン](scripts/blender_node_export.py) を Blender の「プリファレンス → アドオン → ディスクからインストール」で有効にします。対象エディターの「ノード → Export to ShaderGraph-Web」から保存した `.blender.json` を Web アプリで読み込みます。

ツールバーで Blender のプリセットを選ぶと、`+` または Space キーから代表的なノードを検索して追加できます。

Blender から読み込んだ入力値はノード上とインスペクターで確認できます。接続済みの入力には、インスペクターに未接続時の値が表示されます。以前に読み込んだグラフの値を確認するには、元の `.blend` を読み込み直すか、更新したアドオンで JSON を書き出し直してください。対応範囲は Web 上でのグラフの閲覧、編集、保存、共有までです。

## グラフの保存

Firestore の `graphs` コレクションには [firestore.rules](firestore.rules) のアクセス制御を適用します。既に別のコレクションのルールがある場合は、そのルールを維持したうえで `graphs` の定義を統合します。対象プロジェクトの権限を持つアカウントで `firebase deploy --only firestore:rules --project <プロジェクトID>` を実行して反映します。

ルールは `firebase emulators:exec --only firestore --project demo-shadergraph "node scripts/verify_firestore_rules.mjs"` で検証できます。

クラウド保存に失敗した場合は、ツールバーの「バックアップを保存」から `.shadergraph-web.json` をダウンロードできます。復元するときは同じファイルをアップロードします。

## 運用ルール（厳守）

- `.env` や API キーをコミットしないこと。
- `npm run build` が成功しない変更はマージしないこと。
- UI 調整時は、`src/index.css` と `tailwind.config.js` の両方を確認すること。

## トラブルシュート

- 画面が崩れる/スタイルが効かない:
    - `tailwind.config.js` の `content` に `./src/**/*.{js,jsx,ts,tsx}` が入っているか確認
    - `src/index.css` に `@tailwind base; @tailwind components; @tailwind utilities;` があるか確認
- `npm run dev` が失敗する:
    - 依存を再インストール: `rm -rf node_modules package-lock.json && npm install`
    - ポート競合時は空いているポートで再起動

---
