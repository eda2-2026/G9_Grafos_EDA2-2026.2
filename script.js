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
/* ---------- DFS + backtrack ---------- */
const DFS = {
  title: 'Exploradora · DFS com backtrack',
  story: 'A Mimi vai o mais longe possível por uma rua. Quando chega numa casa sem vizinho novo, ela faz o backtrack: volta para a casa de onde veio. Clique na próxima casa, ou em “↩ Voltar” (ou na casa anterior) quando for hora de voltar.',
  rules: ['Começa na casa A.', 'Empate? Vizinho de menor letra primeiro.', 'Sem vizinho novo → backtrack para o pai.', 'Os números são d/f: tempo de descoberta / término.'],
  cola: `<ul><li>Usa <b>pilha</b> (recursão); o backtrack acontece quando não sobra vizinho novo.</li><li>Anote d/f com cuidado: o tempo sobe tanto ao descobrir quanto ao terminar.</li></ul>`,
  intro: 'A Mimi está em A. Clique na próxima casa da DFS!',
  start() {
    const g = S.g, n = g.nodes.length;
    const d = Array(n).fill(0), f = Array(n).fill(0), parent = Array(n).fill(-1), ev = [];
    let t = 1; d[0] = 1;
    const visit = u => {
      for (const v of g.nb[u]) if (!d[v]) {
        parent[v] = u; d[v] = ++t; ev.push({ t: 'go', from: u, to: v, time: d[v] });
        visit(v);
        f[v] = ++t; ev.push({ t: 'back', from: v, to: u, time: f[v] });
      }
    };
    visit(0); f[0] = ++t;
    return { ev, d, f, parent, i: 0 };
  },
  view() {
    const G = S.game, n = S.g.nodes.length;
    const d = Array(n).fill(0), f = Array(n).fill(0); d[0] = 1;
    const stack = [0], backed = new Set(); let backs = 0;
    for (let j = 0; j < G.i; j++) {
      const e = G.ev[j];
      if (e.t === 'go') { d[e.to] = e.time; stack.push(e.to); }
      else { f[e.from] = e.time; stack.pop(); backs++; backed.add(e.from); }
    }
    const fin = G.i === G.ev.length;
    if (fin) { f[0] = G.f[0]; stack.pop(); }
    return { d, f, stack, backs, backed, fin, cur: fin ? 0 : stack.at(-1) };
  },
  isDone() { return S.game.i === S.game.ev.length; },
  house(id) {
    const { d, f, stack, cur, fin } = this.view(), c = [];
    if (d[id]) c.push('visited');
    if (f[id]) c.push('done');
    if (stack.includes(id)) c.push('onstack');
    if (id === cur && !fin) c.push('current');
    return { cls: c.join(' '), info: d[id] ? `${d[id]}/${f[id] || '·'}` : '' };
  },
  edge(e) {
    const G = S.game, { d, stack, backed, fin } = this.view();
    let child = -1;
    if (G.parent[e.v] === e.u) child = e.v; else if (G.parent[e.u] === e.v) child = e.u;
    if (child >= 0 && d[child]) return backed.has(child) ? 'e-tree e-backed' : (stack.includes(child) ? 'e-tree e-path' : 'e-tree');
    return fin ? 'e-ret' : '';
  },
  sprite() { return this.view().cur; },
  explain() {
    const G = S.game, g = S.g, e = G.ev[G.i], { d, cur } = this.view();
    if (e.t === 'go') return `Você está em ${L(cur)}. Vizinhos ainda não visitados (alfabético): ${Ls(g.nb[cur].filter(x => !d[x]))}. Vá para <b>${L(e.to)}</b>.`;
    return `Todos os vizinhos de ${L(cur)} (${Ls(g.nb[cur])}) já foram visitados → ${L(cur)} termina e a Mimi faz o backtrack para <b>${L(e.to)}</b>.`;
  },
  step() { const G = S.game, e = G.ev[G.i]; G.i++; return e.to; },
  okMove(e) {
    this.step();
    if (e.t === 'go') correct(e.to, friendLine(e.to));
    else correct(e.to, `↩ Backtrack de ${L(e.from)} para ${L(e.to)}. ${L(e.from)} terminou no tempo ${e.time}.`, '↩');
  },
  onHouse(id) {
    const G = S.game, e = G.ev[G.i], { d } = this.view();
    if (id === e.to) return this.okMove(e);
    if (e.t === 'back') return wrong(id, 'Hora do backtrack! ' + this.explain());
    if (id === G.parent[this.view().cur]) return wrong(id, 'Ainda não é hora de voltar! ' + this.explain());
    if (d[id]) return wrong(id, `${L(id)} já foi visitada. ` + this.explain());
    wrong(id, `${L(id)} não é a próxima. ` + this.explain());
  },
  onBack() {
    const e = S.game.ev[S.game.i];
    if (e.t === 'back') this.okMove(e);
    else wrong(this.view().cur, 'Ainda não dá pra voltar: ' + this.explain());
  },
  panel() {
    const { stack, backs, d, fin } = this.view(), n = S.g.nodes.length;
    const disc = [...Array(n).keys()].filter(v => d[v]).sort((a, b) => d[a] - d[b]);
    return `<h3>Pilha (recursão) — topo à direita</h3><div class="chips">${fin ? '<span class="empty">vazia: a DFS terminou ✨</span>' : stack.map((v, i) => chip(v, i === stack.length - 1 ? 'front' : '')).join('')}</div>
      <p class="muted">Backtracks feitos: <b>${backs}</b> de ${n - 1}</p>
      <h3>Ordem de descoberta</h3><div class="chips seq">${disc.map(v => chip(v)).join('')}</div>`;
  },
  summary() {
    const G = S.game, n = S.g.nodes.length, ids = [...Array(n).keys()];
    const byD = ids.slice().sort((a, b) => G.d[a] - G.d[b]), byF = ids.slice().sort((a, b) => G.f[a] - G.f[b]);
    const rets = S.g.edges.filter(e => G.parent[e.v] !== e.u && G.parent[e.u] !== e.v);
    return `<p><b>Ordem de descoberta:</b> ${byD.map(L).join(' → ')}</p>
      <p><b>Ordem de término:</b> ${byF.map(L).join(' → ')}</p>
      <div class="tscroll"><table class="mini"><tr><th>v</th>${byD.map(v => `<td><b>${L(v)}</b></td>`).join('')}</tr><tr><th>d/f</th>${byD.map(v => `<td>${G.d[v]}/${G.f[v]}</td>`).join('')}</tr></table></div>
      <p><b>Backtracks:</b> ${n - 1} · <b>Arestas de retorno</b> (tracejadas): ${rets.length ? rets.map(e => L(e.u) + '–' + L(e.v)).join(', ') : 'nenhuma, o grafo é uma árvore'}</p>`;
  }
};
/* ---------- Componentes fortemente conexas ---------- */
const SCC = {
  title: 'Bairros da amizade · Fortemente conexos',
  story: 'Um bairro é um grupo onde todo mundo consegue ir até a casa de todo mundo e voltar, só pelas ruas de mão única. Pinte cada bairro de uma cor e clique em Verificar.',
  rules: ['Escolha uma cor e clique nas casas de um mesmo bairro.', 'Use uma cor diferente para cada bairro (o número da cor não importa).', 'Casas sozinhas podem ficar sem cor ou com uma cor só delas.', 'Clicar de novo com a mesma cor apaga.'],
  cola: `<ul><li>Bairro = todo mundo vai e volta de todo mundo.</li><li>Kosaraju: DFS anotando término → inverte as setas → DFS do maior término pro menor.</li></ul>`,
  intro: 'Escolha uma cor e pinte as casas de cada bairro. Depois clique em Verificar bairros.',
  start() {
    const comps = sccs(S.g), compOf = [];
    comps.forEach((c, i) => c.forEach(v => compOf[v] = i));
    const n = S.g.nodes.length;
    return { comps, compOf, paint: Array(n).fill(-1), info: Array(n).fill(''), transposed: false, log: [], cursor: 0 };
  },
  isDone() { return false; },
  house(id) {
    const G = S.game, p = G.paint[id];
    return { cls: p >= 0 ? 'painted' : '', info: G.info[id], fill: p >= 0 ? PALETTE[p % PALETTE.length] : '' };
  },
  edge() { return ''; },
  sprite() { return S.game.cursor; },
  explain() {
    const G = S.game;
    for (const comp of G.comps) {
      if (comp.length < 2) continue;
      const c0 = G.paint[comp[0]];
      const ok = c0 >= 0 && comp.every(v => G.paint[v] === c0) && G.paint.filter(x => x === c0).length === comp.length;
      if (!ok) return `Olhe para a casa ${L(comp[0])}: ela consegue ir e voltar de ${Ls(comp.slice(1))}. Esse é um bairro!`;
    }
    return 'Os bairros com mais de uma casa já estão certinhos. Clique em Verificar bairros!';
  },
  onHouse(id) {
    const G = S.game;
    G.paint[id] = S.paintSel < 0 ? -1 : (G.paint[id] === S.paintSel ? -1 : S.paintSel);
    G.cursor = id; renderAll();
  },
  verify() {
    if (S.busy || S.over) return;
    const g = S.g, G = S.game, groups = {};
    G.paint.forEach((c, v) => { if (c >= 0) (groups[c] ??= []).push(v); });
    for (const c in groups) {
      const vs = groups[c];
      for (let i = 1; i < vs.length; i++) if (G.compOf[vs[i]] !== G.compOf[vs[0]]) {
        const a = vs[0], b = vs[i], ab = path(g, a, b), ba = path(g, b, a);
        let why;
        if (!ab) why = `não existe caminho de ${L(a)} até ${L(b)}`;
        else if (!ba) why = `dá pra ir de ${L(a)} até ${L(b)} (${ab.map(L).join('→')}), só que não tem como voltar de ${L(b)} até ${L(a)}`;
        else why = `eles não deveriam se separar`;
        return wrong(b, `${L(a)} e ${L(b)} estão com a mesma cor, mas ${why}. Então não são do mesmo bairro.`);
      }
    }
    for (const comp of G.comps) {
      if (comp.length < 2) continue;
      const c0 = G.paint[comp[0]];
      for (const v of comp) {
        if (c0 >= 0 && G.paint[v] === c0) continue;
        const a = comp[0], b = v === a ? comp[1] : v;
        return wrong(b, `${L(a)} e ${L(b)} se alcançam: ${path(g, a, b).map(L).join('→')} e ${path(g, b, a).map(L).join('→')}. Eles têm que ficar no mesmo bairro, com a mesma cor.`);
      }
    }
    msg('Todos os bairros certinhos! 🎀', 'ok');
    finish();
  },
  async solve(run) {
    const g = S.g, G = S.game, n = g.nodes.length, sp = n > 14 ? 330 : 480;
    G.paint.fill(-1); G.info.fill(''); G.log = [];
    const say = t => { G.log.push(t); renderAll(); };
    const wait = async ms => { await sleep(ms); return run === S.run; };
    say('<b>Passo 1:</b> DFS no grafo original (letras em ordem alfabética), anotando d/f.');
    const vis = Array(n).fill(false), fin = [], steps = [], d = [], f = []; let t = 0;
    const dfs1 = u => { vis[u] = true; d[u] = ++t; steps.push([u, `${d[u]}/·`]); for (const v of g.out[u]) if (!vis[v]) dfs1(v); f[u] = ++t; fin.push(u); steps.push([u, `${d[u]}/${f[u]}`]); };
    for (let u = 0; u < n; u++) if (!vis[u]) dfs1(u);
    for (const [u, txt] of steps) { G.info[u] = txt; G.cursor = u; renderAll(); if (!await wait(sp)) return false; }
    say(`Ordem de término: ${fin.map(L).join(' → ')}`);
    if (!await wait(900)) return false;
    G.transposed = true;
    say('<b>Passo 2:</b> inverter todas as setas (grafo transposto Gᵀ).');
    if (!await wait(1500)) return false;
    say('<b>Passo 3:</b> DFS em Gᵀ começando pelo maior término. Cada árvore vira um bairro.');
    vis.fill(false); let color = 0;
    for (const r of fin.slice().reverse()) {
      if (vis[r]) continue;
      const comp = [], st = [r]; vis[r] = true;
      while (st.length) { const u = st.pop(); comp.push(u); for (const v of g.inn[u]) if (!vis[v]) { vis[v] = true; st.push(v); } }
      comp.sort((a, b) => a - b);
      const c = comp.length > 1 ? color++ : -1;
      for (const u of comp) { G.paint[u] = c; G.info[u] = c < 0 ? 'sozinha' : 'bairro ' + (c + 1); G.cursor = u; renderAll(); if (!await wait(sp)) return false; }
      say(`Raiz ${L(r)} (f=${f[r]}) → { ${Ls(comp)} }${comp.length === 1 ? ' sozinha' : ''}`);
    }
    G.transposed = false;
    say('Setas de volta ao normal. Pronto! 🎀');
    return true;
  },
  panel() {
    const G = S.game;
    if (G.log.length) return `<h3>Kosaraju passo a passo</h3><ol class="log">${G.log.map(t => `<li>${t}</li>`).join('')}</ol>`;
    const groups = {};
    G.paint.forEach((c, v) => { if (c >= 0) (groups[c] ??= []).push(v); });
    const keys = Object.keys(groups);
    return `<h3>Bairros que você pintou</h3>${keys.length ? keys.map(c => `<div class="chips" style="margin:4px 0"><span class="sw" style="width:26px;height:26px;background:${PALETTE[c]}"></span>${groups[c].map(v => chip(v)).join('')}</div>`).join('') : '<p class="empty">nenhum ainda</p>'}
      <p class="muted">Dica de prova: casa sem nenhuma seta saindo (ou sem nenhuma chegando) sempre fica sozinha.</p>`;
  },
  summary() {
    const G = S.game, big = G.comps.filter(c => c.length > 1), solo = G.comps.filter(c => c.length === 1).flat().sort((a, b) => a - b);
    return `<p><b>Componentes fortemente conexas:</b></p><ul>${big.map(c => `<li>{ ${Ls(c)} }</li>`).join('')}${solo.length ? `<li>Sozinhas: ${Ls(solo)}</li>` : ''}</ul>
      <p class="muted">Total de ${G.comps.length} CFCs. Contraindo cada uma num ponto só, sobra um DAG.</p>`;
  }
};

