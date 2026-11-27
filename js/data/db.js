// Minimal IndexedDB wrapper. One object store per collection + a key/value store.
import { COLLECTIONS } from '../core/backup.js';

const NAME = 'little-world';
const VERSION = 1;
let dbp = null;

function req(r) {
  return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
export function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const c of COLLECTIONS) if (!db.objectStoreNames.contains(c)) db.createObjectStore(c, { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('データベースが他のタブで使用中です'));
  });
  return dbp;
}
export async function getAll(store) {
  const db = await open();
  return req(db.transaction(store).objectStore(store).getAll());
}
export async function getKV(key) {
  const db = await open();
  const r = await req(db.transaction('kv').objectStore('kv').get(key));
  return r ? r.value : undefined;
}
/**
 * Atomic write. ops: [{ store, put }, { store, del }, { store, clear: true }, { kv, value }, { kv, del: true }]
 * Everything succeeds together or nothing is written.
 */
export async function write(ops) {
  const db = await open();
  const stores = [...new Set(ops.map((o) => (o.kv ? 'kv' : o.store)))];
  if (!stores.length) return;
  return new Promise((res, rej) => {
    const tx = db.transaction(stores, 'readwrite');
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('保存に失敗しました'));
    for (const o of ops) {
      if (o.kv) {
        const s = tx.objectStore('kv');
        if (o.del) s.delete(o.kv); else s.put({ key: o.kv, value: o.value });
      } else {
        const s = tx.objectStore(o.store);
        if (o.clear) s.clear();
        else if (o.del) s.delete(o.del);
        else s.put(o.put);
      }
    }
  });
}
