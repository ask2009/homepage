/* ============================================================
 * terminal.js — ターミナルUI
 * ------------------------------------------------------------
 * プロンプト、入力ミラー（ブロックカーソル）、履歴、Tab補完、
 * cat によるページ描画を担当する。
 * ============================================================ */
'use strict';

class Terminal {
  constructor(opts) {
    const $ = (id) => document.getElementById(id);
    this.els = {
      screen: $('terminal-screen'),
      output: $('terminal-output'),
      openView: $('open-view'),
      inputLine: $('input-line'),
      prompt: $('prompt'),
      cli: $('cli'),
      mirrorBefore: $('mirror-before'),
      mirrorAfter: $('mirror-after'),
      cursor: $('cursor'),
    };
    this.els.mirror = this.els.inputLine.querySelector('.input-mirror');

    this.execute = opts.execute;
    this.cwd = VFS.HOME;
    this.history = [];
    this.historyIndex = -1;
    this.historyDraft = '';
    this.busy = false;

    try {
      this.history = JSON.parse(localStorage.getItem('term-history') || '[]');
    } catch (_) { /* 破損時は無視 */ }

    this.bindEvents();
    this.renderPrompt();
  }

  /* ----------------------------------------------------
   * プロンプト・出力
   * ---------------------------------------------------- */

  /** ~ を使った表示用パス */
  displayPath() {
    return this.cwd === VFS.HOME ? '~' : this.cwd.replace(VFS.HOME, '~');
  }

  renderPrompt() {
    this.els.prompt.textContent = `ask200912@web:${this.displayPath()}$ `;
    document.title = `ask200912@web: ${this.displayPath()}`;
  }

  /** 1行出力。cls は省略可（'code' など） */
  print(text = '', cls = null) {
    const line = document.createElement('div');
    line.className = 'line' + (cls ? ' ' + cls : '');
    line.textContent = text;
    this.els.output.appendChild(line);
    this.scrollBottom();
    return line;
  }

  printError(text) {
    this.print(text, 'error');
  }

  /** 入力されたコマンド行を履歴として出力に残す */
  echoCommand(line) {
    this.print(this.promptText + line, 'cmd-echo');
  }

  get promptText() {
    return `ask200912@web:${this.displayPath()}$ `;
  }

  clear() {
    this.closeOpenView();
    this.els.output.innerHTML = '';
    // open-view は出力ストリームの末尾に住まわせるため、クリア後に再接続する
    this.els.output.appendChild(this.els.openView);
    this.scrollBottom();
  }

  scrollBottom() {
    this.els.screen.scrollTop = this.els.screen.scrollHeight;
  }

  /** 端末幅（文字数）。ls の複数列で使用 */
  termWidth() {
    const probe = document.createElement('span');
    probe.textContent = 'M'.repeat(100);
    probe.style.whiteSpace = 'pre';
    this.els.output.appendChild(probe);
    const w = probe.getBoundingClientRect().width / 100;
    probe.remove();
    const usable = this.els.screen.clientWidth - 48;
    return Math.max(20, Math.floor(usable / (w || 8.4)));
  }

  /* ----------------------------------------------------
   * 入力ミラー（ブロックカーソル付きの表示）
   * ---------------------------------------------------- */

  updateMirror() {
    const value = this.els.cli.value;
    const pos = this.els.cli.selectionStart ?? value.length;
    this.els.mirrorBefore.textContent = value.slice(0, pos);
    this.els.cursor.textContent = value.slice(pos, pos + 1) || '\u00a0';
    this.els.mirrorAfter.textContent = value.slice(pos + 1);
  }

  focus() {
    this.els.cli.focus({ preventScroll: true });
  }

  /** ミラー上のクリック位置から、入力のキャレット位置を復元する */
  clickToCaret(e) {
    const cli = this.els.cli;
    const mirror = this.els.mirror;
    let node, offset;
    if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(e.clientX, e.clientY);
      if (!pos) return;
      node = pos.offsetNode;
      offset = pos.offset;
    } else if (document.caretRangeFromPoint) {
      const range = document.caretRangeFromPoint(e.clientX, e.clientY);
      if (!range) return;
      node = range.startContainer;
      offset = range.startOffset;
    } else {
      return;
    }
    if (!mirror.contains(node)) return;

