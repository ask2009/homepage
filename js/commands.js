/* ============================================================
 * commands.js — コマンドの実装
 * ------------------------------------------------------------
 * define(name, desc, run, help) で登録する。
 *   desc       help 一覧の1行説明
 *   run(ctx, args)
 *   help       「help <command>」で表示する詳細（usage と説明行）
 * エラーは throw すると submit が表示する。
 * ============================================================ */
'use strict';

const Commands = (() => {
  const registry = {};

  function define(name, desc, run, usage, help) {
    registry[name] = { desc, run, usage, help };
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

  define('help', 'show available commands', (ctx, args) => {
    if (!args.length) {
      ctx.print('Available commands:');
      const list = names();
      const w = Math.max(...list.map((n) => n.length));
      for (const n of list) ctx.print(`  ${n.padEnd(w + 2)}${registry[n].desc}`);
      ctx.print("type 'help <command>' for details");
      return;
    }
    const cmd = registry[args[0]];
    if (!cmd) throw new Error(`help: no help topics match '${args[0]}'`);
    ctx.print(`Usage: ${cmd.usage}`);
    for (const line of cmd.help) ctx.print(`  ${line}`);
  },
  'help [<command>]', [
    'no argument: list all commands.',
    'with a command name: show its usage.',
  ]);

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
  },
  'ls [<dir> ...]', [
    'list files and directories, several per line.',
    'directories get a trailing slash.',
    'multiple arguments are listed one by one.',
  ]);

  define('cd', 'change the current directory', (ctx, args) => {
    const target = args[0] || '~';
    const abs = resolve(ctx, target);
    const node = VFS.getNode(abs);
    if (node.type !== 'dir') throw new Error(`cd: ${target}: Not a directory`);
    ctx.cwd = abs;
  },
  'cd [<dir>]', [
    'change the working directory.',
    'no argument goes to your home (~).',
    "'~', '..', '.', and relative paths are supported.",
    "the prompt and 'pwd' follow the change.",
  ]);

  define('pwd', 'print working directory', (ctx) => {
    ctx.print(ctx.cwd);
  },
  'pwd', [
    'print the absolute path of the current directory.',
  ]);

  define('cat', 'show file contents', (ctx, args) => {
    if (!args.length) throw new Error('cat: missing operand');
    const abs = resolve(ctx, args[0]);
    const node = VFS.getNode(abs);
    if (node.type === 'dir') throw new Error(`cat: ${args[0]}: Is a directory`);
    // テキストページ・画像ともレンダリングして表示する
    return ctx.openFile(abs);
  },
  'cat <file>', [
    'show a file: pages and images are rendered below the prompt.',
    'pages support [img:path] and [link:label->target] markup.',
    'nothing is printed on the terminal itself.',
  ]);

  define('clear', 'clear the terminal screen', (ctx) => {
    ctx.clear();
  },
  'clear', [
    'erase everything on the screen. Ctrl+L does the same.',
  ]);

  define('download', 'save a file to your computer', (ctx, args) => {
    if (!args.length) throw new Error('download: missing operand');
    const abs = resolve(ctx, args[0]);
    const node = VFS.getNode(abs);
    if (node.type === 'dir') throw new Error(`download: ${args[0]}: Is a directory`);
    const name = VFS.basename(abs);
    // 実ファイルはそのURLを、ページテキストは Blob で落とす
    const href = (node.kind === 'asset' && node.url)
      ? node.url
      : URL.createObjectURL(new Blob([node.content], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    ctx.print(`'${name}' saved`);
  },
  'download <file>', [
    "save a copy of a file to your computer's download folder.",
    "works on images, icons and pages alike.",
  ]);

  define('whoami', 'show current user', (ctx) => {
    ctx.print('ask200912');
  },
  'whoami', [
    'print the user name of this terminal.',
  ]);

  define('echo', 'print text', (ctx, args) => {
    ctx.print(args.join(' '));
  },
  'echo [<text> ...]', [
    'print the arguments back.',
    'quote arguments to keep spaces: echo "hello  world"',
  ]);

  define('history', 'show command history', (ctx) => {
    const hist = ctx.history;
    if (!hist.length) {
      ctx.print('(no history)');
      return;
    }
    hist.forEach((line, i) => ctx.print(`  ${String(i + 1).padStart(5)}  ${line}`));
  },
  'history', [
    'list the commands you have entered, oldest first.',
    'ArrowUp / ArrowDown recall them into the prompt.',
    'history is kept between visits (localStorage).',
  ]);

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
  },
  'tree [<dir>]', [
    'draw the directory structure with ASCII lines (|-- `--).',
    'directories first, then files; deeper levels are indented.',
    'no argument: start at the current directory.',
  ]);

  function run(line, ctx) {
    const parsed = Parser.parse(line);
    if (!parsed) return; // 空行
    const cmd = registry[parsed.command];
    if (!cmd) throw new Error(`${parsed.command}: command not found`);
    // <cmd> --help / -h は help <cmd> と同じ
    if (parsed.args.some((a) => a === '--help' || a === '-h')) {
      ctx.print(`Usage: ${cmd.usage}`);
      for (const l of cmd.help) ctx.print(`  ${l}`);
      return;
    }
    cmd.run(ctx, parsed.args);
  }

  return { names, run };
})();
