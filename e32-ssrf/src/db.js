// The lab's database: SQLite in memory (Node's own node:sqlite, no extra package), with the sample data.
// db.get(sql, [values]) returns one row (or undefined), db.run(sql, [values]) makes a change and returns {changes}.
// The slots are $1, $2, ... and the values in the list fill them in order: $1 gets the first value, $2 the second.
// node:sqlite reads "$1" as a named slot and won't bind it from a plain list ("column index out of range", tested
// 2026-11-06), so this helper names each value by its place in the list: item 0 fills $1, item 1 fills $2.
import { DatabaseSync } from 'node:sqlite';

// Fixed random IDs, so a script can name them (the switch "Order IDs: random").
export const RANDOM_IDS = {
  1042: '7f3c9a2e-5b1d-4e8a-9c27-1d6b0e4f8a31',
  1043: 'c41e8d07-92af-4b6e-8d15-6a3f2b9c7e50',
};

const named = (values = []) => Object.fromEntries(values.map((v, i) => [`$${i + 1}`, v]));

// A tiny PDF with made-up lines, made in memory (never read from disk).
function pdf(lines) {
  const text = lines.map((l, i) => `BT /F1 14 Tf 60 ${740 - i * 24} Td (${l}) Tj ET`).join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

export function createDb() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, email TEXT, password TEXT, name TEXT, address TEXT);
    CREATE TABLE orders (id TEXT PRIMARY KEY, number INTEGER, owner_id INTEGER, owner TEXT, items TEXT, total TEXT,
                         address TEXT, note TEXT);
    CREATE TABLE invoices (name TEXT PRIMARY KEY, owner_id INTEGER, order_number INTEGER, pdf BLOB);
    CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price TEXT, about TEXT);
  `);
  const db = {
    get: async (q, values) => sql.prepare(q).get(named(values)),
    run: async (q, values) => { const r = sql.prepare(q).run(named(values)); return { changes: Number(r.changes) }; },
    all: (q, values) => sql.prepare(q).all(named(values)),
    one: (q, values) => sql.prepare(q).get(named(values)),
    seed(ids = 'numbers') {
      sql.exec('DELETE FROM users; DELETE FROM orders; DELETE FROM invoices; DELETE FROM products;');
      const u = sql.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)');
      u.run(1, 'ana', 'ana@shop.test', 'ana-lab-pass', 'Ana Lee', '12 Sample Street, Testville');
      u.run(2, 'ben', 'ben@shop.test', 'ben-lab-pass', 'Ben Cole', '34 Example Road, Labtown');
      const o = sql.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      const id = n => (ids === 'random' ? RANDOM_IDS[n] : String(n));
      o.run(id(1042), 1042, 1, 'Ana', 'Blue mug x 1, Tea sampler x 2', '23.50', '12 Sample Street, Testville', 'Leave at the door');
      o.run(id(1043), 1043, 2, 'Ben', 'Desk lamp x 1, Notebook x 3', '41.00', '34 Example Road, Labtown', 'Ring twice');
      const i = sql.prepare('INSERT INTO invoices VALUES (?, ?, ?, ?)');
      i.run('invoice-1042.pdf', 1, 1042, pdf(['Lab Shop - invoice 1042 (sample data)', 'Ana Lee', 'Blue mug x 1, Tea sampler x 2', 'Total 23.50']));
      i.run('invoice-1043.pdf', 2, 1043, pdf(['Lab Shop - invoice 1043 (sample data)', 'Ben Cole', 'Desk lamp x 1, Notebook x 3', 'Total 41.00']));
      const p = sql.prepare('INSERT INTO products VALUES (?, ?, ?, ?)');
      p.run(5, 'Blue mug', '8.50', 'A blue mug for tea.');
      p.run(6, 'Tea sampler', '7.50', 'Five teas to try.');
      p.run(7, 'Desk lamp', '29.00', 'A small lamp for a desk.');
      p.run(8, 'Notebook', '4.00', 'Lined, 80 pages.');
    },
  };
  return db;
}
