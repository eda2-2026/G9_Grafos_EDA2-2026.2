{
'use strict';

const $ = s => document.querySelector(s);
const ri = n => Math.floor(Math.random() * n);
const pick = a => a[ri(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWX';
const FRIENDS = [['🐻','Bento'],['🐸','Kiko'],['🐧','Pingo'],['🦊','Rubi'],['🐼','Panqueca'],['🐨','Nino'],
  ['🐷','Docinho'],['🐶','Biscoito'],['🐱','Luna'],['🦄','Estrela'],['🐥','Pipoca'],['🐭','Queijinho'],
  ['🦔','Espinho'],['🐙','Polvinha'],['🐰','Algodão'],['🦋','Brisa'],['🐢','Tico'],['🦉','Lia'],
  ['🐞','Bia'],['🐳','Bolha'],['🦦','Dudu'],['🐝','Zuzu'],['🦇','Noite']];
const THANKS = ['Obaa, uma cartinha!','Que fofa, obrigada!','Entra pra tomar um chá!','Eu tava esperando!',
  'Mimi, você é demais!','Vou guardar pra sempre!','Que lacinho lindo no envelope!','Hihi, que surpresa!'];
const PALETTE = ['#ff8fbb','#b98bff','#7cc6ff','#7fdcae','#ffd36e','#ffa07a','#f5a8ff','#9fe6ff'];

const LEVELS = {
  facil:   { name: 'Fácil',   n: 7,  cols: 3, rows: 3, extra: 2, flips: 2, minScc: 1 },
  medio:   { name: 'Médio',   n: 11, cols: 4, rows: 4, extra: 4, flips: 3, minScc: 2 },
  dificil: { name: 'Difícil', n: 16, cols: 5, rows: 4, extra: 6, flips: 5, minScc: 2 },
  gigante: { name: 'Gigante', n: 24, cols: 6, rows: 5, extra: 9, flips: 7, minScc: 3 }
};
const LEVEL_ORDER = ['facil','medio','dificil','gigante'];
const GAP = 150, PAD = 95;

const BADGES = [
  { id: 'first', name: 'Primeira cartinha', desc: 'Complete qualquer mapa' },
  { id: 'bfs',   name: 'Rainha da Largura', desc: 'BFS no Difícil ou Gigante sem errar' },
  { id: 'dfs',   name: 'Mestra do Backtrack', desc: 'DFS no Difícil ou Gigante sem errar' },
  { id: 'scc',   name: 'Prefeita dos Bairros', desc: 'Fortemente conexos no Difícil ou Gigante sem errar' },
  { id: 'giant', name: 'Cidade Gigante', desc: 'Complete um mapa Gigante' }
]

/* ---------- armazenamento ---------- */
const store = { stars: 0, badges: [], skin: 'rosa' };
try { Object.assign(store, JSON.parse(localStorage.getItem('grafolandia-v1') || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem('grafolandia-v1', JSON.stringify(store)); } catch (e) {} };

const S = { mode: 'bfs', level: 'facil', g: null, game: null, hearts: 3, mistakes: 0,
  auto: false, busy: false, over: false, run: 0, paintSel: 0, strict: false };

const L = v => S.g.nodes[v].label;
const Ls = vs => vs.map(L).join(', ');
const chip = (v, cls = '', extra = '') => `<span class="chip ${cls}">${L(v)}${extra}</span>`;

/* =========================================================
   Geração dos mapas
   ========================================================= */
function genBase(Lv) {
  const { rows, cols, n } = Lv, key = (r, c) => r * cols + c;
  const chosen = new Set([key(ri(rows), ri(cols))]);
  let guard = 0;
  while (chosen.size < n && guard++ < 20000) {
    const cell = pick([...chosen]);
    const r = Math.floor(cell / cols), c = cell % cols;
    const [dr, dc] = pick([[1,0],[-1,0],[0,1],[0,-1]]);
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) chosen.add(key(nr, nc));
  }
  const cells = shuffle([...chosen]);
  const friends = shuffle(FRIENDS.slice());
  const nodes = cells.map((cell, i) => {
    const r = Math.floor(cell / cols), c = cell % cols;
    return { id: i, label: LETTERS[i], r, c, x: PAD + c * GAP, y: PAD + r * GAP,
      emoji: i ? friends[i - 1][0] : '💌', name: i ? friends[i - 1][1] : 'Mimi' };
  });
  const at = new Map(nodes.map(d => [key(d.r, d.c), d.id]));
  const get = (r, c) => (r >= 0 && r < rows && c >= 0 && c < cols) ? at.get(key(r, c)) : undefined;
  const orth = [], diag = [];
  for (const d of nodes) {
    for (const [dr, dc] of [[0,1],[1,0]]) { const o = get(d.r + dr, d.c + dc); if (o !== undefined) orth.push([d.id, o, null]); }
    for (const dc of [1, -1]) { const o = get(d.r + 1, d.c + dc); if (o !== undefined) diag.push([d.id, o, d.r + '_' + Math.min(d.c, d.c + dc)]); }
  }
  const par = nodes.map((_, i) => i);
  const find = x => par[x] === x ? x : (par[x] = find(par[x]));
  const edges = [], rest = [];
  for (const e of shuffle(orth)) { const a = find(e[0]), b = find(e[1]); if (a !== b) { par[a] = b; edges.push(e); } else rest.push(e); }
  const squares = new Set(); let extra = Lv.extra;
  for (const e of shuffle(rest.concat(diag))) {
    if (extra <= 0) break;
    if (e[2]) { if (squares.has(e[2])) continue; squares.add(e[2]); }
    edges.push(e); extra--;
  }
  const decor = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (chosen.has(key(r, c)) || Math.random() < .2) continue;
    decor.push({ t: pick(['tree','tree','flowers','bow']), x: PAD + c * GAP + ri(30) - 15, y: PAD + r * GAP + ri(24) - 12, s: .85 + Math.random() * .3 });
  }
  return { nodes, edges: edges.map(([u, v]) => ({ u, v })), rows, cols, directed: false, decor };
}

function finalize(g) {
  const n = g.nodes.length;
  g.out = [...Array(n)].map(() => []);
  g.inn = [...Array(n)].map(() => []);
  for (const e of g.edges) {
    g.out[e.u].push(e.v); g.inn[e.v].push(e.u);
    if (!g.directed) { g.out[e.v].push(e.u); g.inn[e.u].push(e.v); }
  }
  g.out.forEach(a => a.sort((x, y) => x - y));
  g.inn.forEach(a => a.sort((x, y) => x - y));
  g.nb = g.out;
  return g;
}

function orientDag(g) {
  const rank = shuffle(g.nodes.map(d => d.id)), pos = [];
  rank.forEach((v, i) => pos[v] = i);
  g.edges = g.edges.map(e => pos[e.u] < pos[e.v] ? e : { u: e.v, v: e.u });
  g.directed = true;
  return g;
}

function reachEdges(edges, n, s, t, skip) {
  const adj = [...Array(n)].map(() => []);
  edges.forEach((e, i) => { if (i !== skip) adj[e.u].push(e.v); });
  const seen = new Set([s]), q = [s];
  while (q.length) { const u = q.shift(); if (u === t) return true; for (const v of adj[u]) if (!seen.has(v)) { seen.add(v); q.push(v); } }
  return false;
}

function path(g, s, t) {
  const par = new Map([[s, -1]]), q = [s];
  while (q.length) {
    const u = q.shift();
    if (u === t) { const p = []; for (let x = t; x !== -1; x = par.get(x)) p.unshift(x); return p; }
    for (const v of g.out[u]) if (!par.has(v)) { par.set(v, u); q.push(v); }
  }
  return null;
}

function sccs(g) {
  const n = g.nodes.length; let idx = 0;
  const index = Array(n).fill(-1), low = [], on = [], st = [], comps = [];
  const go = u => {
    index[u] = low[u] = idx++; st.push(u); on[u] = true;
    for (const v of g.out[u]) {
      if (index[v] < 0) { go(v); low[u] = Math.min(low[u], low[v]); }
      else if (on[v]) low[u] = Math.min(low[u], index[v]);
    }
    if (low[u] === index[u]) { const c = []; let w; do { w = st.pop(); on[w] = false; c.push(w); } while (w !== u); comps.push(c.sort((a, b) => a - b)); }
  };
  for (let u = 0; u < n; u++) if (index[u] < 0) go(u);
  return comps;
}

function genGraph(mode, Lv) {
  if (mode === 'bfs' || mode === 'dfs') return finalize(genBase(Lv));
  let best = null;
  for (let t = 0; t < 400; t++) {
    const g = orientDag(genBase(Lv)), n = g.nodes.length;
    let flips = 0;
    for (const i of shuffle(g.edges.map((_, i) => i))) {
      if (flips >= Lv.flips) break;
      const e = g.edges[i];
      if (reachEdges(g.edges, n, e.u, e.v, i)) { g.edges[i] = { u: e.v, v: e.u }; flips++; }
    }
    finalize(g);
    const comps = sccs(g), big = comps.filter(c => c.length > 1);
    const maxSize = Math.max(...comps.map(c => c.length));
    best = g;
    if (big.length >= Lv.minScc && big.length <= PALETTE.length && maxSize <= Math.ceil(n * .55)) return g;
  }
  return best;
}

}