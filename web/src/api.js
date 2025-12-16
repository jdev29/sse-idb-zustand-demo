export async function apiGetRoom(roomId) {
  const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`);
  if (!res.ok) throw new Error("Failed to fetch room");
  return res.json();
}

export async function apiUpdateRoom(roomId, text) {
  const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error("Failed to update room");
  return res.json();
}
