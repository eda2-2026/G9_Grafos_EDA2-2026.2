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
}