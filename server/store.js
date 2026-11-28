// Ledger storage: one JSON file (data/ledger.json, a Docker volume in production).
// Writes are atomic (write to a temp file, then rename) so a crash never leaves half a file.
import fs from 'fs';
import path from 'path';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
const FILE = path.join(DATA_DIR, 'ledger.json');

/** Demo starting point: 8 chit members with a monthly due, an opening balance, no payments yet. */
export function seed() {
  return {
    version: 1,
    account: { balance: 48500, updatedAt: new Date().toISOString() },
    members: [
      { id: 'm1', name: 'Ramesh Patil',    phone: '919800000001', due: 2000 },
      { id: 'm2', name: 'Sunita Deshmukh', phone: '919800000002', due: 2000 },
      { id: 'm3', name: 'Priya Sharma',    phone: '919800000003', due: 2000 },
      { id: 'm4', name: 'Mohammed Ansari', phone: '919800000004', due: 2000 },
      { id: 'm5', name: 'Venkatesh Reddy', phone: '919800000005', due: 2000 },
      { id: 'm6', name: 'Lakshmi Iyer',    phone: '919800000006', due: 2000 },
      { id: 'm7', name: 'Manjunath Gowda', phone: '919800000007', due: 2000 },
      { id: 'm8', name: 'Kavita Joshi',    phone: '919800000008', due: 2000 },
    ],
    payments: [],
    nextId: 1,
  };
}

let db = null;

export function load() {
  if (db) return db;
  try {
    db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    db = seed();
    save();
  }
  return db;
}

export function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

export function reset() {
  db = seed();
  save();
  return db;
}

export const dataFile = () => FILE;
