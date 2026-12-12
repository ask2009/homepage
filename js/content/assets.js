/* ============================================================
 * assets.js — 実ファイル（画像など）の登録
 * ------------------------------------------------------------
 * asset/ に置いた実ファイルを仮想ファイルシステムへ登録する。
 * ★ 新しい画像は asset/images/ に置いて、下の FILES に1行追加。
 * ============================================================ */
'use strict';

window.Assets = (() => {
  const HOME = VFS.HOME;

  // パス（仮想FS上） → 実ファイルのURL
  const DIRS = [
    '/asset',
    '/asset/images',
    '/asset/images/works',
    '/asset/icons',
    '/asset/fonts',
  ];

  const FILES = [
    ['/asset/cover.png',                            'asset/cover.png'],

    ['/asset/images/works/luster-glass-icon.jpg', 'asset/images/works/luster-glass-icon.jpg'],

    ['/asset/icons/icon.ico',               'asset/icons/icon.ico'],
  ];

  function loadAll() {
    DIRS.forEach((dir) => VFS.addDir(HOME + dir));
    for (const [vpath, url] of FILES) {
      VFS.addFile(HOME + vpath, { kind: 'asset', url });
    }
  }

  return { loadAll };
})();
