import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

// -----------------------------
// "DB" en memoria (demo)
// roomId -> { text, updatedAt }
// -----------------------------
const roomState = new Map();

// -----------------------------
// SSE clients: roomId -> Set(res)
// -----------------------------
const clientsByRoom = new Map();

function ensureRoom(roomId) {
  if (!roomState.has(roomId)) {
    roomState.set(roomId, {
      text: `Hello from server. Room: ${roomId}`,
      updatedAt: Date.now(),
    });
  }
  return roomState.get(roomId);
}

function addClient(roomId, res) {
  if (!clientsByRoom.has(roomId)) {
    clientsByRoom.set(roomId, new Set());
  }
  clientsByRoom.get(roomId).add(res);
}

function removeClient(roomId, res) {
  const set = clientsByRoom.get(roomId);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) clientsByRoom.delete(roomId);
}

function emitToRoom(roomId, event, payload) {
  const set = clientsByRoom.get(roomId);
  if (!set) return;

  const data = JSON.stringify(payload);

  for (const res of set) {
    res.write(`event: ${event}\n`);
    res.write(`data: ${data}\n\n`);
  }
}

// -----------------------------
// SSE endpoint
// GET /events?roomId=abc
// -----------------------------
app.get("/events", (req, res) => {
  const roomId = String(req.query.roomId || "default");

  // SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  // Importante: enviar algo inicial para “abrir” stream
  res.write(`event: hello\n`);
  res.write(`data: ${JSON.stringify({ ok: true, roomId })}\n\n`);

  // Registrar cliente
  addClient(roomId, res);

  // Heartbeat para evitar timeouts de proxies
  const heartbeat = setInterval(() => {
    // comentario SSE
    res.write(`: ping ${Date.now()}\n\n`);
  }, 15000);

  req.on("close", () => {
    clearInterval(heartbeat);
    removeClient(roomId, res);
  });
});

// -----------------------------
// GET state room
// GET /rooms/:roomId
// -----------------------------
app.get("/rooms/:roomId", (req, res) => {
  const roomId = String(req.params.roomId || "default");
  const st = ensureRoom(roomId);
  res.json({ roomId, ...st });
});

// -----------------------------
// Update room text
// POST /rooms/:roomId
// body: { text: "..." }
// -----------------------------
app.post("/rooms/:roomId", (req, res) => {
  const roomId = String(req.params.roomId || "default");
  const { text } = req.body || {};

  if (typeof text !== "string") {
    return res.status(400).json({ error: "text must be string" });
  }

  const next = {
    text,
    updatedAt: Date.now(),
  };

  roomState.set(roomId, next);

  // Emitir evento SSE para los que escuchan ese room
  emitToRoom(roomId, "room-updated", { roomId, updatedAt: next.updatedAt });

  res.json({ ok: true, roomId, ...next });
});

const PORT = process.env.PORT || 5179;
app.listen(PORT, () => {
  console.log(`SSE server running on http://localhost:${PORT}`);
});
