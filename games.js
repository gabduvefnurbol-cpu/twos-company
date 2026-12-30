// Rules for every game. They run on the first player's device; both screens draw from the state they produce.
(function (root) {
const C = root.CONTENT;
const rnd = n => Math.floor(Math.random() * n);
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Take cards that have not come up yet tonight; reshuffle only when the pile runs out.
function draw(S, key, n = 1) {
  const size = C[key].length;
  let used = S.used[key] || [];
  if (size - used.length < n) used = [];
  const free = [];
  for (let i = 0; i < size; i++) if (!used.includes(i)) free.push(i);
  const out = shuffle(free).slice(0, n);
  S.used[key] = used.concat(out);
  return out;
}
const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const norm = s => clean(s, 80).toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
const bare = s => clean(s, 80).replace(/^(the|an|a)\s+(?=\S)/i, '');
const stem = s => { const t = norm(bare(s)); return t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t; };

const give = (S, g, p, n) => { S.score[p] += n; g.pts[p] += n; };
const giveTeam = (S, g, n) => { S.team += n; g.team += n; };
const G = {};

function next(S, g, now) {
  g.dl = 0;
  if (g.r >= g.rounds) return finish(S, g);
  g.r++;
  G[g.k].deal(S, g, now);
  return true;
}
function finish(S, g) {
  g.ph = 'final';
  g.dl = 0;
  if (G[g.k].team) {
    const b = S.best[g.k];
    g.rec = b != null && g.team > b;
    S.best[g.k] = g.best = b == null ? g.team : Math.max(b, g.team);
  } else if (g.pts[0] !== g.pts[1]) S.wins[g.pts[0] > g.pts[1] ? 0 : 1]++;
  return true;
}

G.who = {
  rounds: 2,
  deal(S, g) { g.ph = 'play'; g.who = draw(S, 'celebs', 2); g.turn = (g.r - 1 + g.first) % 2; g.q = 0; g.hint = [0, 0]; g.win = null; },
  act(S, g, p, a, now) {
    if (g.ph === 'play') {
      if (a.k === 'ans' && p !== g.turn && a.i === g.q) { g.q++; if (a.v === 'no') g.turn = 1 - g.turn; return true; }
      if (a.k === 'got' && p !== g.turn) { g.win = g.turn; give(S, g, g.turn, g.hint[g.turn] ? 2 : 3); g.ph = 'end'; return true; }
      if (a.k === 'hint') { g.hint[p] = 1; return true; }
      if (a.k === 'reveal') { g.ph = 'end'; return true; }
    }
    if (g.ph === 'end' && a.k === 'next') return next(S, g, now);
  },
};

G.taboo = {
  team: true, rounds: 4,
  deal(S, g) { g.ph = 'ready'; g.desc = (g.r - 1 + g.first) % 2; g.log = []; g.card = null; },
  act(S, g, p, a, now) {
    if (g.ph === 'ready' && a.k === 'go' && p === g.desc) { g.ph = 'play'; g.card = draw(S, 'taboo')[0]; g.dl = now + 60000; return true; }
    if (g.ph === 'play' && p === g.desc && a.i === g.log.length && (a.k === 'got' || a.k === 'skip')) {
      g.log.push([g.card, a.k === 'got' ? 1 : 0]);
      g.card = draw(S, 'taboo')[0];
      return true;
    }
    if (g.ph === 'recap') {
      if (a.k === 'flip' && g.log[a.i]) { g.log[a.i][1] = g.log[a.i][1] ? 0 : 1; return true; }
      if (a.k === 'next') { giveTeam(S, g, g.log.filter(x => x[1]).length); return next(S, g, now); }
    }
  },
  time(S, g) { if (g.ph === 'play') g.ph = 'recap'; g.dl = 0; },
};

const tidy = s => { const t = clean(s, 140).replace(/[.\s]+$/, ''); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
G.bluff = {
  rounds: 3,
  deal(S, g) { g.ph = 'write'; g.w = draw(S, 'bluff', 2); g.fake = [null, null]; g.pick = [null, null]; g.opts = null; },
  act(S, g, p, a, now) {
    if (g.ph === 'write' && a.k === 'fake') {
      const t = tidy(a.t);
      if (!t) return false;
      g.fake[p] = t;
      if (g.fake[0] && g.fake[1]) {
        const other = shuffle([...C.bluff.keys()].filter(i => !g.w.includes(i))).slice(0, 4);
        g.opts = [0, 1].map(q => shuffle(['T', 'F', other[q * 2], other[q * 2 + 1]]));
        g.ph = 'guess';
      }
      return true;
    }
    if (g.ph === 'guess' && a.k === 'pick' && g.pick[p] === null && a.i >= 0 && a.i < 4) {
      g.pick[p] = a.i;
      if (g.pick[0] !== null && g.pick[1] !== null) {
        for (const q of [0, 1]) {
          const o = g.opts[q][g.pick[q]];
          if (o === 'T') give(S, g, q, 2);
          else if (o === 'F') give(S, g, 1 - q, 3);
        }
        g.ph = 'show';
      }
      return true;
    }
    if (g.ph === 'show' && a.k === 'next') return next(S, g, now);
  },
};

// 2 = right spot, 1 = in the word, 0 = not in it
function colors(guess, answer) {
  const out = [0, 0, 0, 0, 0], left = {};
  for (let i = 0; i < 5; i++) if (guess[i] === answer[i]) out[i] = 2; else left[answer[i]] = (left[answer[i]] || 0) + 1;
  for (let i = 0; i < 5; i++) if (!out[i] && left[guess[i]]) { out[i] = 1; left[guess[i]]--; }
  return out.join('');
}
G.word = {
  rounds: 3,
  deal(S, g, now) { g.ph = 'play'; g.w = draw(S, 'words')[0]; g.rows = [[], []]; g.res = [0, 0]; g.won = null; g.dl = now + 300000; g.len = 300000; },
  act(S, g, p, a, now) {
    if (g.ph === 'play' && a.k === 'guess' && !g.res[p] && a.i === g.rows[p].length && /^[a-z]{5}$/.test(a.t)) {
      const w = C.words[g.w];
      g.rows[p].push([a.t, colors(a.t, w)]);
      if (a.t === w) {
        g.res[p] = 1;
        if (g.won === null) {
          g.won = p;
          give(S, g, p, 3);
          if (!g.res[1 - p] && g.dl > now + 60000) { g.dl = now + 60000; g.len = 60000; }
        } else give(S, g, p, 1);
      } else if (g.rows[p].length >= 6) g.res[p] = -1;
      if (g.res[0] && g.res[1]) { g.ph = 'end'; g.dl = 0; }
      return true;
    }
    if (g.ph === 'end' && a.k === 'next') return next(S, g, now);
  },
  time(S, g) { if (g.ph === 'play') g.ph = 'end'; g.dl = 0; },
};

const LETTERS = 'ABCDEFGHIJLMNOPRSTW'.split('');
// 1 when the answer scores, otherwise the reason it doesn't
function catPts(g, w, i) {
  const mine = g.ans[w][i], other = g.ans[1 - w][i], L = g.L.toLowerCase();
  if (norm(mine).length < 2) return 'blank';
  if (!norm(bare(mine)).startsWith(L) && !norm(mine).startsWith(L)) return 'letter';
  if (norm(other) && stem(other) === stem(mine)) return 'same';
  if (g.no[w + ':' + i]) return 'veto';
  return 1;
}
G.cat = {
  rounds: 3, grace: 2500,
  deal(S, g, now) {
    g.ph = 'write';
    g.ls = g.ls || [];
    g.L = shuffle(LETTERS.filter(x => !g.ls.includes(x)))[0];
    g.ls.push(g.L);
    g.cats = draw(S, 'cats', 5);
    g.ans = [null, null];
    g.no = {};
    g.dl = now + 90000;
    g.len = 90000;
  },
  act(S, g, p, a, now) {
    if (g.ph === 'write' && a.k === 'sub' && !g.ans[p] && Array.isArray(a.v)) {
      g.ans[p] = g.cats.map((_, i) => clean(a.v[i], 40));
      if (g.ans[0] && g.ans[1]) { g.ph = 'judge'; g.dl = 0; }
      else if (g.ans[p].every(Boolean) && g.dl > now + 20000) { g.dl = now + 20000; g.len = 20000; }
      return true;
    }
    if (g.ph === 'judge') {
      if (a.k === 'veto' && (a.w === 0 || a.w === 1) && p !== a.w) { const key = a.w + ':' + a.i; if (g.no[key]) delete g.no[key]; else g.no[key] = 1; return true; }
      if (a.k === 'next') {
        for (const w of [0, 1]) for (let i = 0; i < g.cats.length; i++) if (catPts(g, w, i) === 1) give(S, g, w, 1);
        return next(S, g, now);
      }
    }
  },
  time(S, g) { if (g.ph === 'write') { g.ans = g.ans.map(x => x || g.cats.map(() => '')); g.ph = 'judge'; } g.dl = 0; },
};

G.know = {
  rounds: 8,
  deal(S, g) { g.ph = 'ask'; g.q = draw(S, 'know')[0]; g.a = [null, null]; },
  act(S, g, p, a, now) {
    if (g.ph === 'ask' && a.k === 'ans' && !g.a[p]) {
      g.a[p] = [a.me ? 1 : 0, a.you ? 1 : 0];
      if (g.a[0] && g.a[1]) {
        for (const q of [0, 1]) if (g.a[q][1] === g.a[1 - q][0]) give(S, g, q, 1);
        g.ph = 'show';
      }
      return true;
    }
    if (g.ph === 'show' && a.k === 'next') return next(S, g, now);
  },
};

G.meld = {
  team: true, rounds: 3,
  deal(S, g) { g.ph = 'play'; g.hist = []; g.say = [null, null]; g.hit = 0; },
  act(S, g, p, a, now) {
    if (g.ph === 'play') {
      if (a.k === 'say' && a.i === g.hist.length && !g.say[p]) {
        const t = clean(a.t, 30);
        if (!norm(t)) return false;
        g.say[p] = t;
        if (g.say[0] && g.say[1]) {
          const pair = g.say;
          g.hist.push(pair);
          g.say = [null, null];
          if (stem(pair[0]) === stem(pair[1])) return this.win(S, g);
          if (g.hist.length >= 12) g.ph = 'hit';
        }
        return true;
      }
      if (a.k === 'count' && g.hist.length && a.i === g.hist.length && !g.say[0] && !g.say[1]) return this.win(S, g);
    }
    if (g.ph === 'hit' && a.k === 'next') return next(S, g, now);
  },
  win(S, g) { g.hit = Math.max(1, 11 - g.hist.length); giveTeam(S, g, g.hit); g.ph = 'hit'; return true; },
};

G.wave = {
  team: true, rounds: 6,
  deal(S, g) { g.ph = 'clue'; g.card = draw(S, 'wave')[0]; g.t = 6 + rnd(89); g.x = 50; g.got = 0; g.giver = (g.r - 1 + g.first) % 2; },
  act(S, g, p, a, now) {
    if (g.ph === 'clue' && a.k === 'lock' && p !== g.giver) {
      g.x = Math.min(100, Math.max(0, Number(a.x) || 0));
      const d = Math.abs(g.x - g.t);
      g.got = d <= 4 ? 4 : d <= 9 ? 3 : d <= 15 ? 2 : 0;
      giveTeam(S, g, g.got);
      g.ph = 'show';
      return true;
    }
    if (g.ph === 'show' && a.k === 'next') return next(S, g, now);
  },
};

G.emoji = {
  rounds: 10,
  deal(S, g, now) {
    g.ph = 'play';
    g.q = draw(S, 'emoji')[0];
    g.opts = shuffle([g.q, ...shuffle([...C.emoji.keys()].filter(i => i !== g.q)).slice(0, 3)]);
    g.a = [null, null];
    g.got = [0, 0];
    g.dl = now + 15000;
  },
  act(S, g, p, a, now) {
    if (g.ph === 'play' && a.k === 'pick' && !g.a[p] && a.i >= 0 && a.i < 4) {
      g.a[p] = [a.i, Math.max(0, Number(a.ms) || 0)];
      if (g.a[0] && g.a[1]) this.time(S, g, now);
      return true;
    }
    if (g.ph === 'show' && a.k === 'next') return next(S, g, now);
  },
  time(S, g, now) {
    if (g.ph === 'show') return next(S, g, now);
    const ok = g.a.map(x => !!x && g.opts[x[0]] === g.q);
    const fast = ok[0] && ok[1] ? (g.a[0][1] <= g.a[1][1] ? 0 : 1) : ok[0] ? 0 : 1;
    for (const p of [0, 1]) if (ok[p]) { g.got[p] = p === fast ? 2 : 1; give(S, g, p, g.got[p]); }
    g.ph = 'show';
    g.dl = now + 5000;
  },
};

// Which screen we are on. Taps carry it, so a late or double tap can't skip a round.
const ctx = S => (S.g ? S.g.n + '.' + S.g.r + '.' + S.g.ph : 'L' + S.n);
function start(S, k) {
  S.n++;
  S.plays[k] = (S.plays[k] || 0) + 1;
  S.g = { k, n: S.n, r: 1, ph: 'intro', rounds: G[k].rounds, first: S.n % 2, pts: [0, 0], team: 0, dl: 0 };
  return true;
}
function reduce(S, p, a, now = Date.now()) {
  const g = S.g;
  if (!a || typeof a !== 'object') return false;
  if (a.k === 'quit') { if (!g || a.n !== g.n) return false; S.g = null; return true; }
  if (a.c !== ctx(S)) return false;
  if (!g) {
    if (a.k === 'start' && Object.hasOwn(G, a.g) && S.seats[1]) return start(S, a.g);
    if (a.k === 'reset') { S.score = [0, 0]; S.wins = [0, 0]; S.team = 0; S.best = {}; S.plays = {}; S.n++; return true; }
    return false;
  }
  if (g.ph === 'intro') { if (a.k !== 'go') return false; G[g.k].deal(S, g, now); return true; }
  if (g.ph === 'final') return a.k === 'again' ? start(S, g.k) : false;
  return !!G[g.k].act(S, g, p, a, now);
}
function tick(S, now = Date.now()) {
  const g = S.g;
  if (!g || !g.dl || now < g.dl + (g.ph === 'write' ? G[g.k].grace || 0 : 0)) return false;
  G[g.k].time(S, g, now);
  return true;
}
const fresh = (rid, id, name) => ({ rid, born: Date.now(), v: 1, n: 0, seats: [{ id, name }, null], score: [0, 0], wins: [0, 0], team: 0, best: {}, plays: {}, used: {}, ack: {}, g: null });

root.RULES = { G, ctx, reduce, tick, fresh, clean, norm, catPts };
})(typeof window !== 'undefined' ? window : globalThis);