const MODES = { bfs: BFS, dfs: DFS, scc: SCC };
const M = () => MODES[S.mode];

/* =========================================================
   Desenho
   ========================================================= */
const svg = $('#map'), sprite = $('#sprite');

function decorSvg(g) {
  const flower = (dx, dy) => `<g transform="translate(${dx},${dy})">${[0, 72, 144, 216, 288].map(a => `<circle class="petal" cx="${(6 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(6 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="5"/>`).join('')}<circle class="center" r="3.5"/></g>`;
  return g.decor.map(o => {
    let inner = '';
    if (o.t === 'tree') inner = `<rect class="trunk" x="-5" y="6" width="10" height="24" rx="4"/><circle class="leaf" cx="0" cy="-6" r="23"/><circle class="leaf2" cx="-16" cy="7" r="14"/><circle class="leaf2" cx="16" cy="7" r="14"/><circle class="dot" cx="-7" cy="-13" r="3"/><circle class="dot" cx="9" cy="-3" r="3"/><circle class="dot" cx="-2" cy="7" r="2.5"/>`;
    else if (o.t === 'flowers') inner = flower(-18, 4) + flower(14, -8) + flower(6, 18);
    else inner = `<path class="bow" d="M0 0C-8-12-24-12-24 0s16 12 24 0zM0 0c8-12 24-12 24 0s-16 12-24 0z"/><circle class="bow" r="6"/><path class="spark" d="M30 -26l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path class="spark" d="M-32 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`;
    return `<g class="dec" transform="translate(${o.x},${o.y}) scale(${o.s.toFixed(2)})">${inner}</g>`;
  }).join('');
}

