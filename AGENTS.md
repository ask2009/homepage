# AGENTS.md — このサイトの概要と扱い方

このファイルは、このリポジトリを編集する AI エージェント（および初見の開発者）向けの
運用ガイドです。最初に全体像と「壊してはいけない前提」を読み、変更内容に応じて
該当する節を参照してください。

---

## 1. これは何か

**ask200912 の自己紹介サイト**です。見た目は**全画面のターミナル**で、訪問者は
Unix 風のコマンド（`ls`、`cd`、`cat` など）を使って仮想ファイルシステムを探索し、
自己紹介・制作物・連絡先のページを閲覧します。

- 公開先（想定）: <https://ask2009.github.io/homepage/>
- リポジトリ: `https://github.com/ask2009/homepage.git`（`main` ブランチ）
- 構成: **静的な HTML / CSS / JavaScript のみ**
- ビルド工程・パッケージ管理・外部ライブラリ・フレームワーク・バックエンドは**なし**
- ES モジュールは使わず、通常の `<script>` を依存順に読み込む（`file://` でも動く）
- 自動テスト・Lint・CI の設定は**ない**（確認は手動で行う）

### サイトの体験

1. 起動すると `cat about.txt` と `tree` が自動実行され、自己紹介ページと
   ディレクトリ一覧が表示された状態で始まる。コマンド一覧は `help` で見られる。
2. 入力欄は画面上ではブロックカーソル付きのターミナル風表示になっている。
3. `ls` / `cd` / `tree` で仮想ディレクトリを移動できる。
4. `cat about.txt` などでページを開くと、ターミナルの出力の続きとして
   ASCII アート・文章・画像・リンクが描画される。
5. 履歴は `localStorage` に保存され、再訪時も残る。

**本物のシェルではありません。** コマンドはすべてブラウザ内の JavaScript で、
仮想ファイルシステム（メモリ上のオブジェクト）だけを操作します。OS のファイルや
外部コマンドにはアクセスしません。

---

## 2. 全体像

```text
index.html
├─ css/terminal.css      ターミナル本体（画面・入力・カーソル・フォント）
├─ css/content.css       cat で開いたページの表示
└─ js/
   ├─ vfs.js             仮想ファイルシステム（VFS）
   ├─ parser.js          コマンドラインの字句解析
   ├─ renderer.js        ページテキスト → DOM
   ├─ content/
   │  ├─ assets.js       実画像などを VFS に登録
   │  ├─ pages.js        ページ登録の仕組み
   │  ├─ about.js        自己紹介ページ本文
   │  ├─ portfolio.js    制作物ページ本文
   │  └─ contacts.js     連絡先ページ本文
   ├─ commands.js        コマンド定義・実行
   ├─ terminal.js        ターミナル UI（入力・履歴・補完・ページ描画）
   └─ main.js            起動処理
```

### スクリプトの読み込み順（重要）

`index.html` の末尾で、次の順に読み込みます。この順序は**依存関係そのもの**です。

```text
vfs.js → parser.js → renderer.js
→ content/assets.js → content/pages.js
→ content/about.js → content/portfolio.js → content/contacts.js
→ commands.js → terminal.js → main.js
```

- `content/*.js` は読み込み時に `Pages.register(...)` を呼ぶため、`pages.js` より後。
- `assets.js` は読み込み時に `VFS.HOME` を参照するため、`vfs.js` より後。
- `main.js` は `Terminal` / `Assets` / `Pages` / `Commands` を使うため最後。
- **新しいスクリプトを足すときは、この順序を崩さないこと。**
  特に `commands.js` は `Parser` と `VFS` に、`terminal.js` は `VFS` と `Commands` に依存する。

### 起動の流れ

```text
DOMContentLoaded (main.js)
  ├─ new Terminal({ execute: Commands.run })
  ├─ Assets.loadAll()   … 画像・アイコンを VFS に登録
  ├─ Pages.loadAll()    … about/portfolio/contacts を VFS に登録
  ├─ フォーム復元対策として入力欄をクリア
  └─ cat about.txt と tree を実行して初期表示
```

### コマンド実行の流れ

```text
キー入力 (Enter)
  → Terminal.submit()
  → Parser.parse(line)              … 引用符・空白・エスケープを解釈
  → Commands.run(parsed, ctx)
  → 各コマンドの run(ctx, args)
  → ctx.print() / ctx.openFile()
  → Terminal.print() / Terminal.openPage()
```

### ページ表示の流れ

```text
cat <file> → Commands の cat → ctx.openFile(absPath)
  → Terminal.openPage(absPath)
  → Renderer.renderText(node.content, VFS.parentOf(absPath))
  → #open-view に DOM を追加
  → fitArt() で ASCII アートを画面幅に合わせる
```

