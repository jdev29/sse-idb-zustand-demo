import { openDB } from "idb";

const DB_NAME = "sse_demo_db";
const DB_VERSION = 1;
const STORE = "rooms";

let dbPromise;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "roomId" });
        }
      },
    });
  }
  return dbPromise;
}

export async function idbGetRoom(roomId) {
  const db = await getDB();
  return db.get(STORE, roomId);
}

export async function idbPutRoom(room) {
  const db = await getDB();
  await db.put(STORE, room);
}

export async function idbGetAllRooms() {
  const db = await getDB();
  return db.getAll(STORE);
}
