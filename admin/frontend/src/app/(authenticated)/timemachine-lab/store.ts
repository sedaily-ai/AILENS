import type { RecordItem } from "./model";

// The queue belongs to this browser. Do not send editorial drafts to the publishing API.
function connect(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("lens-timemachine-lab", 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore("reviews", { keyPath: "id" });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
export async function list() {
  const db = await connect();
  try {
    return await new Promise<RecordItem[]>((ok, fail) => {
      const tx = db.transaction("reviews");
      const op = tx.objectStore("reviews").getAll();
      tx.oncomplete = () =>
        ok(op.result.sort((a, b) => b.saved.localeCompare(a.saved)));
      tx.onabort = () => fail(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function persist(entry: RecordItem | string) {
  const db = await connect();
  try {
    await new Promise<void>((ok, fail) => {
      const tx = db.transaction("reviews", "readwrite");
      const store = tx.objectStore("reviews");
      if (typeof entry === "string") store.delete(entry);
      else store.add(entry);
      tx.oncomplete = () => ok();
      tx.onabort = () => fail(tx.error);
    });
  } finally {
    db.close();
  }
}
