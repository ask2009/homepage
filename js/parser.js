/* ============================================================
 * parser.js — コマンドラインの字句解析
 * ------------------------------------------------------------
 * 単純な文字列一致ではなく、引用符・複数空白・エスケープを
 * 適切に扱えるトークナイザ。
 *
 *   Parser.tokenize('echo "hello  world"')
 *   → ['echo', 'hello  world']
 * ============================================================ */
'use strict';

const Parser = (() => {
  /**
   * コマンドラインをトークン列に分解する。
   * - 空白で分割
   * - "..." と '...' による引用（空白を含む引数）
   * - \ によるエスケープ
   */
  function tokenize(line) {
    const tokens = [];
    let current = '';
    let hasToken = false;
    let quote = null; // null | '"' | "'"

    const push = () => {
      if (hasToken) tokens.push(current);
      current = '';
      hasToken = false;
    };

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];

      if (quote) {
        if (ch === quote) {
          quote = null;
        } else if (ch === '\\' && quote === '"' && i + 1 < line.length) {
          const next = line[++i];
          // シェルの二重引用符内のエスケープに準拠
          if (next === '"' || next === '\\' || next === '$') current += next;
          else current += '\\' + next;
        } else {
          current += ch;
          hasToken = true;
        }
        continue;
      }

      if (ch === '"' || ch === "'") {
        quote = ch;
        hasToken = true;
        continue;
      }

      if (ch === '\\' && i + 1 < line.length) {
        current += line[++i];
        hasToken = true;
        continue;
      }

      if (ch === ' ' || ch === '\t') {
        push();
        continue;
      }

      current += ch;
      hasToken = true;
    }

    // 未閉鎖の引用符は開いたままの文字として扱う（寛容に解釈）
    push();
    return tokens;
  }

  /** コマンド名と引数配列に分割する */
  function parse(line) {
    const tokens = tokenize(line);
    if (tokens.length === 0) return null;
    return { command: tokens[0], args: tokens.slice(1) };
  }

  return { tokenize, parse };
})();