function setupSvg() {
  const g = S.g;
  svg.setAttribute('viewBox', `0 0 ${2 * PAD + (g.cols - 1) * GAP} ${2 * PAD + (g.rows - 1) * GAP}`);
  $('#decor').innerHTML = decorSvg(g);
  $('#fx').innerHTML = '';
  sprite.classList.add('notrans');
  placeSprite();
  requestAnimationFrame(() => requestAnimationFrame(() => sprite.classList.remove('notrans')));
}

function placeSprite() {
  const v = M().sprite();
  const nd = S.g.nodes[v ?? 0];
  sprite.style.transform = `translate(${nd.x - 54}px, ${nd.y + 14}px)`;
}

function pillSvg(t) {
  const w = Math.max(30, t.length * 7.2 + 14);
  return `<g class="pill" transform="translate(${22},-50)"><rect x="0" y="-11" width="${w.toFixed(0)}" height="22" rx="11"/><text x="${(w / 2).toFixed(1)}" y="4.5">${t}</text></g>`;
}

function renderMap() {
  const g = S.g, m = M(), G = S.game;
  $('#roads').innerHTML = g.edges.map(e => {
    let a = g.nodes[e.u], b = g.nodes[e.v];
    if (G.transposed) [a, b] = [b, a];
    let arrow = '';
    if (g.directed) {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      arrow = `<polygon class="arrow" points="-11,-10 12,0 -11,10" transform="translate(${mx},${my}) rotate(${ang.toFixed(1)})"/>`;
    }
    return `<g class="${m.edge(e)}"><line class="road" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><line class="road-mid" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><line class="hl" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>${arrow}</g>`;
  }).join('');
  $('#houses').innerHTML = g.nodes.map(nd => {
    const h = m.house(nd.id);
    const fill = h.fill ? ` style="fill:${h.fill}"` : '';
    return `<g class="house ${h.cls || ''}${nd.id === 0 ? ' mimi-home' : ''}" data-id="${nd.id}" transform="translate(${nd.x},${nd.y})" role="button" tabindex="0" aria-label="Casa ${nd.label}, ${nd.name}">
      <g class="hin">
        <circle class="halo" cx="0" cy="-4" r="56"/>
        <ellipse class="shade" cx="0" cy="36" rx="40" ry="7"/>
        <path class="roof" d="M-40 -12 L0 -44 L40 -12 Z"/>
        <rect class="body" x="-33" y="-14" width="66" height="48" rx="12"${fill}/>
        <text class="face" x="0" y="21">${nd.emoji}</text>
        <circle class="badge" cx="0" cy="-26" r="13.5"/>
        <text class="lbl" x="0" y="-20.5">${nd.label}</text>
        <text class="name" x="0" y="55">${nd.name}</text>
        ${h.info ? pillSvg(h.info) : ''}
      </g></g>`;
  }).join('');
  placeSprite();
}

