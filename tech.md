# 技術設計

## 概要

ShaderGraph-Web は、React + Vite で構築されたシングルページアプリケーションです。Shader Graph 風のノードエディタをブラウザ上で提供し、ノード配置、接続、インスペクタ編集、共有、`.shadergraph` インポートを一通り扱います。

## 技術スタック

- フロントエンド: React 18, Vite
- UI: Tailwind CSS, lucide-react
- バックエンド連携: Firebase Auth, Firestore
- 実行形式: SPA

## アプリケーション構成

起点は [src/main.jsx](src/main.jsx) で、`<App />` を `#root` に描画します。実際のアプリ制御は [src/App.jsx](src/App.jsx) が担当し、そこから各機能コンポーネントへ状態と操作を分配します。

主要な責務分担は次のとおりです。

- [src/hooks/useGraph.js](src/hooks/useGraph.js): ノード、リンク、選択状態、ドラッグ状態をまとめて管理します。
- [src/components/Canvas.jsx](src/components/Canvas.jsx): キャンバス描画、パン/ズーム、ノード移動、リンク作成、SVG ベースの接続線描画を担当します。
- [src/components/Node.jsx](src/components/Node.jsx): 個別ノードの見た目とポート UI を描画します。
- [src/components/Inspector.jsx](src/components/Inspector.jsx): 選択中ノードのタイトル、カテゴリ、色、入出力ポートを編集します。
- [src/components/Toolbar.jsx](src/components/Toolbar.jsx): タイトル編集、保存、共有、追加、インポート、カテゴリ管理への入口を提供します。
- [src/components/ShareModal.jsx](src/components/ShareModal.jsx): 共有 URL と iframe 埋め込みコードを生成し、編集可否を切り替えます。
- [src/components/CategoryManager.jsx](src/components/CategoryManager.jsx): ノードカテゴリの追加・削除・色管理を行います。
- [src/components/NodeSearchModal.jsx](src/components/NodeSearchModal.jsx): Unity プリセットノードの検索と挿入を行います。
- [src/data/unityNodes.js](src/data/unityNodes.js): Unity Shader Graph のプリセット定義と `.shadergraph` のインポート処理を持ちます。
- [src/api/firebase.js](src/api/firebase.js): Firebase 初期化と Firestore/Auth の接続設定をまとめます。

## データフロー

1. アプリ起動時に匿名認証を実行します。
2. URL の `id` パラメータがある場合は Firestore の `graphs/{id}` を読み込みます。
3. 読み込んだ `nodes`, `links`, `title`, `allowEdit`, `ownerId`, `categories` を画面状態へ反映します。
4. 編集操作は `useGraph` の state に対して行われ、保存時に Firestore へ書き戻します。
5. 共有リンクは `id` と `edit` パラメータを使って再現可能な形で生成します。

## 画面レイアウト

画面は大きく 3 つの領域で構成されています。

- 左上の Toolbar: グローバル操作
- 中央の Canvas: ノード編集本体
- 右側の Inspector: 選択ノードの詳細編集

モーダル系 UI として、共有設定、カテゴリ管理、ノード検索が重ねて表示されます。

## ノード編集モデル

ノードは `id`, `x`, `y`, `title`, `cat`, `color`, `inputs`, `outputs` を基本形として扱います。入力・出力ポートは配列で保持され、各ポートは `id` と `name` を持ちます。

リンクは `fromNode`, `fromPort`, `toNode`, `toPort` の 4 要素で表現されます。Canvas はこの情報をもとに SVG パスを生成し、ノードの矩形を避けるようにルーティングします。

## キャンバス操作

- ドラッグでノード移動
- ホイールでスクロール、`Ctrl` / `Cmd` + ホイールでズーム
- クリックでノードやリンクを選択
- ポート同士をつないでリンク作成
- `Space` キーで Unity ノード検索モーダルを開く

初期表示時には、読み込んだノード全体にフィットするようにスケールとオフセットを計算します。特定ノードへのフォーカスも URL パラメータで対応します。

## Firebase 連携

Firebase は環境変数ベースで設定されます。接続に必要な値は `.env` から読み込み、ソースコード内に直書きしません。

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`

保存先は Firestore の `graphs` コレクションです。共有設定の編集可否はオーナーのみが変更できます。

## `.shadergraph` インポート

`src/data/unityNodes.js` では、Unity Shader Graph のプリセット定義を CSV 風テキストとして埋め込み、起動時にパースしています。また `.shadergraph` ファイルは標準 JSON と連結 JSON の両方を読み取れるようにしており、読み込み後に Web 側のノード/リンクへ変換して自動レイアウトします。

## 運用上の前提

- 開発は `npm run dev`
- 本番確認は `npm run build` と `npm run preview`
- Firebase の秘密情報はコミットしない
- 共有 URL は `?id=...` を前提に再現される
