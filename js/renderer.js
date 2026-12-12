/* ============================================================
 * renderer.js — ページテキストの描画
 * ------------------------------------------------------------
 * NFO風テキストを等幅のまま描画する。解釈する記法は2つだけ:
 *   [img:path]           行全体が [img:...] のときだけ画像になる
 *                        （行の途中や前後に文字があれば、記法のまま表示）
 *   [link:ラベル->URL]   リンク（外部 / mailto / サイト内ファイル）
 * 記法以外の文字はすべて textContent として追加するため安全。
 * ============================================================ */
'use strict';

const Renderer = (() => {
  function buildImage(target, baseDir) {
    const node = VFS.getNode(VFS.join(baseDir, target));
    if (!node || !node.url) {
      const err = document.createElement('span');
      err.className = 'asset-error';
      err.textContent = `[image not found: ${target}]`;
      return err;
    }
    const img = document.createElement('img');
    img.src = node.url;
    return img;
  }

  function buildLink(label, target, baseDir) {
    const a = document.createElement('a');
    a.textContent = label || target;
    if (/^(https?:|mailto:)/i.test(target)) {
      a.href = target;
      if (/^https?:/i.test(target)) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
    } else {
      // サイト内ファイル → クリックで cat で開くのと同じ
      a.setAttribute('data-open', VFS.join(baseDir, target));
      a.href = '#';
    }
    return a;
  }

  /** 行内の [link:...] だけを要素に変換し、他は textNode のまま */
  function fillLine(el, text, baseDir) {
    const re = /\[link:([^\]]+?)->([^\]]+)\]/g;
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
      el.appendChild(buildLink(m[1], m[2], baseDir));
      last = m.index + m[0].length;
    }
    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
  }

  function renderText(source, baseDir) {
    const frag = document.createDocumentFragment();
    for (const raw of source.split(/\r?\n/)) {
      const line = raw.replace(/\t/g, '    ');
      // 行全体が [img:...] のときだけ画像にする（行中に混ざると記法のまま出る）
      const img = line.match(/^\s*\[img:([^\]]+)\]\s*$/);
      if (img) {
        const fig = document.createElement('figure');
        fig.className = 'open-img';
        fig.appendChild(buildImage(img[1], baseDir));
        frag.appendChild(fig);
        continue;
      }
      const div = document.createElement('div');
      div.className = 'art-line';
      if (line) fillLine(div, line, baseDir);
      else div.textContent = '\u00a0'; // 空行の高さを保持
      frag.appendChild(div);
    }
    return frag;
  }

  return { renderText };
})();
