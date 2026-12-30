(() => {
const C = CONTENT, R = RULES;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  pre: 'twosco' + (new URLSearchParams(location.search).get('p') || '') + ':',
  get(k) { try { return JSON.parse(localStorage.getItem(this.pre + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(this.pre + k, JSON.stringify(v)); } catch {} },
};
const uid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

/* ---------- who and where ---------- */
const FACE = ['🦊', '🐙'];
let myId = store.get('id');
if (!myId) store.set('id', (myId = uid(12)));
const inst = uid(8), up = Date.now();
const cleanRoom = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
let room = cleanRoom(location.hash.slice(1)) || cleanRoom(new URLSearchParams(location.search).get('r'));
let name = store.get('name') || '';
let mute = !!store.get('mute');

/* ---------- live state ---------- */
let S = null, net = null, firstOk = 0, parked = false, L = {}, outbox = [], seq = 0;
let offset = 0, samples = [], clockOf = null;
const seen = {};
const mySeat = () => (S ? S.seats.findIndex(x => x && x.id === myId) : -1);
const isHost = () => !!S && S.seats[0].id === myId;
const now = () => Date.now() + (isHost() ? 0 : offset);
const isOn = id => Date.now() - (seen[id] || 0) < 9000;
const save = () => store.set('room:' + room, S);

function send(o) { if (net && !parked) net.send(Object.assign(o, { id: myId, inst, up, now: Date.now() })); }
let pubTimer = 0, lastPub = 0;
function publish() {
  clearTimeout(pubTimer);
  const go = () => { lastPub = Date.now(); send({ t: 's', s: S }); };
  const gap = 60 - (Date.now() - lastPub);
  if (gap <= 0) go(); else pubTimer = setTimeout(go, gap);
}
function bump() { S.v++; save(); publish(); }
const better = (a, b) => (a.rid === b.rid ? a.v > b.v : a.born < b.born || (a.born === b.born && a.rid < b.rid));

function adopt(T) {
  const old = S && S.rid === T.rid ? S : null, before = snap(), led = isHost();
  S = T;
  if (!led && isHost() && S.g && S.g.dl) { S.g.dl = Date.now() + 30000; bump(); }
  const ack = S.ack[myId] || 0;
  seq = Math.max(seq, ack);
  if (old || !outbox.length) outbox = outbox.filter(o => o.n > ack); else outbox = [];
  if (mySeat() >= 0) save();
  effects(before);
  render();
}

function onMessage(m) {
  if (!m || !m.id || parked) return;
  if (m.id === myId) {
    if (m.inst !== inst && m.up > up) { parked = true; net.stop(); render(); }
    return;
  }
  const wasOn = isOn(m.id);
  seen[m.id] = Date.now();
  // Timers run on the first player's clock; the other device learns the difference from its messages.
  const lead = m.t === 's' && m.s && m.s.seats ? m.s.seats[0].id : S && S.seats[0].id;
  if (lead === m.id && m.now) {
    if (clockOf !== lead) { clockOf = lead; samples = []; }
    samples.push(m.now - Date.now());
    if (samples.length > 12) samples.shift();
    offset = Math.max(...samples);
  }
  const hostGone = S && !isHost() && !isOn(S.seats[0].id);
  if (m.t === 's' && m.s && m.s.seats) {
    if (!S || better(m.s, S)) adopt(m.s);
    else if ((isHost() || hostGone) && m.s.rid !== S.rid) publish();
  } else if (m.t === 'hi') {
    if (S && (isHost() || hostGone)) publish();
  } else if (m.t === 'j' && isHost()) {
    if (!S.seats.some(x => x && x.id === m.id) && !S.seats[1]) {
      S.seats[1] = { id: m.id, name: R.clean(m.name, 14) || 'Player 2' };
      bump(); sound('turn'); render();
    } else publish();
  } else if (m.t === 'take' && S && (isHost() || hostGone) && S.seats[m.seat]) {
    if (S.seats[m.seat].id !== m.id && !S.seats.some(x => x && x.id === m.id)) S.seats[m.seat].id = m.id;
    bump(); render();
  } else if (m.t === 'hb') {
    if (S && (isHost() ? m.v !== S.v || m.rid !== S.rid : hostGone && m.rid !== S.rid)) publish();
  } else if (m.t === 'a' && isHost()) {
    const seat = S.seats.findIndex(x => x && x.id === m.id);
    if (seat < 0) return;
    let changed = false;
    const before = snap();
    for (const { n, a } of m.list || []) if (n > (S.ack[m.id] || 0)) { S.ack[m.id] = n; R.reduce(S, seat, a); changed = true; }
    if (changed) { bump(); effects(before); render(); } else publish();
  } else if (m.t === 'd' && S && m.c === R.ctx(S)) { L.live = m.x; moveNeedle(m.x); }
  if (!wasOn) render();
}

function act(a) {
  const me = mySeat();
  if (me < 0) return;
  a.c = R.ctx(S);
  if (isHost()) { const before = snap(); if (R.reduce(S, me, a)) { bump(); effects(before); } render(); }
  else { outbox.push({ n: ++seq, a }); send({ t: 'a', list: outbox }); }
}

async function enter() {
  if (net || !room || !name) return render();
  const saved = store.get('room:' + room);
  if (saved && saved.seats && saved.seats.some(x => x && x.id === myId)) { S = saved; seq = S.ack[myId] || 0; }
  render();
  net = await connectRoom(room, onMessage, () => { if (net && net.ready() && !firstOk) { firstOk = Date.now(); send({ t: 'hi' }); } render(); });
  if (net.ready() && !firstOk) firstOk = Date.now();
}

setInterval(() => {
  if (!net || parked) return;
  net.check(9000);
  if (!S) {
    send({ t: 'hi' });
    if (firstOk && Date.now() - firstOk > 3000) { S = R.fresh(uid(8), myId, name); bump(); render(); }
  } else if (mySeat() < 0) send(S.seats[1] ? { t: 'hi' } : { t: 'j', name });
  else if (outbox.length) send({ t: 'a', list: outbox });
}, 1000);
setInterval(() => { if (S && mySeat() >= 0) send({ t: 'hb', v: S.v, rid: S.rid }); }, 2500);
const wake = () => { if (document.visibilityState === 'visible' && net && !parked) { net.wake(); send({ t: 'hi' }); lockScreen(); } };
document.addEventListener('visibilitychange', wake);
addEventListener('pageshow', wake);
addEventListener('online', wake);

let shownOn = null, lastTick = 0;
setInterval(() => {
  if (!S || parked) return;
  if (isHost()) { const before = snap(); if (R.tick(S)) { bump(); effects(before); render(); } }
  for (const el of $$('[data-dl]')) {
    const left = Math.max(0, +el.dataset.dl - now());
    el.firstElementChild.style.width = Math.min(100, left / +el.dataset.len * 100).toFixed(1) + '%';
    const s = Math.ceil(left / 1000);
    if (el.lastElementChild.textContent !== String(s)) el.lastElementChild.textContent = s;
    el.classList.toggle('hot', s <= 10);
    if (s <= 5 && s > 0 && s !== lastTick && !el.dataset.quiet) sound('tick');
    lastTick = s;
    if (!left && S.g && S.g.k === 'cat' && S.g.ph === 'write' && !S.g.ans[mySeat()] && !L.sent && (isHost() || samples.length)) sendCats();
  }
  const other = S.seats[1 - mySeat()], on = other ? isOn(other.id) : null;
  if (on !== shownOn) { shownOn = on; render(); }
}, 200);

/* ---------- sound, confetti, keeping the screen on ---------- */
let ac = null, wl = null;
const TUNES = { tap: [[520, .04]], good: [[523, .08], [659, .08], [784, .16]], bad: [[233, .13], [175, .2]], tick: [[880, .04]], turn: [[494, .08], [740, .13]], win: [[523, .1], [659, .1], [784, .1], [1047, .32]] };
function sound(k) {
  if (mute || !ac) return;
  try {
    let t = ac.currentTime;
    for (const [f, d] of TUNES[k]) {
      const o = ac.createOscillator(), v = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.16, t + .01); v.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(v); v.connect(ac.destination); o.start(t); o.stop(t + d + .02); t += d;
    }
  } catch {}
}
function unlock() {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {}
  lockScreen();
}
async function lockScreen() { try { if (navigator.wakeLock && (!wl || wl.released)) wl = await navigator.wakeLock.request('screen'); } catch {} }
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffd23f', '#ff5c8a', '#3ddc97', '#5cc8ff', '#fff'][i % 5]};animation-delay:${Math.random() * .5}s;animation-duration:${1.8 + Math.random() * 1.4}s"></i>`).join('');
  document.body.append(box);
  setTimeout(() => box.remove(), 4000);
}
const snap = () => { const me = mySeat(), g = S && S.g; return me < 0 ? null : { c: R.ctx(S), pts: g ? g.pts[me] + g.team : 0, turn: g ? g.turn : null, rows: g && g.rows ? g.rows[1 - me].length : 0 }; };
function effects(b) {
  const a = snap(), me = mySeat();
  if (!a || !b || !S.g) return;
  const g = S.g;
  if (a.c !== b.c && g.ph === 'final') { const won = R.G[g.k].team ? g.team > 0 : g.pts[me] > g.pts[1 - me]; sound(won ? 'win' : 'turn'); if (won) confetti(); }
  else if (a.pts > b.pts && a.c.split('.')[0] === b.c.split('.')[0]) sound('good');
  else if (a.c !== b.c && ['show', 'end', 'hit'].includes(g.ph)) sound('bad');
  else if (g.k === 'who' && g.ph === 'play' && a.turn !== b.turn && g.turn === me) sound('turn');
  else if (a.c !== b.c) sound('tap');
}

/* ---------- pieces of screen ---------- */
const btn = (label, a, cls = '', extra = '') => `<button type="button" class="b ${cls}" data-a="${esc(JSON.stringify(a))}" ${extra}>${label}</button>`;
const nm = p => esc(S.seats[p] ? S.seats[p].name : 'your friend');
const wait = t => `<p class="wait" role="status"><span><i></i><i></i><i></i></span>${t}</p>`;
const timer = (dl, len, quiet) => { const l = Math.max(0, dl - now()); return `<div class="timer" data-dl="${dl}" data-len="${len}" ${quiet ? 'data-quiet="1"' : ''}><i style="width:${Math.min(100, l / len * 100).toFixed(1)}%"></i><b>${Math.ceil(l / 1000)}</b></div>`; };
const nextBtn = g => btn(g.r < g.rounds ? 'Next round' : 'See the result', { k: 'next' }, 'dark');

const META = {
  who: { e: '🎭', n: 'Who Am I?', c: '#c9184a', d: 'You are a secret celebrity. Only your friend knows who.', min: '15 min',
    how: ['Your screen shows who <b>your friend</b> is. They can see who <b>you</b> are. Keep your screens hidden.', 'Take turns asking yes or no questions out loud. A yes means you ask again. A no passes the turn.', 'First to say their own name wins 3 points.'] },
  taboo: { e: '🤐', n: "Don't Say It", c: '#b3261e', d: 'Describe the word without the four words everyone uses.', min: '10 min',
    how: ['One of you describes, the other guesses out loud. 60 seconds, as many cards as you can.', 'The describer must never say the word or any of the four banned words.', 'You play this one as a team. Two turns each.'] },
  bluff: { e: '🤥', n: 'Bluff', c: '#6d28d9', d: 'Invent a fake meaning for a weird word and fool your friend.', min: '10 min',
    how: ['You each get a strange but real word and its true meaning.', 'Write a fake meaning. Then find the real one among your friend’s fake and two others.', '2 points for spotting the truth, 3 for fooling your friend.'] },
  word: { e: '🟩', n: 'Word Duel', c: '#0a6b43', d: 'Same hidden word, two boards. First to crack it wins.', min: '8 min',
    how: ['You both hunt the same five-letter word. You have six tries.', 'Green means right letter, right spot. Yellow means it’s in the word somewhere else.', 'First to solve gets 3 points, then the other has 60 seconds to grab 1. Any five letters count as a guess.'] },
  cat: { e: '🔠', n: 'Category Clash', c: '#1550c0', d: 'One letter, five categories, 90 seconds.', min: '10 min',
    how: ['Fill all five categories with answers that start with the letter.', 'If you both write the same thing, nobody scores. So be original.', 'Finish all five first and your friend gets only 20 more seconds. Then argue about the answers.'] },
  know: { e: '👀', n: 'Know Me?', c: '#b93a08', d: 'Pick your answer, then predict what your friend picked.', min: '6 min',
    how: ['Every question has two sides. First pick your honest answer.', 'Then predict what your friend picked for themselves.', '1 point for every correct prediction. Eight questions.'] },
  meld: { e: '🧠', n: 'Mind Meld', c: '#0b6478', d: 'Start with any two words. Try to land on the same one.', min: '8 min',
    how: ['You both type any word in secret, then see each other’s.', 'Now both type a word that connects those two. Repeat until you type the same word at the same time.', 'You play as a team. Fewer tries, more points. No talking about it!'] },
  wave: { e: '🎯', n: 'Wavelength', c: '#4338ca', d: 'Give one clue. Your friend finds the spot on the scale.', min: '10 min',
    how: ['One of you sees a target somewhere between two opposites, like cheap and expensive.', 'Say one clue out loud that sits exactly there. The other one moves the marker.', 'You play as a team. Up to 4 points per round, and you swap every time.'] },
  emoji: { e: '⚡', n: 'Emoji Race', c: '#ffc21a', ink: '#17142b', d: 'Name the movie or show from its emojis. Fast.', min: '4 min',
    how: ['Same emojis on both screens, four titles to choose from.', '2 points for the fastest right answer, 1 if you’re right but slower.', 'You only get one tap, so don’t panic. Ten rounds.'] },
};

const V = {
  who(g, me, you) {
    const his = C.celebs[g.who[you]], mine = C.celebs[g.who[me]];
    if (g.ph === 'end') return `<h2>${g.win === null ? 'Nobody got it' : g.win === me ? 'You got it! 🎉' : nm(you) + ' got it!'}</h2>
      ${g.win === null ? '' : `<p class="sub">+${g.hint[g.win] ? 2 : 3} points</p>`}
      <div class="card mid"><small>You were</small><strong class="big">${esc(mine[0])}</strong><p>${esc(mine[1])}</p></div>
      <div class="card mid"><small>${nm(you)} was</small><strong class="big">${esc(his[0])}</strong><p>${esc(his[1])}</p></div>${nextBtn(g)}`;
    const initials = mine[0].split(/[\s-]+/).map(w => w[0].toUpperCase()).join(' ');
    return `<div class="card mid"><small>${nm(you)} is secretly</small><strong class="big">${esc(his[0])}</strong><p>${esc(his[1])}</p></div>
      ${g.turn === me
        ? `<h2>Your turn to ask 🎤</h2><p class="sub">Ask ${nm(you)} a yes or no question out loud, like “Am I an athlete?” Think you know who you are? Say it.</p>`
        : `<h2>${nm(you)} is asking</h2><p class="sub">Answer out loud, then tap what you said.</p>
           <div class="row">${btn('👍 Yes', { k: 'ans', v: 'yes', i: g.q })}${btn('👎 No', { k: 'ans', v: 'no', i: g.q })}</div>
           ${btn(`🎉 ${nm(you)} guessed it!`, { k: 'got' }, 'dark')}`}
      <p class="foot">Question ${g.q + 1}${g.hint[me] ? ` · Your initials: <b>${esc(initials)}</b>` : ''}</p>
      ${g.hint[me] ? '' : btn('Show my initials (a win is then worth 2)', { k: 'hint' }, 'ghost')}
      ${btn('Give up and reveal both', { k: 'sure', t: 'Reveal both names and end the round?', a: { k: 'reveal' } }, 'link')}`;
  },
  taboo(g, me, you) {
    const mine = g.desc === me;
    if (g.ph === 'ready') return mine
      ? `<h2>You describe</h2><p class="sub">Hide your screen from ${nm(you)}. The clock starts when you tap.</p>${btn('Start 60 seconds', { k: 'go' }, 'dark')}`
      : `<h2>You guess</h2><p class="sub">${nm(you)} is about to describe words to you. Shout your guesses.</p>${wait(`Waiting for ${nm(you)} to start`)}`;
    const got = g.log.filter(x => x[1]).length;
    if (g.ph === 'play') {
      const c = C.taboo[g.card], prev = g.log[g.log.length - 1];
      return timer(g.dl, 60000) + (mine
        ? `<div class="card mid"><strong class="big">${esc(c[0])}</strong><small class="ban">Don’t say</small><ul class="ban">${c[1].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
           <div class="row">${btn('Skip', { k: 'skip', i: g.log.length }, 'ghost')}${btn('Got it! ✅', { k: 'got', i: g.log.length }, 'dark')}</div><p class="foot">${got} so far</p>`
        : `<div class="hero"><b>${got}</b><span>guessed so far</span></div><h2>Shout your guesses!</h2>${prev ? `<p class="sub">Last word: ${esc(C.taboo[prev[0]][0])} ${prev[1] ? '✅' : '(skipped)'}</p>` : ''}`);
    }
    return `<h2>Time! ${got} ${got === 1 ? 'word' : 'words'}</h2><p class="sub">Did a banned word slip out? Tap that card to cancel it.</p>
      <div class="card list">${g.log.map((x, i) => { const c = C.taboo[x[0]]; return `<button type="button" class="line ${x[1] ? 'on' : ''}" data-a="${esc(JSON.stringify({ k: 'flip', i }))}"><b>${x[1] ? '✅' : '✖️'} ${esc(c[0])}</b><small>${esc(c[1].join(', '))}</small></button>`; }).join('') || '<p>No cards this time.</p>'}
      <p class="muted">Ran out of time on: ${esc(C.taboo[g.card][0])}</p></div>${btn(g.r < g.rounds ? 'Count it, swap roles' : 'Count it', { k: 'next' }, 'dark')}`;
  },
  bluff(g, me, you) {
    if (g.ph === 'write') {
      const [w, d] = C.bluff[g.w[me]];
      if (g.fake[me]) return `<h2>Nice lie.</h2><div class="card mid"><small>${esc(w)}</small><p class="q">${esc(g.fake[me])}</p></div>${wait(`${nm(you)} is still making something up`)}`;
      return `<div class="card mid"><small>Your word</small><strong class="big">${esc(w)}</strong><p>Real meaning: ${esc(d.toLowerCase().startsWith('a word') ? d : d)}</p></div>
        <form data-f="fake"><label for="fk">Write a fake meaning ${nm(you)} would believe</label>
        <textarea id="fk" name="t" rows="3" maxlength="140" autocomplete="off" placeholder="Someone who…" required></textarea><button class="b dark">Lock in my lie</button></form>`;
    }
    const word = C.bluff[g.w[you]][0];
    const text = (q, o) => (o === 'T' ? C.bluff[g.w[1 - q]][1] : o === 'F' ? g.fake[1 - q] : C.bluff[o][1]);
    if (g.ph === 'guess') return `<h2>What does “${esc(word)}” mean?</h2><p class="sub">One is true, one is ${nm(you)}’s lie.</p>
      <div class="stack">${g.opts[me].map((o, i) => btn(esc(text(me, o)), { k: 'pick', i }, 'opt ' + (g.pick[me] === i ? 'sel' : ''), g.pick[me] !== null ? 'disabled' : '')).join('')}</div>
      ${g.pick[me] !== null ? wait(`Waiting for ${nm(you)} to choose`) : ''}`;
    const res = q => { const o = g.opts[q][g.pick[q]]; return o === 'T' ? 'T' : o === 'F' ? 'F' : 'D'; };
    const mineR = res(me), hisR = res(you);
    return `<h2>${mineR === 'T' ? 'You found the truth! +2' : mineR === 'F' ? `${nm(you)} fooled you! 🤥` : 'Wrong, but nobody fooled you'}</h2>
      <div class="card"><small>${esc(word)}</small>${g.opts[me].map((o, i) => `<p class="res ${o === 'T' ? 'yes' : ''}">${o === 'T' ? '✅' : o === 'F' ? '🤥' : '▫️'} ${esc(text(me, o))}${g.pick[me] === i ? ' <em>your pick</em>' : ''}</p>`).join('')}</div>
      <div class="card"><small>${esc(C.bluff[g.w[me]][0])}</small><p>${nm(you)} picked “${esc(text(you, g.opts[you][g.pick[you]]))}”</p><p><b>${hisR === 'F' ? 'You fooled them! +3 for you 🤥' : hisR === 'T' ? 'That was the truth. +2 for them.' : 'Wrong, but not your lie either.'}</b></p></div>${nextBtn(g)}`;
  },
  word(g, me, you) {
    const answer = C.words[g.w], rows = g.rows[me], end = g.ph === 'end', live = !end && !g.res[me];
    if (L.row !== rows.length) { L.row = rows.length; L.typed = ''; }
    const typed = live ? L.typed || '' : '';
    const cells = Array.from({ length: 6 }, (_, r) => {
      const row = rows[r], cur = !row && r === rows.length && live;
      return Array.from({ length: 5 }, (_, i) => `<i class="${row ? 'c' + row[1][i] : cur && typed[i] ? 'cur' : ''}">${row ? row[0][i] : cur ? typed[i] || '' : ''}</i>`).join('');
    }).join('');
    const mini = Array.from({ length: 6 }, (_, r) => Array.from({ length: 5 }, (_, i) => { const row = g.rows[you][r]; return `<i class="${row ? 'c' + row[1][i] : ''}">${end && row ? row[0][i] : ''}</i>`; }).join('')).join('');
    const best = {};
    rows.forEach(([w, c]) => [...w].forEach((ch, i) => { best[ch] = Math.max(best[ch] ?? -1, +c[i]); }));
    const key = (label, k, cls = '') => `<button type="button" class="${cls}" data-a="${esc(JSON.stringify({ k: 'key', v: k }))}" aria-label="${k}">${label}</button>`;
    const status = end ? '' : g.res[me] === 1 ? 'Solved! 🎉' : g.res[me] === -1 ? 'Out of tries' : g.won === you ? `${nm(you)} solved it. Hurry!` : 'Find the word';
    return `${end ? `<h2>The word was ${answer.toUpperCase()}</h2><p class="sub">${g.won === null ? 'Nobody cracked it.' : g.won === me ? 'You got there first. +3' : `${nm(you)} got there first.${g.res[me] === 1 ? ' +1 for you.' : ''}`}</p>` : timer(g.dl, g.len || 300000)}
      <div class="duel"><div class="grid" aria-label="Your board">${cells}</div><div class="side"><small>${nm(you)}</small><div class="tiny ${end ? 'open' : ''}">${mini}</div>${status ? `<p role="status">${status}</p>` : ''}</div></div>
      ${end ? nextBtn(g) : live ? `<div class="kb">${['qwertyuiop', 'asdfghjkl'].map(r => `<div>${[...r].map(k => key(k, k, best[k] != null ? 'k' + best[k] : '')).join('')}</div>`).join('')}<div>${key('Enter', 'enter', 'wide')}${[...'zxcvbnm'].map(k => key(k, k, best[k] != null ? 'k' + best[k] : '')).join('')}${key('⌫', 'back', 'wide')}</div></div>` : wait(`Waiting for ${nm(you)}`)}`;
  },
  cat(g, me, you) {
    if (g.ph === 'write') {
      if (g.ans[me]) return `${timer(g.dl, g.len)}<h2>Pens down.</h2>${wait(`${nm(you)} is still writing`)}`;
      return `${timer(g.dl, g.len)}<div class="letter"><b>${g.L}</b><span>${g.ans[you] ? `${nm(you)} is done!` : 'Everything starts with this'}</span></div>
        <form data-f="cat" class="card">${g.cats.map((c, i) => `<label for="c${i}">${esc(C.cats[c])}</label><input id="c${i}" name="c${i}" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next" placeholder="${g.L}…">`).join('')}</form>${btn('Done', { k: 'cats' }, 'dark')}`;
    }
    const why = { blank: 'empty', letter: 'wrong letter', same: 'same answer', veto: 'rejected' };
    const cell = (w, i) => {
      const r = R.catPts(g, w, i), t = g.ans[w][i], can = w === you && (r === 1 || r === 'veto');
      const inner = `<small>${nm(w)}</small><b>${esc(t || '—')}</b><em>${r === 1 ? '+1' : why[r]}</em>`;
      return can ? `<button type="button" class="an ${r === 1 ? 'ok' : 'no'}" data-a="${esc(JSON.stringify({ k: 'veto', w, i }))}">${inner}</button>` : `<div class="an ${r === 1 ? 'ok' : 'no'}">${inner}</div>`;
    };
    const tot = w => g.cats.filter((_, i) => R.catPts(g, w, i) === 1).length;
    return `<h2>Letter ${g.L}: ${tot(me)} to ${tot(you)}</h2><p class="sub">Not buying one of ${nm(you)}’s answers? Tap it to reject it.</p>
      <div class="card">${g.cats.map((c, i) => `<div class="judge"><p>${esc(C.cats[c])}</p><div class="row">${cell(me, i)}${cell(you, i)}</div></div>`).join('')}</div>${btn('We agree, count the points', { k: 'next' }, 'dark')}`;
  },
  know(g, me, you) {
    const q = C.know[g.q];
    if (g.ph === 'ask') {
      if (g.a[me]) return `<h2>Locked in.</h2>${wait(`${nm(you)} is still thinking`)}`;
      const first = L.me == null;
      return `<p class="step">${first ? 'Step 1 of 2' : 'Step 2 of 2'}</p><h2>${first ? 'What would you pick?' : `What did ${nm(you)} pick?`}</h2>
        <div class="stack">${q.map((t, i) => btn(esc(t), first ? { k: 'me', v: i } : { k: 'ans', me: L.me, you: i }, 'opt tall')).join('<span class="or">or</span>')}</div>
        ${first ? `<p class="foot">Be honest. ${nm(you)} is trying to predict you.</p>` : btn('Back', { k: 'me', v: null }, 'link')}`;
    }
    const line = (p, o) => { const ok = g.a[p][1] === g.a[o][0]; return `<div class="card"><small>${p === me ? `You about ${nm(o)}` : `${nm(p)} about you`}</small><p class="res ${ok ? 'yes' : ''}">${ok ? '✅' : '❌'} ${p === me ? 'You' : nm(p)} predicted <b>${esc(q[g.a[p][1]])}</b></p><p>${o === me ? 'You' : nm(o)} picked <b>${esc(q[g.a[o][0]])}</b></p></div>`; };
    const mineOk = g.a[me][1] === g.a[you][0];
    return `<h2>${mineOk ? `You know ${nm(you)}! +1` : `You don’t know ${nm(you)} at all`}</h2>${line(me, you)}${line(you, me)}${nextBtn(g)}`;
  },
  meld(g, me, you) {
    const n = g.hist.length, last = g.hist[n - 1];
    const chain = n ? `<div class="chain">${g.hist.map(([a, b], i) => `<p class="${i === n - 1 ? 'last' : ''}"><span>${esc(me ? b : a)}</span><i>${i + 1}</i><span>${esc(me ? a : b)}</span></p>`).join('')}</div>` : '';
    if (g.ph === 'hit') return `<h2>${g.hit ? `Same brain in ${n} ${n === 1 ? 'try' : 'tries'}! +${g.hit}` : 'Twelve tries. Your brains need a break.'}</h2>${chain}${nextBtn(g)}`;
    if (g.say[me]) return `<h2>You said “${esc(g.say[me])}”</h2>${wait(`Waiting for ${nm(you)}’s word`)}${chain}`;
    return `<h2>${n ? `What connects <mark>${esc(last[0])}</mark> and <mark>${esc(last[1])}</mark>?` : 'Type any word at all'}</h2>
      <form data-f="say"><input name="t" id="say" aria-label="Your word" maxlength="30" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" placeholder="Your word" required><button class="b dark">Lock it in</button></form>
      <p class="foot">${g.say[you] ? `${nm(you)} is ready.` : 'Type it in secret. No hints!'}</p>
      ${chain}${n ? btn('Those mean the same thing, count it', { k: 'sure', t: 'Both agree the last two words were the same thing?', a: { k: 'count', i: n } }, 'link') : ''}`;
  },
  wave(g, me, you) {
    const [a, b] = C.wave[g.card], giver = g.giver === me, show = g.ph === 'show';
    const x = show ? g.x : giver ? L.live ?? 50 : L.x ?? 50;
    const bar = `<div class="ends"><span>${esc(a)}</span><span>${esc(b)}</span></div><div class="bar ${!giver && !show ? 'can' : ''}" ${!giver && !show ? 'data-dial="1"' : ''}><div class="zone">${giver || show ? `<u style="left:${g.t}%"></u><u class="z3" style="left:${g.t}%"></u><u class="z4" style="left:${g.t}%"></u>` : ''}</div><div class="needle" id="needle" style="left:${x}%"></div></div>`;
    if (show) return `<h2>${['Way off. 0', '', 'Close. +2', 'So close! +3', 'Bullseye! +4'][g.got]}</h2><div class="card">${bar}</div>${nextBtn(g)}`;
    return giver
      ? `<h2>You give the clue</h2><p class="sub">Say one thing out loud that belongs right on the bright spot. A person, a food, a movie, anything. Then stay quiet.</p><div class="card">${bar}</div>${wait(`${nm(you)} is choosing. You can watch the marker move.`)}`
      : `<h2>Listen to ${nm(you)}’s clue</h2><p class="sub">Drag the marker to where that clue belongs.</p><div class="card">${bar}</div>${btn('Lock it in', { k: 'dial' }, 'dark')}`;
  },
  emoji(g, me, you) {
    const [e] = C.emoji[g.q], show = g.ph === 'show', mine = g.a[me];
    return `${show ? '' : timer(g.dl, 15000)}<div class="emo">${e}</div>
      <div class="stack">${g.opts.map((o, i) => btn(esc(C.emoji[o][1]) + (show ? [me, you].map(p => (g.a[p] && g.a[p][0] === i ? ` <em>${p === me ? 'you' : nm(you)}</em>` : '')).join('') : ''), { k: 'race', i }, 'opt ' + (show ? (o === g.q ? 'right' : 'dim') : mine && mine[0] === i ? 'sel' : ''), show || mine ? 'disabled' : '')).join('')}</div>
      ${show ? `<p class="sub"><b>${g.got[me] === 2 ? 'You got it first! +2' : g.got[me] === 1 ? `Right, but ${nm(you)} was faster. +1` : g.got[you] ? `${nm(you)} takes it.` : 'Nobody got it.'}</b></p>${btn('Next', { k: 'next' }, 'dark')}` : mine ? wait(`Waiting for ${nm(you)}`) : ''}`;
  },
};

/* ---------- screens ---------- */
const link = () => location.origin + location.pathname + '?r=' + room;
const logo = '<h1>Two’s<br>Company</h1>';
function topbar(me) {
  const pl = p => `<div class="pl ${p === me ? 'me' : ''} ${S.seats[p] && p !== me && !isOn(S.seats[p].id) ? 'off' : ''}"><span>${FACE[p]}</span><span class="n">${S.seats[p] ? nm(p) : '…'}</span><b>${S.score[p]}</b></div>`;
  return `<header>${pl(me)}<div class="tm" title="Team points">⭐ ${S.team}</div>${pl(1 - me)}</header>`;
}
function lobby(me) {
  const you = S.seats[1 - me];
  const tiles = Object.entries(META).map(([k, m]) => `<button type="button" class="tile" style="--bg:${m.c};--ink:${m.ink || '#fff'}" data-a="${esc(JSON.stringify({ k: 'start', g: k }))}" ${you ? '' : 'disabled'}><span class="e">${m.e}</span><b>${esc(m.n)}</b><span class="d">${esc(m.d)}</span><small>${R.G[k].team ? 'Team' : 'Versus'} · ${m.min}${S.plays[k] ? ' · played' : ''}</small></button>`).join('');
  const w = S.wins, any = w[0] + w[1] + S.team + S.score[0] + S.score[1];
  return `<main data-key="lobby${you ? 1 : 0}">${you
    ? `<h2>Pick a game</h2><p class="sub">${any ? `Games won: ${nm(me)} ${w[me]}, ${nm(1 - me)} ${w[1 - me]}. Together you have ${S.team} team points.` : 'Either of you can choose. It opens on both screens.'}</p>${btn('🎲 Surprise us', { k: 'surprise' }, 'sun')}`
    : `<h2>You’re in, ${nm(me)}.</h2><p class="sub">Now open this same link on the other device:</p><div class="card mid"><strong class="url">${esc(link().replace(/^https?:\/\//, ''))}</strong>${btn('Share the link', { k: 'share' }, 'dark')}</div>${wait('Waiting for your friend')}`}
    <div class="tiles">${tiles}</div>
    <div class="row small">${btn(mute ? '🔇 Sound off' : '🔊 Sound on', { k: 'mute' }, 'link')}${any ? btn('Reset scores', { k: 'sure', t: 'Reset all scores to zero?', a: { k: 'reset' } }, 'link') : ''}</div></main>`;
}
function game(me) {
  const g = S.g, m = META[g.k], you = 1 - me;
  const on = isOn(S.seats[you].id);
  let body;
  if (g.ph === 'intro') body = `<div class="hero"><b>${m.e}</b></div><h1 class="t">${esc(m.n)}</h1><ol class="card how">${m.how.map(x => `<li>${x}</li>`).join('')}</ol>${btn('Let’s go', { k: 'go' }, 'dark')}`;
  else if (g.ph === 'final') {
    const T = R.G[g.k].team;
    body = `<div class="hero"><b>${T ? '⭐' : g.pts[0] === g.pts[1] ? '🤝' : '🏆'}</b></div><h1 class="t">${T ? `${g.team} points together` : g.pts[0] === g.pts[1] ? 'It’s a draw' : g.pts[me] > g.pts[you] ? 'You win!' : `${nm(you)} wins!`}</h1>
      <p class="sub">${T ? (g.rec ? 'That’s a new record for you two!' : `Your record: ${g.best}`) : `${nm(me)} ${g.pts[me]}, ${nm(you)} ${g.pts[you]}`}</p>${btn('All games', { k: 'quit', n: g.n }, 'dark')}${btn('Play it again', { k: 'again' })}`;
  } else body = V[g.k](g, me, you);
  const key = R.ctx(S) + (g.hist ? '.' + g.hist.length + (g.say[me] ? 'w' : '') : '') + (g.k === 'know' ? '.' + (L.me == null ? 0 : 1) : '') + (g.k === 'who' ? '.' + g.turn : '');
  return `<nav><span>${m.e} ${esc(m.n)}</span><span>${g.ph === 'intro' || g.ph === 'final' ? '' : `Round ${g.r}/${g.rounds}`}</span>${btn('Menu', { k: 'sure', t: 'Leave this game and go back to the menu?', a: { k: 'quit', n: g.n } }, 'mini')}</nav>
    ${on ? '' : `<p class="note" role="status">${nm(you)}’s screen went to sleep. The game waits for them.</p>`}<main data-key="${key}" class="g-${g.k}">${body}</main>`;
}
function view() {
  if (parked) return `<main data-key="parked">${logo}<h2>Playing in another tab</h2><p class="sub">This room is open in a newer tab on this device. Use that one, or continue here.</p>${btn('Continue here', { k: 'reload' }, 'dark')}</main>`;
  if (!room) return `<main data-key="home">${logo}<p class="sub lead">Nine party games for exactly two people in one room, each on their own screen.</p>${btn('Start a room', { k: 'new' }, 'dark')}
    <form data-f="join" class="card"><label for="rc">Got a room code?</label><input id="rc" name="r" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="Room code" required><button class="b">Join</button></form></main>`;
  if (!name) return `<main data-key="name">${logo}<p class="sub lead">Nine party games for exactly two people in one room.</p><form data-f="name" class="card"><label for="nm">What’s your name?</label><input id="nm" name="n" maxlength="14" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Your name" required><button class="b dark">Play</button></form></main>`;
  const me = mySeat();
  if (!S || (me < 0 && !S.seats[1])) return `<main data-key="wait">${logo}${wait('Connecting')}${firstOk || Date.now() - up < 9000 ? '' : '<p class="sub">This is taking a while. Check that this device is online.</p>'}</main>`;
  if (me < 0) return `<main data-key="full">${logo}<h2>Which one are you?</h2><p class="sub">Two people are already in this room. If you’re one of them on a new device, tap your name.</p>${[0, 1].map(i => btn(`${FACE[i]} I’m ${nm(i)}`, { k: 'take', i })).join('')}${btn('Start a different room', { k: 'new' }, 'link')}</main>`;
  return topbar(me) + (S.g && S.seats[1] ? game(me) : lobby(me));
}

// Patch the page in place, so typing, focus and running animations survive every update.
function morph(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name: n, value } of [...b.attributes]) if (a.getAttribute(n) !== value) a.setAttribute(n, value);
  for (const { name: n } of [...a.attributes]) if (!b.hasAttribute(n)) a.removeAttribute(n);
  if (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') return;
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => {
    const o = x[i];
    if (!o) a.append(n);
    else if (o.nodeName !== n.nodeName || (n.nodeType === 1 && ((o.dataset.key || '') !== (n.dataset.key || '') || o.id !== n.id))) o.replaceWith(n);
    else morph(o, n);
  });
  x.slice(y.length).forEach(n => n.remove());
}
let shownKey = '';
function render() {
  const c = S ? R.ctx(S) + (S.g && S.g.hist ? '.' + S.g.hist.length : '') : '';
  if (L.c !== c) L = { c, t0: performance.now() };
  const m = S && S.g && S.seats[1] && mySeat() >= 0 && !parked ? META[S.g.k] : null;
  document.body.style.setProperty('--bg', m ? m.c : '#1a1938');
  document.body.style.setProperty('--ink', (m && m.ink) || '#fff');
  document.body.style.setProperty('--pill', m && m.ink ? '#17142b' : 'rgba(0,0,0,.28)');
  $('meta[name=theme-color]').content = m ? m.c : '#1a1938';
  const t = document.createElement('div');
  t.id = 'app';
  t.innerHTML = view();
  morph($('#app'), t);
  const k = ($('main') || { dataset: {} }).dataset.key;
  if (k !== shownKey) { shownKey = k; scrollTo(0, 0); }
}

/* ---------- taps and typing ---------- */
function sendCats() { L.sent = true; act({ k: 'sub', v: [0, 1, 2, 3, 4].map(i => ($('#c' + i) || {}).value || '') }); }
function typeKey(k) {
  const g = S && S.g, me = mySeat();
  if (!g || g.k !== 'word' || g.ph !== 'play' || me < 0 || g.res[me]) return;
  let t = L.typed || '';
  if (L.sentRow === g.rows[me].length) return;
  if (k === 'enter') { if (t.length === 5) { L.sentRow = g.rows[me].length; act({ k: 'guess', t, i: g.rows[me].length }); return; } }
  else if (k === 'back') t = t.slice(0, -1);
  else if (/^[a-z]$/.test(k) && t.length < 5) t += k;
  L.typed = t;
  render();
}
function openRoom(r) { if (net) { location.href = location.pathname + location.search + '#' + r; location.reload(); return; } room = r; history.replaceState(null, '', location.pathname + location.search + '#' + r); enter(); }
const LOCAL = {
  new: () => openRoom(uid(6)),
  reload: () => location.reload(),
  take: a => { name = S.seats[a.i].name; store.set('name', name); send({ t: 'take', seat: a.i }); },
  mute: () => { mute = !mute; store.set('mute', mute); render(); },
  sure: a => { if (confirm(a.t)) act(a.a); },
  me: a => { L.me = a.v; render(); },
  key: a => typeKey(a.v),
  cats: () => { if (!L.sent) sendCats(); },
  dial: () => act({ k: 'lock', x: L.x ?? 50 }),
  race: a => act({ k: 'pick', i: a.i, ms: Math.round(performance.now() - L.t0) }),
  surprise: () => { const ks = Object.keys(META), min = Math.min(...ks.map(k => S.plays[k] || 0)), pool = ks.filter(k => (S.plays[k] || 0) === min); act({ k: 'start', g: pool[Math.floor(Math.random() * pool.length)] }); },
  share: async (a, b) => {
    try {
      if (navigator.share) await navigator.share({ title: 'Two’s Company', url: link() });
      else { await navigator.clipboard.writeText(link()); b.textContent = 'Copied!'; }
    } catch {}
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  unlock();
  const a = JSON.parse(b.dataset.a);
  if (LOCAL[a.k]) return LOCAL[a.k](a, b);
  b.classList.add('busy');
  act(a);
});
const FORMS = {
  name: d => { name = R.clean(d.n, 14); if (!name) return; store.set('name', name); enter(); },
  join: d => { const r = cleanRoom(String(d.r).split(/#|[?&]r=/).pop()); if (r) openRoom(r); },
  fake: d => act({ k: 'fake', t: d.t }),
  say: d => act({ k: 'say', t: d.t, i: S.g.hist.length }),
  cat: (d, f) => { const el = [...f.elements].filter(x => x.tagName === 'INPUT'), i = el.indexOf(document.activeElement); (el.slice(i + 1).find(x => !x.value) || el.find(x => !x.value) || document.activeElement).focus(); },
};
document.addEventListener('submit', e => { e.preventDefault(); unlock(); FORMS[e.target.dataset.f](Object.fromEntries(new FormData(e.target)), e.target); });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Enter' && e.target.matches && e.target.matches('.card[data-f=cat] input')) { e.preventDefault(); FORMS.cat(null, e.target.form); return; }
  if (!S || !S.g || S.g.k !== 'word' || S.g.ph !== 'play') return;
  const k = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : e.key.toLowerCase();
  if (k === 'enter' || k === 'back' || /^[a-z]$/.test(k)) { e.preventDefault(); typeKey(k); }
});

let drag = null, lastDial = 0, dialTimer = 0;
function moveNeedle(x) { const n = $('#needle'); if (n) n.style.left = x + '%'; }
function moveDial(e) {
  const r = drag.getBoundingClientRect();
  L.x = Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)));
  moveNeedle(L.x);
  clearTimeout(dialTimer);
  const go = () => { lastDial = Date.now(); if (S && S.g) send({ t: 'd', x: L.x, c: R.ctx(S) }); };
  if (Date.now() - lastDial > 150) go(); else dialTimer = setTimeout(go, 150);
}
document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-dial]'); if (b) { drag = b; moveDial(e); } });
document.addEventListener('pointermove', e => { if (drag) moveDial(e); });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { drag = null; });
addEventListener('hashchange', () => { if (cleanRoom(location.hash.slice(1)) !== room) location.reload(); });

if (room && name) enter(); else render();
})();
