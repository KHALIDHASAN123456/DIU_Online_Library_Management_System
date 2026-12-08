// Small CSV reader (quotes, commas and line breaks inside quotes, BOM, Windows line endings)
function parse(text) {
  text = String(text || '').replace(/^\uFEFF/, '');
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

const norm = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');

// Rows as objects keyed by the simplified header ("Student ID" -> studentid); _line is the line number in the file
function toObjects(text) {
  const rows = parse(text);
  if (!rows.length) return { headers: [], records: [] };
  const headers = rows[0].map(norm);
  const records = rows.slice(1).map((r, i) => ({ _line: i + 2, ...Object.fromEntries(headers.map((h, j) => [h, String(r[j] ?? '').trim()])) }));
  return { headers, records };
}

module.exports = { parse, toObjects };