`cat` は画面をクリアしません。`#open-view` を出力ストリームの末尾へ移動し、
それ以降の出力がページの下に続くようにしています。

---

## 3. ファイル別の役割

| ファイル | 役割 | 主な公開名 |
| --- | --- | --- |
| `index.html` | 唯一の HTML。ターミナルの骨格、OGP、CSS/JS の読み込み | — |
| `css/terminal.css` | 全画面レイアウト、配色、等幅フォント、入力ミラー、カーソル | — |
| `css/content.css` | `.open-view` 内の文章・画像・リンクのスタイル | — |
| `js/vfs.js` | メモリ上の仮想ファイルシステム | `VFS` |
| `js/parser.js` | 引用符・エスケープ対応のトークナイザ | `Parser` |
| `js/renderer.js` | ページ記法の解釈と安全な DOM 生成 | `Renderer` |
| `js/content/assets.js` | 実ファイル（画像など）の VFS 登録 | `Assets` |
| `js/content/pages.js` | ページ本文の登録・一括読み込み | `Pages` |
| `js/content/*.js` | 各ページの本文（`String.raw` のテキスト） | — |
| `js/commands.js` | コマンドの登録・実行・ヘルプ | `Commands` |
| `js/terminal.js` | プロンプト、入力、履歴、Tab 補完、ページ描画 | `Terminal` クラス |
| `js/main.js` | 起動、初期表示（about.txt + tree）、ページ内リンクの処理 | — |

### アセット

```text
asset/
├─ cover.png                          OGP 用カバー画像
├─ icons/icon.ico                     favicon
├─ images/works/luster-glass-icon.jpg 制作物ページの画像
└─ fonts/
   ├─ courier-prime-latin.woff2       Courier Prime（本文・ラテン）
   ├─ courier-prime-latin-ext.woff2   Courier Prime（拡張ラテン）
   ├─ zen-old-mincho/                 Zen Old Mincho Regular（日本語）。
   │                                  ZenOldMincho-Regular.ttf 1ファイル
   │                                  （全文字収録）。読み込みは css/zen-old-mincho.css
   └─ OFL.txt                         フォントのライセンス（SIL OFL）
```

- フォントは CSS の `@font-face` で直接読み込んでおり、VFS には登録されていない。
  そのため `ls asset/fonts` では表示されない（VFS 上は空ディレクトリ）。
- `asset/fonts/` と `asset/icons/` の `.gitkeep` はディレクトリ保持用。

---

## 4. 守るべき設計上の前提

### 4.1 ビルドなし・クラシックスクリプト

- **npm / bundler / TypeScript / JSX / ES モジュールを導入しない。**
  `index.html` をブラウザで直接開いて動く状態を維持する。
- 各 JS は `'use strict';` と IIFE（またはクラス）でグローバルを 1 つに限定する。
  例: `const VFS = (() => { ... })();`
- `fetch` や `XMLHttpRequest` を必須にしない（`file://` で失敗する）。
  データは JS ファイル内に持つ。
- 依存を追加する場合は、ユーザーに確認し、この前提が崩れないか説明する。

### 4.2 見た目

- 全画面ターミナルという没入感がこのサイトの核。カード UI、ナビゲーションバー、
  画像ギャラリー、アニメーション付きの装飾などは追加しない。
- 配色は `css/terminal.css` の CSS 変数で管理する。
  現在は白背景 `#f5f5f5` に単色の青 `#1814ff`。強弱のために別色を増やさない。
- 本文は Courier Prime（等幅）。日本語はフォールバックの等幅フォントで表示される。
- ページ本文の装飾は最小限。`css/content.css` は `.open-view` 配下だけを対象にする。
- モバイル（幅 640px / 380px 以下）と `prefers-reduced-motion` を壊さない。

### 4.3 パス

- **実際の URL はすべて相対パス**で書く（例: `asset/cover.png`）。
  GitHub Pages の `/homepage/` 配下で配信されるため、先頭 `/` を付けると壊れる。
- 一方、**VFS 内のパスは `/home/ask200912/...` の絶対パス**。
  この 2 種類を混同しないこと。
- OGP の URL は本番ドメインを絶対 URL で書いている。公開先が変わる場合は
  `index.html` の `og:url` / `og:image` / `twitter:image` も更新する。

### 4.4 セキュリティ

- ページ本文は信頼された静的コンテンツだが、描画は `textContent` と
  `createElement` で行い、**本文を `innerHTML` に渡さない**。
- 外部リンクは `target="_blank"` と `rel="noopener noreferrer"` を付ける。
- サイト内リンクは `data-open` に VFS パスを入れ、`main.js` が `cat` 相当で開く。
- シークレット、API キー、個人情報をクライアントコードに置かない。
- `eval` / `new Function` / 動的なスクリプト挿入を追加しない。

---

## 5. コンテンツの書き方

