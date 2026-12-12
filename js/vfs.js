/* ============================================================
 * vfs.js — 仮想ファイルシステム
 * ------------------------------------------------------------
 * サイト内のファイル・ディレクトリを管理する。
 *   VFS.HOME / addDir / addFile / normalize / getNode /
 *   list / parentOf / basename / join
 * ============================================================ */
'use strict';

const VFS = (() => {
  const HOME = '/home/ask200912';
  const root = { type: 'dir', name: '', children: {} };

  const split = (p) => p.split('/').filter(Boolean);
  const joinParts = (parts) => '/' + parts.join('/');

  /** ~ / . / .. を解釈して絶対パスにする（不正なら null） */
  function normalize(path, cwd = HOME) {
    if (typeof path !== 'string' || !path) return null;
    let parts;
    if (path === '~' || path.startsWith('~/')) {
      parts = split(HOME);
      path = path.slice(1);
    } else if (!path.startsWith('/')) {
      parts = split(cwd);
    } else {
      parts = [];
    }
    for (const seg of split(path)) {
      if (seg === '.') continue;
      if (seg === '..') parts.pop();
      else parts.push(seg);
    }
    return joinParts(parts);
  }

  function getNode(path, cwd = HOME) {
    const abs = normalize(path, cwd);
    if (abs === null) return null;
    let node = root;
    for (const part of split(abs)) {
      if (node.type !== 'dir' || !node.children[part]) return null;
      node = node.children[part];
    }
    return node;
  }

  /** ディレクトリの子を [{name, node}] で返す */
  function list(path, cwd = HOME) {
    const node = getNode(path, cwd);
    return node && node.type === 'dir'
      ? Object.keys(node.children).map((name) => ({ name, node: node.children[name] }))
      : null;
  }

  const parentOf = (p) => joinParts(split(p).slice(0, -1));
  const basename = (p) => split(p).pop() || '/';

  function join(base, rel) {
    return normalize(rel.startsWith('/') || rel.startsWith('~') ? rel : normalize(base) + '/' + rel);
  }

  /** ディレクトリを作成（親もまとめて） */
  function addDir(path) {
    let node = root;
    for (const part of split(path)) {
      if (!node.children[part]) {
        node.children[part] = { type: 'dir', name: part, children: {} };
      }
      node = node.children[part];
    }
    return node;
  }

  /** ファイルを作成。meta = { kind: 'text'|'asset', content, url } */
  function addFile(path, meta = {}) {
    const abs = normalize(path);
    const file = {
      type: 'file',
      name: basename(abs),
      kind: meta.kind || 'text',
      content: meta.content || '',
      url: meta.url || null,
    };
    addDir(parentOf(abs)).children[file.name] = file;
    return file;
  }

  return { HOME, addDir, addFile, normalize, getNode, list, parentOf, basename, join };
})();
