// Live link between the two devices. Every message is encrypted with the room code and sent through
// three free public MQTT relays at once, so one relay going down doesn't stop the game.
(function (root) {
// The last one is on the standard port, for networks that block the others. public/public is its open login.
const RELAYS = [['wss://broker.emqx.io:8084/mqtt'], ['wss://broker.hivemq.com:8884/mqtt'], ['wss://public.cloud.shiftr.io:443/mqtt', 'public', 'public']];
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, head, payload) {
  const size = head.length + (payload ? payload.length : 0), len = [];
  let n = size;
  do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; len.push(x); } while (n);
  const out = new Uint8Array(1 + len.length + size);
  out[0] = type;
  out.set(len, 1);
  out.set(head, 1 + len.length);
  if (payload) out.set(payload, 1 + len.length + head.length);
  return out;
}

class Relay {
  constructor([url, user, pass], topic, onData, onChange) {
    Object.assign(this, { url, user, pass, topic, onData, onChange, ready: false, fails: 0, last: 0, stopped: false });
    this.open();
  }
  open() {
    clearTimeout(this.timer);
    if (this.stopped) return;
    if (this.ws) { const old = this.ws; this.ws = null; try { old.close(); } catch {} }
    this.ready = false;
    this.last = Date.now();
    let ws;
    try { ws = new WebSocket(this.url, 'mqtt'); } catch { return this.retry(); }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    let buf = new Uint8Array(0);
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, this.user ? 0xc2 : 2, 0, 60, ...str('tc' + Math.random().toString(36).slice(2, 14)), ...(this.user ? [...str(this.user), ...str(this.pass)] : [])]));
    ws.onmessage = e => {
      if (this.ws !== ws) return;
      this.last = Date.now();
      const d = new Uint8Array(e.data), joined = new Uint8Array(buf.length + d.length);
      joined.set(buf); joined.set(d, buf.length); buf = joined;
      for (;;) {
        let len = 0, mul = 1, i = 1, b = 128;
        while (b & 128) { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; }
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, qos = (buf[0] >> 1) & 3, body = buf.slice(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) { if (body[1] === 0) ws.send(packet(0x82, [0, 1, ...str(this.topic), 0])); else ws.close(); }
        else if (type === 9) { this.ready = true; this.fails = 0; this.onChange(); }
        else if (type === 3) this.onData(body.slice(2 + (body[0] << 8 | body[1]) + (qos ? 2 : 0)));
      }
    };
    ws.onclose = ws.onerror = () => { if (this.ws === ws) { this.ws = null; this.ready = false; this.onChange(); this.retry(); } };
  }
  retry() { clearTimeout(this.timer); this.timer = setTimeout(() => this.open(), Math.min(6000, 500 * 2 ** this.fails++) + Math.random() * 400); }
  publish(bytes) { if (this.ready && this.ws && this.ws.readyState === 1) this.ws.send(packet(0x30, str(this.topic), bytes)); }
  // Our own messages echo back every couple of seconds, so silence means the link is dead.
  check(limit) { if (!this.stopped && this.ws && Date.now() - this.last > limit) this.open(); }
  stop() { this.stopped = true; clearTimeout(this.timer); try { this.ws && this.ws.close(); } catch {} }
}

async function connect(room, onMessage, onChange) {
  const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  const key = await crypto.subtle.importKey('raw', await hash('twos-company key ' + room), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = 'twosco/' + [...(await hash('twos-company topic ' + room))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
  const receive = async b => {
    let m;
    try { m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))); } catch { return; }
    onMessage(m);
  };
  const relays = RELAYS.map(u => new Relay(u, topic, receive, () => onChange()));
  return {
    async send(o) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o))));
      const out = new Uint8Array(12 + c.length);
      out.set(iv); out.set(c, 12);
      relays.forEach(r => r.publish(out));
    },
    ready: () => relays.some(r => r.ready),
    check: limit => relays.forEach(r => r.check(limit)),
    wake: () => relays.forEach(r => { if (!r.ready) { r.fails = 0; r.open(); } else r.check(4000); }),
    stop: () => relays.forEach(r => r.stop()),
  };
}
root.connectRoom = connect;
})(window);