### 5.1 ページ本文の記法

`Renderer` が解釈する記法は**次の 2 つだけ**です。それ以外は等幅テキストとして
そのまま表示されます（HTML は書けません）。

| 記法 | 動作 |
| --- | --- |
| `[img:asset/images/example.jpg]` | 行全体がこの記法だけのときに画像になる |
| `[link:ラベル->https://example.com]` | リンク。外部 / `mailto:` / サイト内ファイル |

- `[img:...]` の前後に文字があると、画像にならず**記法のまま**表示される。
- 画像・サイト内リンクの相対パスは、**そのページがあるディレクトリ基準**。
  現在のページはすべて `/home/ask200912/` 直下なので `asset/...` で解決される。
  サブディレクトリのページからは `../asset/...` のように書く。
- リンクのラベルと URL に `]` は使えない（正規表現の区切り）。
- 画像が見つからない場合は `[image not found: ...]` と表示される。

### 5.2 `String.raw` は必須

本文は次の形で登録します。

```js
Pages.register('works.txt', String.raw`
ここに本文
`);
```

- ASCII アートの `\` をそのまま保つため、**`String.raw` を外さない**。
- テンプレートリテラルなので、本文中で **バッククォート** と **`${`** は使えない。
  必要な場合は別の書き方（連結など）にするか、記号を変更する。
- 各ファイルの冒頭が改行になっているため、表示にも先頭の空行が 1 行入る。
  これは現状の見た目の一部。変える場合はレイアウトを確認する。

### 5.3 新しいページを追加する手順

1. `js/content/works.js` などを作り、`Pages.register('works.txt', String.raw`...`)` を書く。
2. `index.html` の `pages.js` より後、`commands.js` より前に `<script>` を追加する。
3. 必要なら `ls` や既存ページから `cat works.txt` / `[link:works->works.txt]` で導線を張る。
4. `help` や `about.txt` の案内文も必要に応じて更新する。

### 5.4 画像などの実ファイルを追加する手順

1. ファイルを `asset/` 配下に置く。
2. `js/content/assets.js` の `FILES` に `['/asset/...', 'asset/...']` を追加する。
   - 左が VFS 上のパス、右が実際にブラウザが読み込む相対 URL。
3. 空ディレクトリだけを見せたい場合は `DIRS` に追加する。
4. ページ本文から `[img:asset/...]` で参照する。

`FILES` への登録を忘れると、`cat` や `[img:...]` から見えない。
逆に、CSS の背景画像やフォントは VFS 登録不要（ブラウザが直接読む）。

---

## 6. コマンドの扱い

### 6.1 現在のコマンド

`help` / `ls` / `cd` / `pwd` / `cat` / `clear` / `download` / `whoami` / `echo` /
`history` / `tree`

- `help`（引数なし）: コマンド一覧
- `help <command>` または `<command> --help` / `<command> -h`: 使い方
- 不明なコマンド: `<name>: command not found`
- 引数エラーなどは `throw new Error(...)` し、`Terminal.withBusy` が表示する。

### 6.2 コマンドを追加する

`js/commands.js` 内で `define` を呼ぶ。

```js
define('greet', 'say hello', (ctx, args) => {
  ctx.print(`Hello, ${args[0] || 'world'}!`);
},
'greet [<name>]', [
  'print a greeting.',
]);
```

- 引数: `name`, `desc`（一覧用の 1 行）, `run(ctx, args)`, `usage`, `help`（行配列）。
- `run` は `async` でもよい（`withBusy` が await する）。
- `ctx` で使えるもの:
  - `ctx.cwd`（get/set。set するとプロンプトも更新）
  - `ctx.print(text)` / `ctx.printError(text)`
  - `ctx.termWidth()`（`ls` の列数計算など）
  - `ctx.clear()`
  - `ctx.openFile(absPath)`（`cat` と同じページ表示）
  - `ctx.history`（コピー）
- パス解決は `resolve(cmdName, ctx, rawPath)` を使うと、存在チェックと
  `コマンド名: 引数: No such file or directory` のエラー形式を揃えられる。
- `--help` / `-h` は `run` 呼び出し前に共通処理される。`usage` と `help` を必ず書く。
- コマンドを増やしたら `help` の一覧は自動更新される。README やこの文書の
  コマンド一覧も必要に応じて更新する。

### 6.3 端末の操作

| 操作 | 動作 |
| --- | --- |
| `Enter` | 実行（実行中は二重実行しない） |
| `Tab` | コマンド名 / パスの補完。複数候補は共通接頭辞まで補完して一覧表示 |
| `↑` / `↓` | 履歴をたどる |
| `Ctrl+L` | 画面クリア |
| `Ctrl+A` / `Ctrl+E` | 行頭 / 行末へ |
| `Ctrl+C` | 入力中の行をキャンセル（テキスト選択中は除く） |
| 画面クリック | 入力欄へフォーカス。入力行上ならクリック位置へキャレット移動 |

- 入力欄 `#cli` は視覚的に隠しているが、**フォーカス可能なまま**にしておく
  （モバイルのキーボード表示に必要）。`display: none` にしない。
- 表示は `#input-mirror` が担当し、本物の `<input>` と同期する。
  入力 UI を変えるときは `updateMirror()` と `clickToCaret()` も確認する。
- IME 変換確定の Enter は `e.isComposing` で無視している。日本語入力を壊さない。
- 履歴は `localStorage` の `term-history`（最大 200 件、空行と連続重複は除外）。
  Firefox のフォーム復元対策が `main.js` にあるため、起動処理を変えるときは注意。

---

## 7. 表示まわりの注意

### 7.1 ASCII アートの自動縮小（`fitArt`）

- `isArtLine()` は「日本語などの全角文字を含まず、記号を含む行」をアートと判定する。
- アート行には `.art` クラスが付き、折り返しが `pre` になる。
- 最長のアート行を基準に、画面幅へ収まるよう**全アート行のフォントサイズを一律に**
  縮小する（6〜20px）。文章行のサイズは変えない。
- 画面幅が変わったとき・フォント読み込み完了時に再計算する。
  高さだけの変化では再計算しない。
- この判定はヒューリスティック。日本語の文章、URL、長い記号列を追加したら、
  スマホ幅で表示を確認する。`white-space` やクラス名を変える場合は
  `css/content.css` と `terminal.js` の両方を確認する。

### 7.2 画像とリンク

- ページ内画像は最大 240×220px（モバイルでは高さ 200px）に収める。
- リンクは下線付きで同色。外部リンクは新しいタブで開く。
- サイト内リンクは `main.js` の `#open-view` クリックハンドラが処理する。
  `VFS.getNode` で存在確認し、`cat` と同じくコマンドをエコーしてから開く。

### 7.3 フォント

- フォントはセルフホスト。`asset/fonts/OFL.txt` のライセンス表示を消さない。
  フォントファイルを差し替える場合は `@font-face` の設定も確認する。

---

## 8. 変更後の確認

自動テストはないため、以下を手動で確認する。

### 基本

1. `index.html` をブラウザで直接開く（可能なら `file://` でも）。
2. 起動時に `cat about.txt` と `tree` の結果が表示され、コンソールにエラーが出ない。
3. `help`、`help cat`、`ls`、`pwd`、`tree`、`cat about.txt`、`cat portfolio.txt`、
   `cat contacts.txt` が動く。
4. 存在しないパス・コマンドで、それらしいエラーが出る。
5. `cd asset` → `pwd` → `cd ~` でプロンプトと `pwd` が一致する。
6. `cat about.txt` の後も続けてコマンドが打てる。`clear` で画面が消える。
7. 画像ページで画像が表示され、外部リンク・サイト内リンクが動く。
8. `download` で画像とページテキストを保存できる。
9. リロード後も履歴が残る（`↑` で確認）。
10. Tab 補完（`ca` → `cat`、`cat ab` → `cat about.txt`）が動く。

### 表示

- デスクトップ幅と 360px 前後のモバイル幅で、横スクロールが出ない。
- ASCII アートが画面に収まり、日本語の文章が不自然に縮小されない。
- 日本語入力（IME）で変換確定の Enter がコマンド実行にならない。
- キーボードだけで入力・実行できる。クリックでフォーカスが戻る。
- `prefers-reduced-motion` でカーソル点滅が止まる。

### 仕上げ

- `git diff` で意図しない変更がないか確認する。
- 新しいファイルを追加したら、`index.html` への読み込み忘れがないか確認する。
- 本番は GitHub Pages のサブパス配信。`/` 始まりの実 URL を混ぜていないか確認する。
- 変更が大きい場合は、`git status` で未追跡ファイルも確認する。

---

## 9. 変更時の判断基準

- **迷ったら「ターミナルらしさ」を優先する。** 新しい UI 部品を増やすより、
  テキストとコマンドで表現する。
- **依存を増やさない。** 小さな静的サイトとしての軽さと、`file://` で動くことを守る。
- **コンテンツとロジックを分ける。** 文章は `js/content/*.js`、仕組みは `js/*.js`。
- **既存のコマンド体系に合わせる。** 新しいコマンドは Unix の命名・使い方に寄せ、
  `usage` と `help` を必ず用意する。
- **ユーザーの明示的な依頼なしに、デザインの方向性を変えない。**
  配色・フォント・全画面構成はこのサイトのアイデンティティ。
- **不確実なことは推測で実装しない。** 公開先、ライセンス、外部サービスなどは
  リポジトリ内の記述を確認し、必要ならユーザーに質問する。