function renderHud() {
  $('#hearts').innerHTML = [0, 1, 2].map(i => `<svg class="ic heart ${i < S.hearts ? '' : 'lost'}"><use href="#i-heart"/></svg>`).join('');
  $('#stars').textContent = store.stars;
}

function renderSide() {
  const m = M(), Lv = LEVELS[S.level];
  $('#mTitle').textContent = m.title;
  $('#mStory').textContent = m.story;
  $('#mRules').innerHTML = m.rules.map(r => `<li>${r}</li>`).join('') + `<li>Mapa ${Lv.name}: ${S.g.nodes.length} casas e ${S.g.edges.length} ruas.</li>`;
  $('#ds').innerHTML = m.panel();
  $('#cola').innerHTML = m.cola;
}

function renderBadges() {
  $('#badges').innerHTML = BADGES.map(b => `<div class="badge ${store.badges.includes(b.id) ? 'got' : ''}"><svg><use href="#i-bow"/></svg><div><b>${b.name}</b><span>${b.desc}</span></div></div>`).join('');
}

function renderControls() {
  document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === S.mode));
  document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', b.dataset.level === S.level));
  $('#btnBack').hidden = S.mode !== 'dfs';
  $('#palette').hidden = $('#btnVerify').hidden = S.mode !== 'scc';
  document.querySelectorAll('#palette .sw').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === S.paintSel));
  $('#btnSkin').textContent = store.skin === 'rosa' ? 'Modo lilás' : 'Modo rosa';
}

