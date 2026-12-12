/* ============================================================
 * main.js — 起動処理
 * ------------------------------------------------------------
 * ターミナルの生成、ページ内リンクの処理、コンテンツ読み込み、
 * 初期表示（help）を行う。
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
    // 復元された入力は、表示用のミラーに描かれていればそれで判別できる
    if (term.els.mirror.textContent.trim() === '') return;
    term.els.cli.value = '';
    term.updateMirror();
  };
  resetInput();
  window.addEventListener('load', resetInput);
  window.addEventListener('pageshow', resetInput);

  term.echoCommand('help');
  term.withBusy(() => term.execute('help', term.makeContext()));
  term.focus();
});
