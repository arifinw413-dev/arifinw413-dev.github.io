/**
 * A tiny, SAFE markdown reader for AI answers: headings, bullet / numbered lists, paragraphs, **bold** and `code`.
 * It returns plain data; React renders it as text nodes, so model output can never inject HTML.
 */
export function parseInline(text) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0; let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    const tok = m[0];
    out.push(tok.startsWith('**') ? { text: tok.slice(2, -2), bold: true } : { text: tok.slice(1, -1), code: true });
    last = m.index + tok.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.length ? out : [{ text: '' }];
}

export function parseMarkdownLite(source) {
  const blocks = [];
  let para = []; let list = null;
  const flushPara = () => { if (para.length) { blocks.push({ type: 'p', inline: parseInline(para.join(' ')) }); para = []; } };
  const flushList = () => { if (list) { blocks.push(list); list = null; } };
  for (const raw of String(source ?? '').replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    const heading = line.match(/^#{1,4}\s+(.*)$/);
    const bullet = line.match(/^(?:[-*•])\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (heading) { flushPara(); flushList(); blocks.push({ type: 'h', inline: parseInline(heading[1]) }); }
    else if (bullet || numbered) {
      flushPara();
      const type = bullet ? 'ul' : 'ol';
      if (!list || list.type !== type) { flushList(); list = { type, items: [] }; }
      list.items.push(parseInline((bullet || numbered)[1]));
    } else { flushList(); para.push(line); }
  }
  flushPara(); flushList();
  return blocks;
}
