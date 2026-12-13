/* ============================================================
 * main.js — 起動処理
 * ------------------------------------------------------------
 * ターミナルの生成、ページ内リンクの処理、コンテンツ読み込み、
 * 初期表示（tree と about.txt）を行う。
 * ============================================================ */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const term = new Terminal({ execute: Commands.run });

  // ページ内リンク（a[data-open]）→ cat で開くのと同じ扱い
  document.getElementById('open-view').addEventListener('click', (e) => {
    const a = e.target.closest('a[data-open]');
    if (!a) return;
    e.preventDefault();
    const target = a.getAttribute('data-open');
    if (!VFS.getNode(target)) {
      term.printError(`cat: ${target}: No such file or directory`);
      return;
    }
    // openPage は open-view を出力の末尾へ移すので、先にエコーを出しておく
    term.echoCommand(`cat ${target.replace(VFS.HOME + '/', '')}`);
    term.withBusy(() => term.openPage(target));
    term.focus();
  });

  // 実ファイル（画像など）とページ本文を読み込む
  Assets.loadAll();
  Pages.loadAll();

  // Firefox等のフォーム復元対策：リロード時に前回のコマンドが
  // 入力欄に（表示なしで）復元され、Enterで意図せず実行される現象を防ぐ。
  // 復元は start より後・DOMContentLoaded より前に起きることが多いので、
  // 生成直後と load / pageshow の3回でクリアすれば足りる。
  const resetInput = () => {
    // ミラーはまだ何も反映していないことが多いので、
    // 入力欄（input の value）そのもので判別する
    if (!term.els.cli.value) return;
    term.els.cli.value = '';
    term.updateMirror();
  };
  resetInput();
  window.addEventListener('load', resetInput);
  window.addEventListener('pageshow', resetInput);

  // 初期表示: 自己紹介（about.txt）を開いた状態と、ディレクトリ一覧（tree）
  // を出した状態で始める。コマンド一覧が見たい場合は従来どおり help を入力してもらう
  term.withBusy(async () => {
    term.echoCommand('cat about.txt');
    await term.execute('cat about.txt', term.makeContext());
    term.echoCommand('tree');
    await term.execute('tree', term.makeContext());
  });
  term.focus();
});
