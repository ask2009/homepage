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

  /** 存在チェック付きのパス解決。エラーは「コマンド名: 引数: 理由」の形で出す */
  function resolve(cmdName, ctx, rawPath) {
    const abs = VFS.normalize(rawPath, ctx.cwd);
    if (abs === null || !VFS.getNode(abs)) {
      throw new Error(`${cmdName}: ${rawPath}: No such file or directory`);
    }
    return abs;
  }

  /** 「help <cmd>」と「<cmd> --help」で共通の使用法表示 */
  function printUsage(ctx, cmd) {
    ctx.print(`Usage: ${cmd.usage}`);
    for (const line of cmd.help) ctx.print(`  ${line}`);
  }

  /** 引数の --help / -h なら使用法を出して true */
  function helpRequested(ctx, cmd, args) {
    if (!args.some((a) => a === '--help' || a === '-h')) return false;
    printUsage(ctx, cmd);
    return true;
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
    printUsage(ctx, cmd);
  },
  'help [<command>]', [
    'no argument: list all commands.',
    'with a command name: show its usage.',
  ]);

  define('ls', 'list files and directories', (ctx, args) => {
    const targets = args.length ? args : ['.'];
    for (const target of targets) {
      const abs = resolve('ls', ctx, target);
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
          // 1列しか入らない幅では padEnd しない（区切り用の空白が
          // 端末幅を超えて折り返すのを防ぐ）
          if (i < labels.length) line += labels[i].padEnd(cols > 1 ? colW : 0);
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
    const abs = resolve('cd', ctx, target);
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
    const abs = resolve('cat', ctx, args[0]);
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
    const abs = resolve('download', ctx, args[0]);
    const node = VFS.getNode(abs);
    if (node.type === 'dir') throw new Error(`download: ${args[0]}: Is a directory`);
    const name = VFS.basename(abs);
    // 実ファイルはそのURLを、ページテキストは Blob で落とす
    const blobUrl = (node.kind === 'asset' && node.url)
      ? null
      : URL.createObjectURL(new Blob([node.content], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = blobUrl || node.url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // 読み込みが始まる前に解放すると落とせないため、少し待ってから解放する
    if (blobUrl) setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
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
    const abs = resolve('tree', ctx, args[0] || '.');
    const node = VFS.getNode(abs);
    if (node.type === 'file') {
      ctx.print(node.name);
      return;
    }
    ctx.print(abs === VFS.HOME ? '~' : abs);

    // 深さ制限で表示しきれなかった分も数え、件数が実際より少なく見えないようにする
    let dirs = 0;
    let files = 0;
    let hidden = 0;
    (function countDeep(dirNode) {
      for (const child of Object.values(dirNode.children)) {
        if (child.type === 'dir') { dirs++; countDeep(child); } else files++;
      }
    })(node);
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
          if (depth < 8) {
            walk(entry.node, prefix + (last ? '    ' : '|   '), depth + 1);
          } else {
            hidden++;
          }
        }
      });
    })(node, '', 0);
    ctx.print('');
    ctx.print(`${dirs} directories, ${files} files`);
    if (hidden) ctx.print(`(${hidden} directories not expanded: depth limit 8)`);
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
    if (helpRequested(ctx, cmd, parsed.args)) return;
    cmd.run(ctx, parsed.args);
  }

  return { names, run };
})();
