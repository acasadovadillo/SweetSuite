/*
 * Taberna — La conexión directa entre el máster y los jugadores.
 *
 * Sin servidor propio: los navegadores hablan entre sí por WebRTC (un
 * «DataChannel»), cifrado de punta a punta por el propio WebRTC. Para
 * encontrarse usan un servicio público de señalización, el de PeerJS
 * (0.peerjs.com), que solo pasa notas de uno a otro:
 *
 *   El máster se apunta con el nombre «taberna-<sala>» y espera.
 *   El jugador se apunta con un nombre al azar y le manda su oferta; el
 *   máster contesta, se cruzan las rutas (los «candidatos») y ya hablan
 *   directamente. El servicio no ve nada más.
 *
 * Las notas van cifradas (AES-GCM) con la clave del enlace de invitación,
 * que va tras la «#» y por eso no llega nunca a ningún servidor. Así el
 * servicio no puede leerlas ni hacerse pasar por el máster: quien no tenga
 * el enlace no sabe cifrar una nota que el otro acepte. Cada nota va atada a
 * quién la manda y a quién (no se puede reenviar a otro).
 *
 * El servicio solo deja pasar notas con forma de PeerJS (una oferta con su
 * SDP, etc.), así que van dentro de una con un SDP de relleno (FIJO) y lo
 * nuestro en «metadata» o en el texto del candidato.
 *
 * En desarrollo (localhost) se usa el que imita tools/dev/servidor.py, salvo
 * que se pida el de verdad (localStorage «taberna_senal» = «nube»).
 * Sin pantalla: la usan invitar.js (el máster) y unirse.js (el jugador).
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});

  const NUBE = "wss://0.peerjs.com/peerjs";
  const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }];
  const TROZO = 15000;              // los mensajes largos (el mapa) van a trozos
  const MAXIMO = 4 * 1024 * 1024;   // y uno entero no pasa de esto
  const FIJO = "v=0\r\no=- 1000000000000000000 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\na=extmap-allow-mixed\r\na=msid-semantic: WMS\r\n" +
    "m=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\na=ice-ufrag:tabe\r\na=ice-pwd:tabernatabernatabernatab\r\na=ice-options:trickle\r\n" +
    "a=fingerprint:sha-256 " + Array(32).fill("AB").join(":") + "\r\na=setup:actpass\r\na=mid:0\r\na=sctp-port:5000\r\na=max-message-size:262144\r\n";

  const disponible = () => "RTCPeerConnection" in window && "WebSocket" in window && !!(window.crypto && crypto.subtle);
  const local = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const nube = () => { try { return localStorage.getItem("taberna_senal") === "nube"; } catch (e) { return false; } };

  // ── Azar y base64url ──
  const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const deB64 = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const nuevaSala = () => hex(8);
  const nuevaClave = () => b64(crypto.getRandomValues(new Uint8Array(16)));
  const salaValida = (s) => /^[0-9a-f]{16}$/.test(String(s || ""));
  const claveValida = (k) => /^[A-Za-z0-9_-]{22}$/.test(String(k || ""));
  const idMaster = (sala) => "taberna-" + sala;

  // ── Cifrado de las notas ──
  const llave = (k) => crypto.subtle.importKey("raw", deB64(k), "AES-GCM", false, ["encrypt", "decrypt"]);
  const enc = new TextEncoder(), dec = new TextDecoder();
  async function cifrar(key, de, para, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(de + ">" + para) }, key, enc.encode(JSON.stringify(obj)));
    return b64(iv) + "." + b64(new Uint8Array(c));
  }
  async function descifrar(key, de, para, s) {
    const [iv, c] = String(s || "").split(".");
    const t = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv), additionalData: enc.encode(de + ">" + para) }, key, deB64(c));
    return JSON.parse(dec.decode(t));
  }
  async function huella(secreto) {
    const h = await crypto.subtle.digest("SHA-256", enc.encode("taberna-jugador:" + secreto));
    return b64(new Uint8Array(h));
  }

  // ── La señalización: un WebSocket con el servicio, que se rehace solo ──
  function senal(id, alNota, alEstado) {
    let ws = null, latido = null, vivo = true, intentos = 0, abierta = false, espera = null;
    function abrir() {
      if (!vivo) return;
      const base = local() && !nube() ? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/peerjs` : NUBE;
      try { ws = new WebSocket(`${base}?key=peerjs&id=${encodeURIComponent(id)}&token=${hex(6)}&version=1.5.4`); } catch (e) { reintentar(); return; }
      ws.onmessage = (ev) => {
        let m;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.type === "OPEN") { abierta = true; intentos = 0; alEstado("abierta"); }
        else if (m.type === "ID-TAKEN") { alEstado("ocupada"); intentos = 4; ws.close(); }
        else if (m.type === "ERROR") alEstado("error");
        else if (m.type === "OFFER" || m.type === "ANSWER" || m.type === "CANDIDATE" || m.type === "EXPIRE" || m.type === "LEAVE") alNota(m);
      };
      ws.onclose = () => { abierta = false; clearInterval(latido); if (vivo) { alEstado("caida"); reintentar(); } };
      ws.onerror = () => { /* llega también onclose */ };
      clearInterval(latido);
      latido = setInterval(() => crudo({ type: "HEARTBEAT" }), 5000);
    }
    function reintentar() {
      clearTimeout(espera);
      espera = setTimeout(abrir, Math.min(30000, 1000 * Math.pow(2, intentos++)));
    }
    function crudo(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
    abrir();
    return {
      get abierta() { return abierta; },
      oferta: (dst, con, c) => crudo({ type: "OFFER", dst, payload: { sdp: { type: "offer", sdp: FIJO }, type: "data", connectionId: con, label: con, reliable: true, serialization: "json", metadata: { c }, browser: "chrome" } }),
      respuesta: (dst, con, c) => crudo({ type: "ANSWER", dst, payload: { sdp: { type: "answer", sdp: FIJO }, type: "data", connectionId: con, browser: "chrome", metadata: { c } } }),
      candidato: (dst, con, c) => crudo({ type: "CANDIDATE", dst, payload: { candidate: { candidate: c, sdpMid: "0", sdpMLineIndex: 0 }, type: "data", connectionId: con } }),
      cerrar() { vivo = false; clearInterval(latido); clearTimeout(espera); if (ws) { try { ws.close(); } catch (e) { /* nada */ } } },
    };
  }
  // Lo nuestro dentro de una nota del servicio
  const cifradoDe = (m) => (m.type === "CANDIDATE" ? m.payload && m.payload.candidate && m.payload.candidate.candidate : m.payload && m.payload.metadata && m.payload.metadata.c);

  // ── Un enlace ya hecho: mensajes JSON, los largos a trozos ──
  // Quien lo usa pone alMensaje(m) y alSalir() (cuando se corta). Lo que llegue
  // antes de que haya quien lo lea se guarda, y se entrega entonces en orden.
  function enlace(pc, canal, quien) {
    let leer = null;
    const antes = [];
    const yo = { id: quien, abierto: false, datos: {}, alCerrar: null,
      get alMensaje() { return leer; },
      set alMensaje(f) { leer = f; while (leer && antes.length) leer(antes.shift()); } };
    let trozos = null, largo = 0, cerrado = false;
    yo.enviar = (obj) => {
      if (canal.readyState !== "open") return false;
      const s = JSON.stringify(obj);
      try {
        if (s.length <= TROZO) canal.send(s);
        else {
          const n = Math.ceil(s.length / TROZO);
          for (let i = 0; i < n; i++) canal.send("~" + (i === n - 1 ? "." : ",") + s.slice(i * TROZO, (i + 1) * TROZO));
        }
        return true;
      } catch (e) { return false; }
    };
    canal.onmessage = (ev) => {
      let s = ev.data;
      if (typeof s !== "string") return;
      if (s.charAt(0) === "~") {
        trozos = trozos || [];
        trozos.push(s.slice(2));
        largo += s.length;
        if (largo > MAXIMO) { trozos = null; largo = 0; return; }
        if (s.charAt(1) !== ".") return;
        s = trozos.join(""); trozos = null; largo = 0;
      }
      let m;
      try { m = JSON.parse(s); } catch (e) { return; }
      if (!m || typeof m !== "object") return;
      if (leer) leer(m); else if (antes.length < 50) antes.push(m);
    };
    const fin = () => {
      if (cerrado) return;
      cerrado = true; yo.abierto = false;
      try { canal.close(); } catch (e) { /* nada */ }
      try { pc.close(); } catch (e) { /* nada */ }
      if (yo.alCerrar) yo.alCerrar();
    };
    canal.onclose = fin;
    pc.addEventListener("connectionstatechange", () => { if (pc.connectionState === "failed" || pc.connectionState === "closed") fin(); });
    yo.cerrar = (despedida) => { if (despedida) yo.enviar(despedida); setTimeout(fin, despedida ? 150 : 0); };
    return yo;
  }

  // Los candidatos que llegan antes de tener la descripción del otro, a la cola
  function conCola(pc) {
    const cola = [];
    let lista = false;
    return {
      async poner(c) { if (!lista) { cola.push(c); return; } try { await pc.addIceCandidate(c); } catch (e) { /* uno malo no importa */ } },
      async listo() { lista = true; while (cola.length) { try { await pc.addIceCandidate(cola.shift()); } catch (e) { /* nada */ } } },
    };
  }

  // ── El máster: espera a los jugadores ──
  // opc: { sala, clave, max, alEstado(e), alEntrar(enlace) } · devuelve { cerrar, enlaces, estado }
  function anfitrion(opc) {
    const yo = idMaster(opc.sala), enlaces = new Map(), pend = new Map();
    let key = null, estado = "conectando", cerrado = false;
    const s = senal(yo, (m) => { nota(m).catch(() => { /* nota mala: fuera */ }); }, (e) => { estado = e; if (opc.alEstado) opc.alEstado(e); });
    async function nota(m) {
      if (cerrado || !m.src || typeof m.src !== "string" || m.src.length > 64) return;
      key = key || (await llave(opc.clave));
      const con = String((m.payload && m.payload.connectionId) || "").slice(0, 40);
      if (m.type === "OFFER") {
        const o = await descifrar(key, m.src, yo, cifradoDe(m));
        if (!o || typeof o.sdp !== "string") return;
        if (enlaces.size + pend.size >= (opc.max || 16) && !enlaces.has(m.src)) return;
        const viejo = enlaces.get(m.src);
        if (viejo) viejo.cerrar();
        const ant = pend.get(m.src);
        if (ant) { try { ant.pc.close(); } catch (e) { /* nada */ } }
        const pc = new RTCPeerConnection({ iceServers: ICE }), cola = conCola(pc);
        const p = { pc, cola, con };
        pend.set(m.src, p);
        pc.onicecandidate = async (ev) => { if (ev.candidate && !cerrado) s.candidato(m.src, con, await cifrar(key, yo, m.src, ev.candidate.toJSON())); };
        pc.ondatachannel = (ev) => {
          const en = enlace(pc, ev.channel, m.src);
          const abrir = () => {
            if (pend.get(m.src) === p) pend.delete(m.src);
            en.abierto = true;
            enlaces.set(m.src, en);
            en.alCerrar = () => { if (enlaces.get(m.src) === en) enlaces.delete(m.src); if (en.alSalir) en.alSalir(); };
            opc.alEntrar(en);
          };
          if (ev.channel.readyState === "open") abrir(); else ev.channel.onopen = abrir;
        };
        // Si en medio minuto no se ha abierto, se olvida
        setTimeout(() => { if (pend.get(m.src) === p) { pend.delete(m.src); try { pc.close(); } catch (e) { /* nada */ } } }, 30000);
        await pc.setRemoteDescription({ type: "offer", sdp: o.sdp });
        await cola.listo();
        const r = await pc.createAnswer();
        await pc.setLocalDescription(r);
        s.respuesta(m.src, con, await cifrar(key, yo, m.src, { sdp: pc.localDescription.sdp }));
      } else if (m.type === "CANDIDATE") {
        const p = pend.get(m.src);
        if (!p) return;
        p.cola.poner(await descifrar(key, m.src, yo, cifradoDe(m)));
      }
    }
    return {
      get estado() { return estado; },
      enlaces: () => [...enlaces.values()],
      cerrar(despedida) {
        cerrado = true;
        enlaces.forEach((en) => en.cerrar(despedida));
        pend.forEach((p) => { try { p.pc.close(); } catch (e) { /* nada */ } });
        pend.clear();
        setTimeout(() => s.cerrar(), 200);
      },
    };
  }

  // ── El jugador: llama al máster ──
  // opc: { sala, clave, alEstado(e), alEntrar(enlace) } · e: conectando,
  // sinMaster (no tiene Taberna abierta), conectado, caido · devuelve { cerrar }
  function invitado(opc) {
    const yo = "tbj" + hex(8), dst = idMaster(opc.sala);
    let key = null, pc = null, cola = null, con = "", en = null, cerrado = false, reloj = null, intento = 0;
    const estado = (e) => { if (opc.alEstado) opc.alEstado(e); };
    const s = senal(yo, (m) => { nota(m).catch(() => { /* nada */ }); }, (e) => { if (e === "abierta" && !en) llamar(); else if (e !== "abierta" && !en) estado("conectando"); });
    async function llamar() {
      if (cerrado || en || !s.abierta) return;
      clearTimeout(reloj);
      const mio = ++intento;
      key = key || (await llave(opc.clave));
      if (pc) { try { pc.close(); } catch (e) { /* nada */ } }
      pc = new RTCPeerConnection({ iceServers: ICE });
      cola = conCola(pc);
      con = "dc_" + hex(6);
      const canal = pc.createDataChannel("taberna", { ordered: true });
      const este = pc;
      // Se escucha desde ya: el saludo del máster puede llegar antes que onopen
      const nuevo = enlace(este, canal, dst);
      pc.onicecandidate = async (ev) => { if (ev.candidate && este === pc) s.candidato(dst, con, await cifrar(key, yo, dst, ev.candidate.toJSON())); };
      canal.onopen = () => {
        if (este !== pc || cerrado) return;
        clearTimeout(reloj);
        en = nuevo;
        en.abierto = true;
        const este2 = en;
        en.alCerrar = () => { if (este2.alSalir) este2.alSalir(); en = null; if (!cerrado) { estado("caido"); reloj = setTimeout(llamar, 2500); } };
        estado("conectado");
        opc.alEntrar(en);
      };
      const o = await pc.createOffer();
      await pc.setLocalDescription(o);
      estado("conectando");
      s.oferta(dst, con, await cifrar(key, yo, dst, { sdp: pc.localDescription.sdp }));
      // Si no sale, otra vez dentro de un rato
      reloj = setTimeout(() => { if (mio === intento && !en) llamar(); }, 20000);
    }
    async function nota(m) {
      if (cerrado || m.src !== dst) return;
      if (m.type === "EXPIRE") {
        if (en) return;
        estado("sinMaster");
        clearTimeout(reloj);
        reloj = setTimeout(llamar, 6000);
        return;
      }
      if (!pc || (m.payload && m.payload.connectionId) !== con) return;
      key = key || (await llave(opc.clave));
      if (m.type === "ANSWER") {
        const r = await descifrar(key, dst, yo, cifradoDe(m));
        if (!r || typeof r.sdp !== "string" || pc.signalingState !== "have-local-offer") return;
        await pc.setRemoteDescription({ type: "answer", sdp: r.sdp });
        await cola.listo();
      } else if (m.type === "CANDIDATE") {
        cola.poner(await descifrar(key, dst, yo, cifradoDe(m)));
      }
    }
    return {
      cerrar() {
        cerrado = true;
        clearTimeout(reloj);
        if (en) en.cerrar();
        else if (pc) { try { pc.close(); } catch (e) { /* nada */ } }
        s.cerrar();
      },
      reintentar() { if (!en) { intento++; llamar(); } },
    };
  }

  TB.red = { disponible, nuevaSala, nuevaClave, salaValida, claveValida, huella, hex, anfitrion, invitado, idMaster, FIJO };
})();
