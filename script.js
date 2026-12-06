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
];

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
/* =========================================================
   Modos de jogo
   ========================================================= */
const friendLine = v => { const d = S.g.nodes[v]; return v === 0 ? 'A Mimi passou em casa pra pegar mais cartinhas.' : `${d.emoji} <b>${d.name}</b>: “${pick(THANKS)}”`; };

/* ---------- BFS ---------- */
const BFS = {
  title: 'Entregas por vizinhança · BFS',
  story: 'A Mimi sai de casa (A) e entrega cartinhas primeiro para quem mora na rua ao lado, depois para os vizinhos dos vizinhos, camada por camada. Clique nas casas na ordem em que a BFS visita.',
  rules: ['Começa sempre na casa A, a da Mimi.', 'Empate? Vizinhos em ordem alfabética.', 'Fila: quem entrou primeiro sai primeiro.', 'O número “nível” é a distância (em ruas) até A.'],
  cola: `<ul><li>Usa <b>fila</b>: marque o vértice como visitado quando ele <b>entra</b> na fila.</li><li>Dá o menor número de arestas até cada vértice. Custo <code>O(V + E)</code>.</li></ul>`,
  intro: 'A fila começa só com A. Clique na primeira casa que a Mimi visita! 💌',
  start() {
    const g = S.g, n = g.nodes.length;
    const order = [0], parent = Array(n).fill(-1), dist = Array(n).fill(-1);
    dist[0] = 0; const q = [0];
    while (q.length) { const u = q.shift(); for (const v of g.nb[u]) if (dist[v] < 0) { dist[v] = dist[u] + 1; parent[v] = u; order.push(v); q.push(v); } }
    return { order, parent, dist, k: 1 };
  },
  view() {
    const G = S.game, fin = G.k === G.order.length;
    const disc = new Set(G.order.slice(0, G.k));
    let cur = null, queue = [0];
    if (G.k > 1) { cur = G.parent[G.order[G.k - 1]]; queue = G.order.slice(G.order.indexOf(cur) + 1, G.k); }
    if (fin) { cur = null; queue = []; }
    return { disc, cur, queue, fin };
  },
  isDone() { return S.game.k === S.game.order.length; },
  house(id) {
    const G = S.game, { disc, cur, queue } = this.view(), c = [];
    if (disc.has(id)) c.push('visited');
    if (queue.includes(id)) c.push('inq');
    if (id === cur) c.push('current');
    return { cls: c.join(' '), info: disc.has(id) ? 'nível ' + G.dist[id] : '' };
  },
  edge(e) {
    const G = S.game, { disc } = this.view();
    return ((G.parent[e.v] === e.u && disc.has(e.v)) || (G.parent[e.u] === e.v && disc.has(e.u))) ? 'e-tree' : '';
  },
  sprite() { const v = this.view(); return v.fin ? S.game.order.at(-1) : (v.cur ?? 0); },
  explain() {
    const G = S.game, g = S.g, v = G.order[G.k], p = G.parent[v], { disc, cur } = this.view();
    const novos = x => g.nb[x].filter(y => !disc.has(y));
    if (cur === null) return `A fila tem só A. A sai da fila e a Mimi descobre os vizinhos dela em ordem alfabética: ${Ls(novos(0))}. Próxima: <b>${L(v)}</b>.`;
    if (p === cur) return `${L(cur)} está na frente da fila. Vizinhos de ${L(cur)} ainda não visitados (alfabético): ${Ls(novos(cur))}. Próxima: <b>${L(v)}</b>.`;
    const skipped = G.order.slice(G.order.indexOf(cur) + 1, G.order.indexOf(p));
    return `${L(cur)} não tem mais vizinhos novos. ${skipped.length ? `${Ls(skipped)} ${skipped.length > 1 ? 'saem' : 'sai'} da fila sem vizinhos novos. ` : ''}Agora ${L(p)} sai da fila; vizinhos novos: ${Ls(novos(p))}. Próxima: <b>${L(v)}</b>.`;
  },
  step() { const G = S.game, v = G.order[G.k]; G.k++; return v; },
  onHouse(id) {
    const G = S.game;
    if (G.order.slice(0, G.k).includes(id)) return msg(`${L(id)} já recebeu cartinha! Na BFS cada casa entra na fila uma vez só.`, 'info');
    if (id === G.order[G.k]) { this.step(); correct(id, friendLine(id)); }
    else wrong(id, `Ainda não é a vez de ${L(id)}. ` + this.explain());
  },
  panel() {
    const G = S.game, { cur, queue, fin } = this.view();
    return `<h3>Fila (FIFO) — frente à esquerda</h3><div class="chips">${fin ? '<span class="empty">vazia: todo mundo visitado ✨</span>' : queue.map((v, i) => chip(v, i === 0 ? 'front' : '')).join('')}</div>
      <p class="muted">Processando agora: <b>${cur === null ? (fin ? '—' : 'A vai sair da fila') : L(cur)}</b></p>
      <h3>Ordem de visita</h3><div class="chips seq">${G.order.slice(0, G.k).map(v => chip(v, '', `<small>${G.dist[v]}</small>`)).join('')}</div>`;
  },
  summary() {
    const G = S.game, by = {};
    G.order.forEach(v => (by[G.dist[v]] ??= []).push(L(v)));
    return `<p><b>Ordem BFS:</b> ${G.order.map(L).join(' → ')}</p>
      <p><b>Camadas (distância até A):</b></p><ul>${Object.entries(by).map(([k, vs]) => `<li>Nível ${k}: ${vs.join(', ')}</li>`).join('')}</ul>
      <p class="muted">Na prova: a BFS acha o caminho com menos arestas de A até cada vértice. As ruas rosinhas formam a árvore BFS.</p>`;
  }
};

}