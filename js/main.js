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
    term.echoCommand(`cat ${target.replace(VFS.HOME + '/', '')}`);
    term.openPage(target).catch((err) =>
      term.printError(`cat: failed to render: ${err.message || err}`)
    );
    term.focus();
  });

  // 実ファイル（画像など）とページ本文を読み込む
  Assets.loadAll();
  Pages.loadAll();

  // Firefox等のフォーム復元対策：リロード時に前回のコマンドが
  // 入力欄に（表示なしで）復元され、Enterで意図せず実行される現象を防ぐ。
  // 復元は非同期に来ることがあるため、起動後しばらく数回クリアする。
  // ユーザーが自分で入力し始めたら（inputイベント）以降はクリアしない。
  let userTyped = false;
  term.els.cli.addEventListener('input', () => { userTyped = true; });
  const resetInput = () => {
    if (userTyped) return;
    term.els.cli.value = '';
    term.updateMirror();
  };
  resetInput();
  window.addEventListener('load', resetInput);
  window.addEventListener('pageshow', resetInput);
  [200, 600, 1500, 3000].forEach((ms) => setTimeout(resetInput, ms));

  term.echoCommand('help');
  try {
    term.execute('help', term.makeContext());
  } catch (err) {
    term.printError(err.message);
  }
  term.focus();
});
