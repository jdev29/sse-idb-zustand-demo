import { create } from "zustand";
import { apiGetRoom, apiUpdateRoom } from "./api";
import { idbGetRoom, idbPutRoom } from "./idb";

export const useRoomStore = create((set, get) => ({
  roomId: "default",
  text: "",
  updatedAt: 0,
  status: "idle", // idle | loading | syncing | error
  lastEvent: "",

  setRoomId: (roomId) => set({ roomId }),

  // 1) Cargar desde IndexedDB (rápido)
  loadFromIDB: async () => {
    const { roomId } = get();
    const cached = await idbGetRoom(roomId);
    if (cached) {
      set({
        text: cached.text,
        updatedAt: cached.updatedAt,
        lastEvent: "Loaded from IndexedDB",
      });
    }
  },

  // 2) Sincronizar desde backend (source of truth)
  syncFromServer: async () => {
    const { roomId } = get();
    set({ status: "syncing" });
    try {
      const server = await apiGetRoom(roomId);

      set({
        text: server.text,
        updatedAt: server.updatedAt,
        status: "idle",
        lastEvent: "Synced from server",
      });

      // persistir en IDB
      await idbPutRoom({
        roomId,
        text: server.text,
        updatedAt: server.updatedAt,
      });
    } catch (e) {
      set({ status: "error", lastEvent: String(e?.message || e) });
    }
  },

  // 3) Update local + server (optimista)
  updateText: async (nextText) => {
    const { roomId } = get();
    const optimistic = { roomId, text: nextText, updatedAt: Date.now() };

    // UI inmediata + IDB
    set({
      text: optimistic.text,
      updatedAt: optimistic.updatedAt,
      status: "syncing",
      lastEvent: "Optimistic update (local)",
    });
    await idbPutRoom(optimistic);

    // Enviar a backend
    try {
      const saved = await apiUpdateRoom(roomId, nextText);

      // Ajustar con el timestamp del server
      set({
        text: saved.text,
        updatedAt: saved.updatedAt,
        status: "idle",
        lastEvent: "Saved to server",
      });
      await idbPutRoom({ roomId, text: saved.text, updatedAt: saved.updatedAt });
    } catch (e) {
      set({ status: "error", lastEvent: String(e?.message || e) });
    }
  },
}));
