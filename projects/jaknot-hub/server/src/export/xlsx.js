import { readZip, writeZip } from './zip.js';

/** Small XLSX helpers working directly on the XML, so everything we do not touch stays byte-identical. */

export const xmlUnescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
// eslint-disable-next-line no-control-regex
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
export const xmlEscape = (s) => String(s).replace(INVALID_XML, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const colToNum = (col) => [...col].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
export const numToCol = (n) => { let s = ''; for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s; return s; };

const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:.-]+)="([^"]*)"/g)].map((m) => [m[1], xmlUnescape(m[2])]));

export function readSharedStrings(xml) {
  if (!xml) return [];
  return [...xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => xmlUnescape([...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')));
}

/** Opens a workbook buffer: { entries, sheetPath(name), sharedStrings }. */
export function openWorkbook(buf) {
  const entries = readZip(buf);
  const text = (name) => (entries.has(name) ? entries.get(name).toString('utf8') : null);
  const wb = text('xl/workbook.xml');
  const rels = text('xl/_rels/workbook.xml.rels');
  if (!wb || !rels) throw new Error('Not an Excel workbook (workbook.xml missing)');
  const relTarget = Object.fromEntries([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => attrs(m[0])).map((a) => [a.Id, a.Target]));
  const sheets = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => attrs(m[0])).map((a) => {
    const target = relTarget[a['r:id']] || '';
    return { name: a.name, state: a.state || 'visible', path: target.startsWith('/') ? target.slice(1) : `xl/${target}` };
  });
  const sharedStrings = readSharedStrings(text('xl/sharedStrings.xml'));
  return {
    entries, sheets, sharedStrings, text,
    sheetPath(name) { const s = sheets.find((x) => x.name === name); if (!s) throw new Error(`Sheet "${name}" not found in the template`); return s.path; },
    hasSheet: (name) => sheets.some((x) => x.name === name),
  };
}

/** Reads a sheet into rows: Map(rowNumber -> Map(columnLetter -> string)). Only non-empty cells are kept. */
export function readSheet(wb, name) {
  const xml = wb.text(wb.sheetPath(name));
  const rows = new Map();
  for (const rm of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = Number(attrs(rm[1]).r);
    if (!rm[2]) continue;
    const cells = new Map();
    for (const cm of rm[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = attrs(cm[1]);
      const col = a.r.replace(/\d+/g, '');
      const inner = cm[2] || '';
      let v = null;
      if (a.t === 's') { const m = inner.match(/<v>(\d+)<\/v>/); if (m) v = wb.sharedStrings[Number(m[1])]; }
      else if (a.t === 'inlineStr') v = xmlUnescape([...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(''));
      else { const m = inner.match(/<v>([\s\S]*?)<\/v>/); if (m) v = xmlUnescape(m[1]); }
      if (v !== null && v !== '') cells.set(col, v);
    }
    if (cells.size) rows.set(r, cells);
  }
  return rows;
}

/**
 * Writes cell values into an existing worksheet XML.
 * `rowsData`: Map(rowNumber -> Map(col -> string | number)). Existing styles on those cells are kept,
 * other cells in the same rows are left alone. Text goes through the shared string table.
 */
export function writeCells(wb, sheetName, rowsData) {
  const path = wb.sheetPath(sheetName);
  let xml = wb.text(path);
  let sst = wb.text('xl/sharedStrings.xml');
  if (sst === null) throw new Error('Template has no sharedStrings.xml');
  let siCount = (sst.match(/<si\b/g) || []).length;
  const additions = []; let usedRefs = 0;
  const addString = (s) => { additions.push(`<si><t xml:space="preserve">${xmlEscape(s)}</t></si>`); usedRefs += 1; siCount += 1; return siCount - 1; };

  for (const [rowNum, values] of rowsData) {
    const open = xml.indexOf(`<row r="${rowNum}"`);
    let existing = new Map(); let rowAttrs = ` r="${rowNum}"`; let start = -1; let end = -1;
    if (open >= 0) {
      const tagEnd = xml.indexOf('>', open);
      const tag = xml.slice(open, tagEnd + 1);
      rowAttrs = tag.replace(/^<row/, '').replace(/\/?>$/, '');
      start = open;
      if (tag.endsWith('/>')) end = tagEnd + 1;
      else end = xml.indexOf('</row>', tagEnd) + '</row>'.length;
      const inner = tag.endsWith('/>') ? '' : xml.slice(tagEnd + 1, end - '</row>'.length);
      for (const cm of inner.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const a = attrs(cm[1]);
        existing.set(a.r.replace(/\d+/g, ''), { style: a.s, raw: cm[0] });
      }
    }
    const cols = new Set([...existing.keys(), ...values.keys()]);
    const ordered = [...cols].sort((a, b) => colToNum(a) - colToNum(b));
    const cells = ordered.map((col) => {
      const ref = `${col}${rowNum}`;
      if (!values.has(col)) return existing.get(col).raw;
      const style = existing.get(col)?.style;
      const s = style ? ` s="${style}"` : '';
      const v = values.get(col);
      if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${s}><v>${v}</v></c>`;
      return `<c r="${ref}"${s} t="s"><v>${addString(String(v))}</v></c>`;
    }).join('');
    const rowXml = `<row${rowAttrs}>${cells}</row>`;
    if (start >= 0) xml = xml.slice(0, start) + rowXml + xml.slice(end);
    else {
      // Insert in row order (rows beyond what the template pre-created).
      const after = [...xml.matchAll(/<row r="(\d+)"/g)].find((m) => Number(m[1]) > rowNum);
      const at = after ? after.index : xml.indexOf('</sheetData>');
      xml = xml.slice(0, at) + rowXml + xml.slice(at);
    }
  }
  if (additions.length) {
    sst = sst.replace('</sst>', `${additions.join('')}</sst>`)
      .replace(/(<sst\b[^>]*?)\suniqueCount="\d+"/, `$1 uniqueCount="${siCount}"`)
      .replace(/(<sst\b[^>]*?)\scount="(\d+)"/, (_, head, n) => `${head} count="${Number(n) + usedRefs}"`);
    wb.entries.set('xl/sharedStrings.xml', Buffer.from(sst, 'utf8'));
  }
  wb.entries.set(path, Buffer.from(xml, 'utf8'));
}

export const saveWorkbook = (wb) => writeZip(wb.entries);

/** Data validation formulas of one column, read from the Template sheet XML: { 'AF': '<formula1>' }. */
export function readColumnValidations(wb, sheetName, row = 7) {
  const xml = wb.text(wb.sheetPath(sheetName));
  const out = {};
  for (const m of xml.matchAll(/<dataValidation\b([^>]*)>([\s\S]*?)<\/dataValidation>/g)) {
    const a = attrs(m[1]);
    const first = (a.sqref || '').split(/\s+/)[0];
    const mm = first.match(new RegExp(`^([A-Z]+)${row}(?::|$)`));
    if (!mm) continue;
    const f1 = m[2].match(/<formula1>([\s\S]*?)<\/formula1>/);
    out[mm[1]] = { type: a.type, formula1: f1 ? xmlUnescape(f1[1]) : null, error: a.error };
  }
  return out;
}
