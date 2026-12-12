/* ============================================================
 * pages.js — ページテキストの登録の仕組み
 * ------------------------------------------------------------
 * ページの中身は content/ 以下のファイルに分かれています:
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
 * テキストの中で使える記法（renderer.js の解釈に合わせる）:
 *   [img:asset/images/...svg]      画像。行全体がこれだけのときに限り画像になり、
 *                                  同じ行に他の文字があると記法のまま表示される
 *   [link:ラベル->https://...]     リンク
 *   [link:ラベル->about.txt]       サイト内ファイルへのリンク
 *   それ以外はすべて等幅テキストとしてそのまま表示
 * ============================================================ */
'use strict';

window.Pages = (() => {
  const texts = {};   // 'about.txt' -> テキスト

  /** content/*.js から呼び出される */
  function register(name, text) {
    texts[name] = text;
  }

  /** 起動時に仮想ファイルシステムへ一括登録 */
  function loadAll() {
    for (const [name, text] of Object.entries(texts)) {
      VFS.addFile(VFS.HOME + '/' + name, { kind: 'text', content: text });
    }
  }

  return { register, loadAll };
})();