function renderAll() { renderMap(); renderHud(); renderSide(); renderControls(); }

/* =========================================================
   Feedback
   ========================================================= */
function msg(html, kind = 'info') {
  const box = $('#msg'), tags = { ok: 'Acertou!', err: 'Opa!', hint: 'Dica', info: 'Mimi diz' };
  box.className = 'card msg ' + kind;
  box.innerHTML = `<span class="tag">${tags[kind]}</span><div>${html}</div>`;
}

function fx(id, ch = '💖') {
  if (id == null) return;
  const nd = S.g.nodes[id];
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  el.setAttribute('x', nd.x); el.setAttribute('y', nd.y - 50);
  el.setAttribute('class', 'pop'); el.textContent = ch;
  $('#fx').appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function correct(id, html, ch) {
  renderAll(); fx(id, ch || pick(['💖','💌','✨','🎀']));
  msg(html, 'ok');
  if (M().isDone()) { S.busy = true; setTimeout(finish, 650); }
}

function wrong(id, html) {
  S.mistakes++; S.hearts = Math.max(0, S.hearts - 1);
  renderAll(); msg(html, 'err');
  const h = $(`.house[data-id="${id}"]`);
  if (h) h.classList.add('shake');
  if (S.hearts <= 0) {
    S.over = true;
    setTimeout(() => showModal({
      title: 'Acabaram os coraçõezinhos', stars: -1,
      body: `<p>${html}</p><p class="muted">Errar aqui é ótimo: é melhor que errar na prova! Tente de novo no mesmo mapa ou veja a resolução passo a passo.</p>`,
      actions: [{ label: 'Tentar de novo', primary: true, fn: resetGame }, { label: 'Ver resolução', fn: solve }, { label: 'Novo mapa', fn: newMap }]
    }), 500);
  }
}

function award(id, list) { if (!store.badges.includes(id)) { store.badges.push(id); list.push(BADGES.find(b => b.id === id).name); } }

function finish() {
  if (S.over && !S.auto) return;
  S.over = true; S.busy = false;
  const stars = S.auto ? 0 : Math.max(1, 3 - S.mistakes), got = [];
  store.stars += stars;
  if (!S.auto) {
    award('first', got);
    if (S.level === 'gigante') award('giant', got);
    if (S.mistakes === 0 && (S.level === 'dificil' || S.level === 'gigante')) award(S.mode, got);
    confetti();
  }
  save(); renderAll(); renderBadges();
  const nextIdx = LEVEL_ORDER.indexOf(S.level) + 1;
  const actions = [{ label: 'Novo mapa', primary: true, fn: newMap }];
  if (nextIdx < LEVEL_ORDER.length) actions.push({ label: `Ir para ${LEVELS[LEVEL_ORDER[nextIdx]].name}`, fn: () => { S.level = LEVEL_ORDER[nextIdx]; newMap(); } });
  actions.push({ label: 'Olhar o mapa', fn: () => {} });
  showModal({
    title: S.auto ? 'Resolução completa' : pick(['Entregas feitas!', 'Que orgulho!', 'Mandou muito bem!']),
    stars: S.auto ? -1 : stars,
    body: M().summary() + (got.length ? `<p><b>Nova medalha:</b> ${got.join(', ')} 🎀</p>` : '') + (S.auto ? '<p class="muted">Resoluções automáticas não dão estrelas. Tente um mapa novo sozinha!</p>' : ''),
    actions
  });
}

function showModal({ title, stars, body, actions }) {
  $('#modalTitle').textContent = title;
  $('#modalStars').innerHTML = stars < 0 ? '' : [0, 1, 2].map(i => `<svg class="${i < stars ? 'on' : ''}"><use href="#i-star"/></svg>`).join('');
  $('#modalBody').innerHTML = body;
  const box = $('#modalActions'); box.innerHTML = '';
  actions.forEach(a => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn' + (a.primary ? ' primary' : ''); b.textContent = a.label;
    b.onclick = () => { closeModal(); a.fn(); };
    box.appendChild(b);
  });
  $('#modal').hidden = false;
  box.querySelector('button')?.focus();
}
function closeModal() { $('#modal').hidden = true; }

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = $('#confetti');
  for (let i = 0; i < 50; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = pick(PALETTE);
    c.style.animationDelay = Math.random() * .6 + 's';
    c.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
    box.appendChild(c);
  }
  setTimeout(() => { box.innerHTML = ''; }, 3600);
}
/* =========================================================
   Fluxo
   ========================================================= */
