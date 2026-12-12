/* ============================================================
 * commands.js — コマンドの実装
 * ------------------------------------------------------------
 * define(name, desc, run) で登録する。
 * run(ctx, args)。エラーは throw すると submit が表示する。
 * ============================================================ */
'use strict';

const Commands = (() => {
  const registry = {};

  function define(name, desc, run) {
    registry[name] = { desc, run };
  }

  function names() {
    return Object.keys(registry).sort();
  }

  /** 存在チェック付きのパス解決 */
  function resolve(ctx, rawPath) {
    const abs = VFS.normalize(rawPath, ctx.cwd);
    if (abs === null || !VFS.getNode(abs)) {
      throw new Error(`no such file or directory: ${rawPath}`);
    }
    return abs;
  }

  /* ---------------------------------------------------- */

  define('help', 'show available commands', (ctx) => {
    ctx.print('Available commands:');
    const list = names();
    const w = Math.max(...list.map((n) => n.length));
    for (const n of list) ctx.print(`  ${n.padEnd(w + 2)}${registry[n].desc}`);
  });

  define('ls', 'list files and directories', (ctx, args) => {
    const targets = args.length ? args : ['.'];
    for (const target of targets) {
      const abs = resolve(ctx, target);
      const node = VFS.getNode(abs);
      if (node.type === 'file') {
        ctx.print(node.name);
        continue;
      }
      const entries = (VFS.list(abs) || []).sort((a, b) =>
        a.node.type === b.node.type
          ? a.name.localeCompare(b.name)
          : a.node.type === 'dir' ? -1 : 1
      );
      if (targets.length > 1) ctx.print(`${target}:`);

      // 複数列（縦方向優先）。等幅フォントなので padEnd で揃う
      const labels = entries.map((e) => e.name + (e.node.type === 'dir' ? '/' : ''));
      if (!labels.length) continue;
      const colW = Math.max(...labels.map((l) => l.length)) + 2;
      const cols = Math.max(1, Math.floor(ctx.termWidth() / colW));
      const rows = Math.ceil(labels.length / cols);
      for (let r = 0; r < rows; r++) {
        let line = '';
        for (let c = 0; c < cols; c++) {
          const i = c * rows + r;
          if (i < labels.length) line += labels[i].padEnd(colW);
        }
        ctx.print(line);
      }
    }
  });

  define('cd', 'change the current directory', (ctx, args) => {
    const target = args[0] || '~';
    const abs = resolve(ctx, target);
    const node = VFS.getNode(abs);
    if (node.type !== 'dir') throw new Error(`cd: ${target}: Not a directory`);
    ctx.cwd = abs;
  });

  define('pwd', 'print working directory', (ctx) => {
    ctx.print(ctx.cwd);
  });

  define('cat', 'show file contents', (ctx, args) => {
    if (!args.length) throw new Error('cat: missing operand');
    const abs = resolve(ctx, args[0]);
    const node = VFS.getNode(abs);
    if (node.type === 'dir') throw new Error(`cat: ${args[0]}: Is a directory`);
    // テキストページ・画像ともレンダリングして表示する
    return ctx.openFile(abs);
  });

  define('clear', 'clear the terminal screen', (ctx) => {
    ctx.clear();
  });

  define('whoami', 'show current user', (ctx) => {
    ctx.print('ask200912');
  });

  define('echo', 'print text', (ctx, args) => {
    ctx.print(args.join(' '));
  });

  define('history', 'show command history', (ctx) => {
    const hist = ctx.history;
    if (!hist.length) {
      ctx.print('(no history)');
      return;
    }
    hist.forEach((line, i) => ctx.print(`  ${String(i + 1).padStart(5)}  ${line}`));
  });

  define('tree', 'show directory structure', (ctx, args) => {
    const abs = resolve(ctx, args[0] || '.');
    const node = VFS.getNode(abs);
    if (node.type === 'file') {
      ctx.print(node.name);
      return;
    }
    ctx.print(abs === VFS.HOME ? '~' : abs);

    let dirs = 0;
    let files = 0;
    (function walk(dirNode, prefix, depth) {
      const entries = Object.keys(dirNode.children).map((name) => ({
        name,
        node: dirNode.children[name],
      }));
      entries.sort((a, b) =>
        a.node.type === b.node.type
          ? a.name.localeCompare(b.name)
          : a.node.type === 'dir' ? -1 : 1
      );
      entries.forEach((entry, i) => {
        const last = i === entries.length - 1;
        const isDir = entry.node.type === 'dir';
        ctx.print(prefix + (last ? '`-- ' : '|-- ') + entry.name + (isDir ? '/' : ''));
        if (isDir) {
          dirs++;
          if (depth < 8) walk(entry.node, prefix + (last ? '    ' : '|   '), depth + 1);
        } else {
          files++;
        }
      });
    })(node, '', 0);
    ctx.print('');
    ctx.print(`${dirs} directories, ${files} files`);
  });

  function run(line, ctx) {
    const parsed = Parser.parse(line);
    if (!parsed) return; // 空行
    const cmd = registry[parsed.command];
    if (!cmd) throw new Error(`${parsed.command}: command not found`);
    cmd.run(ctx, parsed.args);
  }

  return { names, run };
})();
