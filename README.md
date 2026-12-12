# ask200912-web — ターミナル型ポートフォリオ

Linuxのターミナルを操作するように閲覧できるインタラクティブなポートフォリオサイトです。
実際のOSコマンドは一切実行せず、ブラウザ内で完結する仮想シェルとして動作します。
表示はすべて等幅のプレーンテキスト＋ASCIIアート（NFOファイル風）。

## 起動方法

`index.html` をブラウザで開くだけです（ビルド不要。file:// でも動作します）。

## ファイル構成

```
├── index.html            … エントリポイント（HTMLシェル）
├── css/
│   ├── terminal.css      … ターミナル本体のデザイン
│   └── content.css       … 開いたページ（NFOテキスト）のデザイン
├── js/
│   ├── vfs.js            … 仮想ファイルシステム
│   ├── parser.js         … コマンドラインの字句解析
│   ├── renderer.js       … テキスト→表示の変換（リンク・画像の解決）
│   ├── commands.js       … コマンドの実装（ls / cd / cat / tree ...）
│   ├── terminal.js       … ターミナルUI（入力・履歴・Tab補完）
│   ├── content/pages.js  … コンテンツ登録の仕組み
│   ├── content/about.js  … ★ 自己紹介ページの中身
│   ├── content/portfolio.js … ★ 制作物ページの中身
│   ├── content/contacts.js  … ★ 連絡先ページの中身
│   └── main.js           … 起動処理・初期表示
└── asset/
    ├── images/           … 画像（profile.svg, works/）
    ├── icons/            … アイコン用
    └── fonts/            … フォント用
```

## コンテンツの編集

**`js/content/about.js` などのファイルを編集します。**
等幅テキストがそのまま表示されるので、ASCIIアートやインデントで自由にレイアウトできます。

テキスト内で使える記法は2つだけ:

| 記法 | 表示 |
|---|---|
| `[img:asset/images/xxx.svg]`（行の先頭に単独） | 画像（中央表示） |
| `[link:ラベル->https://...]` | リンク |
| `[link:ラベル->about.txt]` | サイト内ファイルへのリンク（クリックでcat） |
| `[link:ラベル->mailto:...]` | メールリンク |

その他の文字は一切解釈されず、そのまま等幅で表示されます。

### 新しいページの追加

1. `js/content/` に `works.js` などを追加:

```js
Pages.register('works.txt', `
  ここに内容を書く
`);
```

2. `index.html` に `<script src="js/content/works.js"></script>` を追加

### 画像の追加

1. `asset/images/` にファイルを置く
2. `js/content/pages.js` の `loadAll()` に以下を追加:

```js
VFS.addFile(HOME + '/asset/images/photo.jpg', {
  kind: 'asset', url: 'asset/images/photo.jpg',
});
```

3. ページのテキストに `[img:asset/images/photo.jpg]` と書く

存在しない画像を指定すると `[image not found: ...]` と表示されます。

## コマンド一覧

| コマンド | 動作 |
|---|---|
| `ls` | 一覧（本物と同じ複数列表示。`-a` `-l` 対応） |
| `cd` | ディレクトリ移動（`..` `~` など） |
| `pwd` | 現在のディレクトリを表示 |
| `cat` | ファイルの内容を表示 |
| `cat` | ページを開く（出力なしで切り替わる） |
| `clear` | 表示消去（Ctrl+L でも可） |
| `help` | コマンド一覧 |
| `whoami` / `history` / `echo` / `tree` | おなじみの動作 |

シェル風の操作: Tab補完 / ↑↓履歴 / Ctrl+C 行キャンセル / 引用符付き引数。