    // クリックされた span から、cli の値上の位置に変換する
    const beforeLen = this.els.mirrorBefore.textContent.length;
    let valuePos;
    if (this.els.mirrorBefore.contains(node)) valuePos = offset;
    else if (this.els.cursor === node) valuePos = beforeLen + offset;
    else if (this.els.mirrorAfter.contains(node)) valuePos = beforeLen + 1 + offset;
    else return;

    valuePos = Math.max(0, Math.min(valuePos, cli.value.length));
    cli.setSelectionRange(valuePos, valuePos);
    this.updateMirror();
  }

  /* ----------------------------------------------------
   * 履歴・Tab補完
   * ---------------------------------------------------- */

  pushHistory(line) {
    if (!line.trim() || this.history[this.history.length - 1] === line) return;
    this.history.push(line);
    if (this.history.length > 200) this.history.shift();
    try {
      localStorage.setItem('term-history', JSON.stringify(this.history));
    } catch (_) { /* 保存できなくても動作継続 */ }
  }

  historyNav(direction) {
    if (!this.history.length) return;
    if (direction === 'up') {
      if (this.historyIndex === -1) {
        this.historyDraft = this.els.cli.value;
        this.historyIndex = this.history.length - 1;
      } else if (this.historyIndex > 0) {
        this.historyIndex--;
      }
    } else if (this.historyIndex !== -1) {
      this.historyIndex++;
      if (this.historyIndex >= this.history.length) {
        this.historyIndex = -1;
      }
    } else {
      return;
    }
    this.els.cli.value = this.historyIndex === -1
      ? this.historyDraft
      : this.history[this.historyIndex];
    const len = this.els.cli.value.length;
    this.els.cli.setSelectionRange(len, len);
    this.updateMirror();
  }

  complete() {
    const cli = this.els.cli;
    const pos = cli.selectionStart ?? cli.value.length;
    const beforeCaret = cli.value.slice(0, pos);
    const afterCaret = cli.value.slice(pos);

    // キャレット直前のトークンを取り出す
    const token = (beforeCaret.match(/(\S*)$/))[1];
    const tokenStart = pos - token.length;

    let candidates;
    if (tokenStart === 0) {
      // コマンド名の補完
      candidates = Commands.names().filter((n) => n.startsWith(token));
    } else {
      // パスの補完
      const slash = token.lastIndexOf('/');
      const dirPart = slash >= 0 ? token.slice(0, slash + 1) : '';
      const prefix = slash >= 0 ? token.slice(slash + 1) : token;
      const baseAbs = dirPart ? VFS.normalize(dirPart, this.cwd) : this.cwd;
      if (baseAbs === null) return;
      candidates = (VFS.list(baseAbs) || [])
        .filter((e) => e.name.startsWith(prefix))
        .map((e) => e.name + (e.node.type === 'dir' ? '/' : ''));
    }

    if (!candidates.length) return;

    // 1候補なら確定、複数なら共通プレフィックスまで補完して一覧を出す
    let insert = candidates[0];
    if (candidates.length > 1) {
      let common = candidates[0];
      for (const c of candidates) {
        while (!c.startsWith(common)) common = common.slice(0, -1);
      }
      insert = common;
      this.print(candidates.join('  '));
    }

    cli.value = beforeCaret.slice(0, tokenStart) + insert + afterCaret;
    const newPos = tokenStart + insert.length;
    cli.setSelectionRange(newPos, newPos);
    this.updateMirror();
  }

  /* ----------------------------------------------------
   * コマンド実行
   * ---------------------------------------------------- */

  async submit() {
    const line = this.els.cli.value;
    this.els.cli.value = '';
    this.updateMirror();
    this.echoCommand(line);
    this.pushHistory(line);
    this.historyIndex = -1;
    this.historyDraft = '';

    if (!line.trim()) return;

    this.busy = true;
    try {
      await this.execute(line.trim(), this.makeContext());
    } catch (err) {
      this.printError(err.message || String(err));
    } finally {
      this.busy = false;
      this.scrollBottom();
    }
  }

  makeContext() {
    const term = this;
    return {
      args: [],
      get cwd() { return term.cwd; },
      set cwd(v) { term.cwd = v; term.renderPrompt(); },
      print: (text, cls) => term.print(text, cls),
      printError: (text) => term.printError(text),
      termWidth: () => term.termWidth(),
      clear: () => term.clear(),
      openFile: (vpath) => term.openPage(vpath),
      history: term.history.slice(),
    };
  }

  /* ----------------------------------------------------
   * cat のページ描画
   * ---------------------------------------------------- */

  closeOpenView() {
    this.els.openView.hidden = true;
    this.els.openView.innerHTML = '';
  }

  /** ページを開く。端末には何も出力しない */
  async openPage(absPath) {
    const node = VFS.getNode(absPath);
    const view = this.els.openView;

    // 画面はクリアせず、ターミナルの続きとしてページを表示する。
    // open-view を出力ストリームの末尾へ移動して、以降の出力が
    // ページの下に流れるようにする
    this.closeOpenView();
    this.els.output.appendChild(view);

    if (node.kind === 'asset' || Renderer.isImagePath(absPath)) {
      view.hidden = false;
      const fig = document.createElement('figure');
      fig.className = 'open-image';
      const img = document.createElement('img');
      img.src = node.url || '';
      fig.appendChild(img);
      view.appendChild(fig);
      this.scrollBottom();
      return;
    }

    try {
      view.hidden = false;
      view.appendChild(Renderer.renderText(node.content, VFS.parentOf(absPath)));
    } catch (err) {
      view.hidden = true;
      this.printError(`cat: failed to render ${node.name}: ${err.message}`);
    }
    this.scrollBottom();
  }

  /* ----------------------------------------------------
   * イベント
   * ---------------------------------------------------- */

  bindEvents() {
    const cli = this.els.cli;

    for (const ev of ['input', 'keyup', 'click', 'select']) {
      cli.addEventListener(ev, () => this.updateMirror());
    }

    cli.addEventListener('keydown', (e) => {
      // IME（日本語入力）の変換確定の Enter は無視する
      if (e.isComposing || e.keyCode === 229) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        if (!this.busy) this.submit();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        this.complete();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.historyNav('up');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.historyNav('down');
      } else if (e.key === 'l' && e.ctrlKey) {
        e.preventDefault();
        this.clear();
      } else if (e.key === 'a' && e.ctrlKey && !e.shiftKey) {
        // Ctrl+A: 行頭へ（readline と同じ）
        e.preventDefault();
        cli.setSelectionRange(0, 0);
        this.updateMirror();
      } else if (e.key === 'e' && e.ctrlKey && !e.shiftKey) {
        // Ctrl+E: 行末へ（readline と同じ）
        e.preventDefault();
        const len = cli.value.length;
        cli.setSelectionRange(len, len);
        this.updateMirror();
      } else if (e.key === 'c' && e.ctrlKey && window.getSelection().isCollapsed) {
        // Ctrl+C: 入力中の行をキャンセル
        e.preventDefault();
        this.echoCommand(cli.value + '^C');
        cli.value = '';
        this.updateMirror();
      }
    });

    // クリックで入力欄へフォーカス（テキスト選択中とリンクは除く）。
    // 入力行上のクリックは、クリック位置へキャレットを移動させる
    const refocus = (e) => {
      if (e.target.closest('a')) return;
      const sel = window.getSelection();
      if (sel && sel.toString().length > 0) return;
      if (e.target.closest('.input-line')) this.clickToCaret(e);
      this.focus();
    };
    this.els.screen.addEventListener('click', refocus);
    this.els.screen.addEventListener('touchend', refocus);
  }
}
