import { createHmac, randomUUID } from "node:crypto";

function iceServers(voiceId) {
  const servers = [{ urls: "stun:stun.l.google.com:19302" }];
  const urls = (process.env.TURN_URLS || "").split(",").map((url) => url.trim()).filter(Boolean);
  if (urls.length && process.env.TURN_SECRET) {
    const username = Math.floor(Date.now() / 1000 + 86400) + ":" + voiceId;
    const credential = createHmac("sha1", process.env.TURN_SECRET).update(username).digest("base64");
    servers.push({ urls, username, credential });
  }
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
