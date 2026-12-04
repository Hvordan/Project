import { createHmac, randomUUID } from "node:crypto";

// Cloudflare Realtime TURN: облікові дані видає API, тому кешуємо їх і оновлюємо у фоні
// (обробник voice:join синхронний). Вмикається змінними CF_TURN_KEY_ID і CF_TURN_API_TOKEN.
let cfServers = [];
export async function refreshCloudflare() {
  try {
    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${process.env.CF_TURN_KEY_ID}/credentials/generate-ice-servers`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.CF_TURN_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ttl: 86400 }),
      },
    );
    if (!res.ok) return console.warn("Cloudflare TURN: відповідь " + res.status);
    cfServers = [].concat((await res.json()).iceServers ?? []).map((server) => ({
      ...server,
      urls: [].concat(server.urls).filter((url) => !/:53(\?|$)/.test(url)), // порт 53 браузери блокують
    }));
  } catch (err) {
    console.warn("Cloudflare TURN: " + err.message);
  }
}
if (process.env.CF_TURN_KEY_ID && process.env.CF_TURN_API_TOKEN) {
  refreshCloudflare();
  setInterval(refreshCloudflare, 12 * 3600 * 1000).unref(); // дані живуть 24 год, оновлюємо кожні 12
}

function iceServers(voiceId) {
  const servers = [{ urls: "stun:stun.l.google.com:19302" }];
  const urls = (process.env.TURN_URLS || "").split(",").map((url) => url.trim()).filter(Boolean);
  if (urls.length && process.env.TURN_SECRET) {
    const username = Math.floor(Date.now() / 1000 + 86400) + ":" + voiceId;
    const credential = createHmac("sha1", process.env.TURN_SECRET).update(username).digest("base64");
    servers.push({ urls, username, credential });
  }
  if (cfServers.length) return [...servers, ...cfServers];
  return servers;
}

export function roomVoice(members) {
  function participants(socket) {
    const identity = socket.data.identity;
    const room = identity && members.get(identity.code);
    if (room?.get(identity?.id) !== socket) return [];
    return [...room.values()].filter((member) => member !== socket && member.data.voiceId);
  }

  function leave(socket) {
    if (!socket.data.voiceId) return;
    for (const peer of participants(socket)) peer.emit("voice:left", socket.data.voiceId);
    delete socket.data.voiceId;
  }

  function register(socket, on) {
    on("voice:join", () => {
      if (!socket.data.identity) throw new Error("Спочатку приєднайся до кімнати.");
      const peers = participants(socket).map((peer) => peer.data.voiceId);
      const id = socket.data.voiceId ??= randomUUID();
      return { id, peers, iceServers: iceServers(id) };
    });
    socket.on("voice:leave", () => leave(socket));
    socket.on("voice:signal", (packet) => {
      if (!socket.data.voiceId || packet?.from !== socket.data.voiceId) return;
      const peer = participants(socket).find((member) => member.data.voiceId === packet.to);
      if (!peer) return;
      const { description, candidate } = packet;
      let signal;
      if (["offer", "answer"].includes(description?.type) && typeof description.sdp === "string") {
        signal = { description: { type: description.type, sdp: description.sdp } };
      } else if (typeof candidate?.candidate === "string") {
        signal = { candidate: { candidate: candidate.candidate, sdpMid: candidate.sdpMid,
          sdpMLineIndex: candidate.sdpMLineIndex, usernameFragment: candidate.usernameFragment } };
      } else return;
      peer.emit("voice:signal", { from: socket.data.voiceId, to: peer.data.voiceId, ...signal });
    });
  }
  return { register, leave };
}