function newMap() {
  S.g = genGraph(S.mode, LEVELS[S.level]);
  resetGame();
}

function resetGame() {
  S.run++; closeModal();
  S.game = M().start();
  S.hearts = 3; S.mistakes = 0; S.auto = false; S.busy = false; S.over = false;
  setupSvg(); renderAll(); renderBadges();
  msg(M().intro, 'info');
}

async function solve() {
  if (S.busy) return;
  closeModal();
  const run = ++S.run, m = M();
  S.over = false; S.auto = true; S.busy = true;
  if (m.solve) {
    const ok = await m.solve(run);
    if (!ok || run !== S.run) return;
  } else {
    if (S.mode === 'bfs' || S.mode === 'dfs') {
      if (m.isDone()) { S.busy = false; return finish(); }
    }
    while (!m.isDone()) {
      const id = m.step(); renderAll(); fx(id, '✨');
      if (S.mode !== 'scc') msg('Resolvendo… ' + (S.mode === 'dfs' && S.game.ev[S.game.i - 1].t === 'back' ? `↩ backtrack para ${L(id)}` : `visitando ${L(id)}`), 'hint');
      await sleep(S.g.nodes.length > 14 ? 380 : 560);
      if (run !== S.run) return;
    }
  }
  S.busy = false;
  msg('Resolução completa! Confira o resumo e depois tente um mapa novo sozinha.', 'hint');
  finish();
}

