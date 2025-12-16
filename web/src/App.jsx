import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRoomStore } from "./store";

export default function App() {
  const roomId = useRoomStore((s) => s.roomId);
  const text = useRoomStore((s) => s.text);
  const updatedAt = useRoomStore((s) => s.updatedAt);
  const status = useRoomStore((s) => s.status);
  const lastEvent = useRoomStore((s) => s.lastEvent);

  const setRoomId = useRoomStore((s) => s.setRoomId);
  const loadFromIDB = useRoomStore((s) => s.loadFromIDB);
  const syncFromServer = useRoomStore((s) => s.syncFromServer);
  const updateText = useRoomStore((s) => s.updateText);

  const [inputRoom, setInputRoom] = useState(roomId);
  const [draft, setDraft] = useState("");

  const sseRef = useRef(null);

  const updatedAtText = useMemo(() => {
    if (!updatedAt) return "-";
    return new Date(updatedAt).toLocaleString();
  }, [updatedAt]);

  // (A) Cada vez que cambia roomId:
  // 1) carga rápido desde IndexedDB
  // 2) sincroniza con servidor
  // 3) abre SSE para escuchar cambios
  useEffect(() => {
    let alive = true;

    (async () => {
      await loadFromIDB();
      if (alive) await syncFromServer();
    })();

    // cerrar SSE previo
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }

    // abrir SSE
    const source = new EventSource(`/api/events?roomId=${encodeURIComponent(roomId)}`);
    sseRef.current = source;

    source.addEventListener("hello", () => {
      // solo info
      // console.log("SSE hello");
    });

    source.addEventListener("room-updated", async (e) => {
      // Cuando el backend avisa cambio, sincronizamos
      // Nota: podrías usar e.data.updatedAt para decidir si vale la pena sync,
      // aquí hacemos sync directo para simplicidad.
      await syncFromServer();
    });

    source.onerror = () => {
      // Si se cae, EventSource reintenta solo.
      // (En producción, aquí podrías activar fallback a polling)
    };

    return () => {
      alive = false;
      source.close();
    };
  }, [roomId, loadFromIDB, syncFromServer]);

  const handleJoinRoom = () => {
    const next = (inputRoom || "default").trim();
    setRoomId(next);
    setDraft("");
  };

  const handleSave = async () => {
    const nextText = draft.trim();
    if (!nextText) return;
    await updateText(nextText);
    setDraft("");
  };

  return (
    <div style={{ fontFamily: "system-ui", padding: 20, maxWidth: 720, margin: "0 auto" }}>
      <h2>SSE + IndexedDB + Zustand (Demo)</h2>

      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 16 }}>
        <input
          value={inputRoom}
          onChange={(e) => setInputRoom(e.target.value)}
          placeholder="roomId (ej: job-123)"
          style={{ padding: 8, flex: 1 }}
        />
        <button onClick={handleJoinRoom} style={{ padding: "8px 12px" }}>
          Entrar
        </button>
      </div>

      <div style={{ padding: 12, border: "1px solid #ddd" }}>
        <div style={{ marginBottom: 8 }}>
          <strong>Room:</strong> {roomId}
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>Estado:</strong> {status}
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>Última sync:</strong> {updatedAtText}
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>Último evento:</strong> {lastEvent}
        </div>

        <hr />

        <div style={{ marginBottom: 8 }}>
          <strong>Texto actual:</strong>
        </div>
        <pre style={{ background: "#f6f6f6", padding: 12, whiteSpace: "pre-wrap" }}>
          {text || "(vacío)"}
        </pre>

        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escribe y guarda (se replica a otros clientes en el mismo room)"
            style={{ padding: 8, flex: 1 }}
          />
          <button onClick={handleSave} style={{ padding: "8px 12px" }}>
            Guardar
          </button>
        </div>

        <p style={{ marginTop: 12, color: "#666" }}>
          Abre esta app en 2 pestañas, entra al mismo <code>roomId</code> y guarda texto:
          el otro cliente se actualizará automático por SSE y ambos persistirán en IndexedDB.
        </p>
      </div>
    </div>
  );
}
