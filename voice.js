export function roomVoice(socket, emit, notify) {
  const peers = new Map();
  let stream = null, session = null, joining = false, attempt = 0;

  function paint() {
    const join = document.querySelector('[data-voice="join"]');
    if (!join) return;
    const mute = document.querySelector('[data-voice="mute"]');
    join.hidden = Boolean(session);
    join.disabled = !socket.connected || joining;
    join.textContent = joining ? "Підключення…" : "Приєднатися до голосового чату";
    mute.hidden = !session;
    mute.textContent = stream?.getAudioTracks()[0]?.enabled ? "Вимкнути мікрофон" : "Увімкнути мікрофон";
    document.querySelector('[data-voice="leave"]').hidden = !session && !joining;
    document.querySelector('[data-voice="play"]').hidden = ![...peers.values()].some((p) => p.blocked);
    const connected = [...peers.values()].filter((p) => p.pc.connectionState === "connected").length;
    const status = document.querySelector("#voice-status");
    const label = session ? "На зв’язку: " + (connected + 1) : "";
    if (status.textContent !== label) status.textContent = label;
  }

  function drop(id) {
    const peer = peers.get(id);
    if (!peer) return;
    peers.delete(id);
    peer.pc.close();
    peer.audio.srcObject = null;
    peer.audio.remove();
    paint();
  }

  function leave() {
    attempt++;
    if ((joining || session) && socket.connected) socket.emit("voice:leave");
    session = null;
    joining = false;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    for (const id of peers.keys()) drop(id);
    paint();
  }

  async function play(peer) {
    try {
      await peer.audio.play();
      peer.blocked = false;
    } catch (error) {
      peer.blocked = error.name === "NotAllowedError";
    }
    paint();
  }

  function signal(peer, data) {
    if (peers.get(peer.id) === peer && session && socket.connected) {
      socket.emit("voice:signal", { from: session.id, to: peer.id, ...data });
    }
  }

  function fail(peer) {
    if (peers.get(peer.id) !== peer) return;
    drop(peer.id);
    notify("Не вдалося з’єднатися з учасником. Спробуй знову увійти в голосовий чат.");
  }

  function open(id) {
    const pc = new RTCPeerConnection({ iceServers: session.iceServers });
    const audio = document.createElement("audio");
    audio.autoplay = true;
    document.body.append(audio);
    const peer = { id, pc, audio, candidates: [], pending: Promise.resolve(), blocked: false };
    peers.set(id, peer);
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) signal(peer, { candidate: candidate.toJSON() });
    };
    pc.ontrack = (event) => {
      audio.srcObject = event.streams[0] || new MediaStream([event.track]);
      void play(peer);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") fail(peer);
      else paint();
    };
    pc.addTrack(stream.getAudioTracks()[0], stream);
    return peer;
  }

  async function offer(peer) {
    try {
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      signal(peer, { description: peer.pc.localDescription.toJSON() });
    } catch { fail(peer); }
  }

  socket.on("voice:signal", ({ from, to, description, candidate }) => {
    if (!session || to !== session.id) return;
    const peer = peers.get(from) || open(from);
    // Applying descriptions and ICE candidates in arrival order also handles early candidates.
    peer.pending = peer.pending.then(async () => {
      if (peers.get(from) !== peer) return;
      if (description) {
        await peer.pc.setRemoteDescription(description);
        for (const item of peer.candidates) await peer.pc.addIceCandidate(item);
        peer.candidates.length = 0;
        if (description.type === "offer") {
          await peer.pc.setLocalDescription(await peer.pc.createAnswer());
          signal(peer, { description: peer.pc.localDescription.toJSON() });
        }
      } else if (peer.pc.remoteDescription) {
        await peer.pc.addIceCandidate(candidate);
      } else {
        peer.candidates.push(candidate);
      }
    }).catch(() => fail(peer));
  });
  socket.on("voice:left", drop);
  window.addEventListener("pagehide", leave);

  async function join() {
    if (joining || session || !socket.connected) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      notify("Для голосового чату відкрий гру через HTTPS або localhost у браузері з WebRTC.");
      return;
    }
    joining = true;
    const ticket = ++attempt;
    paint();
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (ticket !== attempt) {
        mic.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = mic;
      mic.getAudioTracks()[0].onended = () => {
        if (stream === mic) {
          leave();
          notify("Мікрофон від’єднано.");
        }
      };
      const result = await emit("voice:join", {});
      if (ticket !== attempt) return;
      session = result;
      joining = false;
      for (const id of result.peers) void offer(open(id));
      paint();
    } catch (error) {
      if (ticket !== attempt) return;
      leave();
      if (error.name === "NotAllowedError") notify("Дозволь доступ до мікрофона у браузері.");
      else if (error.name === "NotFoundError") notify("Браузер не знайшов мікрофона.");
      else notify(error.message || "Не вдалося підключити мікрофон.");
    }
  }

  async function action(name) {
    if (name === "join") return join();
    if (name === "leave") return leave();
    if (name === "play") return Promise.all([...peers.values()].filter((p) => p.blocked).map(play));
    const track = stream?.getAudioTracks()[0];
    if (name === "mute" && track) {
      track.enabled = !track.enabled;
      paint();
    }
  }
  return { action, leave, paint };
}