/* ---------- eventos ---------- */
document.querySelectorAll('.modes button').forEach(b => b.addEventListener('click', () => { S.mode = b.dataset.mode; newMap(); }));
document.querySelectorAll('[data-level]').forEach(b => b.addEventListener('click', () => { S.level = b.dataset.level; newMap(); }));
$('#btnNew').addEventListener('click', newMap);
$('#btnReset').addEventListener('click', () => { if (S.g) resetGame(); });
$('#btnHint').addEventListener('click', () => { if (!S.over && !S.busy) msg(M().explain(), 'hint'); });
$('#btnSolve').addEventListener('click', solve);
$('#btnBack').addEventListener('click', () => { if (!S.busy && !S.over && S.mode === 'dfs') DFS.onBack(); });
$('#btnVerify').addEventListener('click', () => SCC.verify());
$('#btnSkin').addEventListener('click', () => {
  store.skin = store.skin === 'rosa' ? 'lilas' : 'rosa';
  document.body.dataset.skin = store.skin; save(); renderControls();
});
const houseAct = e => {
  const h = e.target.closest('.house');
  if (!h || S.busy || S.over) return;
  M().onHouse(+h.dataset.id);
};
$('#houses').addEventListener('click', houseAct);
$('#houses').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); houseAct(e); } });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

$('#palette').innerHTML = PALETTE.map((c, i) => `<button type="button" class="sw" data-c="${i}" style="background:${c}" aria-label="Cor ${i + 1}">${i + 1}</button>`).join('') + '<button type="button" class="sw erase" data-c="-1" aria-label="Borracha">apaga</button>';
$('#palette').addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; S.paintSel = +b.dataset.c; renderControls(); });

document.body.dataset.skin = store.skin;
newMap();
}