/* ============================================================
 * pages.js — コンテンツ登録の仕組み
 * ------------------------------------------------------------
 * 各ページの中身は content/ 以下のファイルに分かれています:
 *
 *   content/about.js      … 自己紹介
 *   content/portfolio.js  … 制作物
 *   content/contacts.js   … 連絡先
 *
 * 各ファイルは Pages.register('ファイル名', String.raw`テキスト`) で
 * 登録され、起動時に仮想ファイルシステムへ読み込まれる。
 * ★ ASCIIアートの「\」を守るため、必ず String.raw を消さないこと。
 *   （手動で書く場合は \ を \\ と書く必要があるが、String.raw なら不要）
 *
 * テキストの中で使える記法:
 *   [img:asset/images/...svg]      画像（行の先頭に単独で）
 *   [link:ラベル->https://...]     リンク
 *   [link:ラベル->about.txt]       サイト内ファイルへのリンク
 *   それ以外はすべて等幅テキストとしてそのまま表示
 * ============================================================ */
'use strict';

window.Pages = (() => {
  const HOME = VFS.HOME;

  const texts = {};   // 'about.txt' -> テキスト

  /** content/*.js から呼び出される */
  function register(name, text) {
    texts[name] = text;
  }

  /** 起動時に仮想ファイルシステムへ一括登録 */
  function loadAll() {
    VFS.addDir(HOME + '/asset');
    VFS.addDir(HOME + '/asset/images');
    VFS.addDir(HOME + '/asset/images/works');
    VFS.addDir(HOME + '/asset/icons');
    VFS.addDir(HOME + '/asset/fonts');

    // 実ファイルを持つ画像（新しい画像はここに追加する）
    VFS.addFile(HOME + '/asset/images/profile.svg', {
      kind: 'asset', url: 'asset/images/profile.svg',
    });
    VFS.addFile(HOME + '/asset/images/works/placeholder.svg', {
      kind: 'asset', url: 'asset/images/works/placeholder.svg',
    });

    for (const [name, text] of Object.entries(texts)) {
      VFS.addFile(HOME + '/' + name, { kind: 'text', content: text });
    }
  }

  return { register, loadAll };
})();
