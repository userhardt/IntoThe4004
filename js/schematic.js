// =====================================================================
//  Esquema elétrico: vista 2D do circuito inteiro desenhada como um
//  esquema de eletrônica. Dois níveis:
//    - Transistores: cada dispositivo da netlist vira um símbolo (pMOS,
//      resistor de carga, capacitor de bootstrap), com VDD/VSS como
//      símbolos de alimentação.
//    - Portas lógicas: as portas reconhecidas (carga + transistores até
//      VSS) viram NOT / NAND / NOR / AOI / OAI / TRI; o resto continua como transistor.
//  Cada símbolo fica perto da sua posição física na pastilha (um passo de
//  relaxação só afasta os que se sobrepõem) e os fios seguem a netlist:
//  árvore geradora mínima de cada nó, com traçado ortogonal.
// =====================================================================
import { BLOCKS, CHIP } from './data4004.js';
import { tr } from './i18n.js';

const U = 8;          // unidade dos símbolos (µm na cena)
const STUB = 0.8 * U; // saída reta de cada pino antes do fio
const BIG = 28;       // nós com mais pinos viram rótulos (sinais globais), salvo "todos os fios"
const DIRV = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };

const THEMES = {
  paper: {
    bg: '#f7f5ee', grid: 'rgba(40,60,110,0.07)', die: 'rgba(60,60,80,0.45)', sym: '#1b2130', wire: '#1f5fb8', power: '#a8352a',
    flag: '#7a4fb5', text: '#2a3142', muted: '#6b7385', sel: '#f0a000', g: '#ef5a1c', t: '#0aa2c0', n: '#f0a000', hover: '#ff2d95', blockA: 0.08,
  },
  dark: {
    bg: '#0a0e16', grid: 'rgba(255,255,255,0.045)', die: 'rgba(200,210,230,0.3)', sym: '#dde3ee', wire: '#5f9dff', power: '#ff8a70',
    flag: '#c39bff', text: '#cdd5e3', muted: '#7d879a', sel: '#ffd34d', g: '#ff6a3d', t: '#3dd6ff', n: '#ffd34d', hover: '#ff5fb0', blockA: 0.1,
  },
};
const hexA = (hex, a) => { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
export const letter = (i) => (i < 26 ? String.fromCharCode(65 + i) : `I${i}`);

// ------------------------------------------------------------------
//  Função lógica de uma porta reconhecida: entradas (A, B, C…), expressão e nome. É o que a tela
//  mostra, e tools/test.mjs compara a expressão com a simulação da netlist.
// ------------------------------------------------------------------
export function gateLogic({ devices: DEV, VDD, VSS }, c) {
  // pull-up com porta acionada (bootstrap / driver): a porta dele também é uma entrada da célula
  const pu = [...new Set(c.devices.map((id) => DEV[id]).filter((d) => (d.kind === 'pull-up' || d.kind === 'bootstrap') && d.gate !== VDD && d.gate !== VSS).map((d) => d.gate))];
  const inputs = [];
  const visit = (bs) => { for (const b of bs) { const n = DEV[b.id].gate; if (!inputs.includes(n)) inputs.push(n); if (b.next) visit(b.next); } };
  visit(c.branches);
  // ramos em paralelo somam (OU); transistores em série multiplicam (E)
  const termsOf = (bs) => [...new Set(bs.map((b) => {
    const g = letter(inputs.indexOf(DEV[b.id].gate));
    if (!b.next) return g;
    const t = termsOf(b.next);
    return t.length === 1 ? `${g}·${t[0]}` : `${g}·(${t.join('+')})`;
  }))];
  const terms = termsOf(c.branches), tri = c.form === 'TRI';
  // driver de três estados: não há expressão única, só o que leva a saída a cada lado
  const puLetters = tri ? pu.map((n, j) => letter(inputs.length + j)) : [];
  const expr = tri ? `${terms.join(' + ')} → VSS · ${puLetters.join(' + ')} → VDD` : c.form === 'NOT' ? `¬${terms[0]}` : `¬(${terms.join(' + ')})`;
  return { cell: c, inputs, pu, puLetters, sym: c.form === 'OAI' ? 'aoi' : c.form.toLowerCase(), expr, name: /^N(OR|AND)$/.test(c.form) ? c.form + inputs.length : c.form };
}

export function createSchematic(M, api) {
  const { nets: NETS, devices: DEV, cells: CELLS, pads: PADS, VDD, VSS } = M;
  const isPower = (n) => n === VDD || n === VSS;
  const HX = CHIP.dieW / 2, HZ = CHIP.dieH / 2;
  const midX = (r) => (r[0] + r[2]) / 2, midY = (r) => (r[1] + r[3]) / 2;

  const LOGIC = CELLS.map((c) => gateLogic(M, c));

  // ------------------------------------------------------------------
  //  Itens (símbolos) e pinos
  // ------------------------------------------------------------------
  function devItem(d) {
    const it = { t: 'dev', d, x: midX(d.rect), y: midY(d.rect), hw: 2 * U, hh: 2 * U, pins: [] };
    const pin = (net, dx, dy, dir, role) => { if (net >= 0) it.pins.push({ it, net, dx, dy, dir, role, x: 0, y: 0 }); };
    const rank = (n) => (n === VDD ? 0 : n === VSS ? 2 : 1);
    const ord = d.terms.map((t) => t.net).sort((a, b) => rank(a) - rank(b)); // VDD em cima, VSS embaixo
    if (d.kind === 'capacitor') {
      it.sym = 'cap'; it.hw = 1.2 * U;
      pin(d.gate, 0, -2 * U, 'U', 'g');
      if (ord.length) pin(ord[0], 0, 2 * U, 'D', 't');
    } else if (d.kind === 'carga' && ord.length === 2) {
      it.sym = 'res'; it.hw = 1.2 * U;
      pin(ord[0], 0, -2 * U, 'U', 't');
      pin(ord[1], 0, 2 * U, 'D', 't');
    } else {
      it.sym = 'pmos';
      pin(d.gate, -2 * U, 0, 'L', 'g');
      if (ord.length) pin(ord[0], U, -2 * U, 'U', 't');
      if (ord.length > 1) pin(ord[ord.length - 1], U, 2 * U, 'D', 't');
      for (let i = 1; i < ord.length - 1; i++) pin(ord[i], 2 * U, (i - 1) * 0.8 * U, 'R', 't');
    }
    return it;
  }
  function cellItem(lg) {
    const c = lg.cell, k = Math.max(1, lg.inputs.length);
    const H = Math.max(2.4 * U, k * 1.6 * U);
    const it = { t: 'cell', c, lg, x: midX(c.rect), y: midY(c.rect), hw: 2.6 * U, hh: H / 2, H, pins: [] };
    lg.inputs.forEach((n, i) => it.pins.push({ it, net: n, dx: -2.6 * U, dy: (i - (k - 1) / 2) * 1.6 * U, dir: 'L', role: 'g', letter: letter(i) }));
    it.pins.push({ it, net: c.out, dx: 2.6 * U, dy: 0, dir: 'R', role: 't' });
    if (lg.pu.length) {
      it.hh = H / 2 + 0.9 * U;
      lg.pu.forEach((n, j) => it.pins.push({ it, net: n, dx: (j - (lg.pu.length - 1) / 2) * 1.2 * U - 0.3 * U, dy: -H / 2 - 0.9 * U, dir: 'U', role: 'g', pu: true, letter: lg.puLetters[j] }));
    }
    return it;
  }
  const PAD_S = 28;
  function padItem(p) {
    const d = [['R', p.x + HX], ['L', HX - p.x], ['D', p.z + HZ], ['U', HZ - p.z]].sort((a, b) => a[1] - b[1])[0][0];
    const [ux, uy] = DIRV[d];
    const it = { t: 'pad', p, x: p.x, y: p.z, hw: PAD_S + 10, hh: PAD_S + 10, fixed: true, pins: [] };
    it.pins.push({ it, net: p.net, dx: ux * (PAD_S + 10), dy: uy * (PAD_S + 10), dir: d, role: 't' });
    return it;
  }

  // afasta símbolos sobrepostos, com mola fraca de volta à posição física
  function relax(items) {
    const C = 40, GAP = 3, N = items.length;
    for (const it of items) { it.x0 = it.x; it.y0 = it.y; }
    const stamp = new Int32Array(N).fill(-1);
    for (let iter = 0; iter < 250; iter++) {
      const g = new Map();
      items.forEach((it, i) => {
        for (let a = Math.floor((it.x - it.hw) / C); a <= Math.floor((it.x + it.hw) / C); a++)
          for (let b = Math.floor((it.y - it.hh) / C); b <= Math.floor((it.y + it.hh) / C); b++) {
            const key = a * 4096 + b;
            let l = g.get(key);
            if (!l) g.set(key, (l = []));
            l.push(i);
          }
      });
      let moved = 0;
      for (let i = 0; i < N; i++) {
        const A = items[i];
        const mark = iter * N + i;
        for (let a = Math.floor((A.x - A.hw) / C); a <= Math.floor((A.x + A.hw) / C); a++)
          for (let b = Math.floor((A.y - A.hh) / C); b <= Math.floor((A.y + A.hh) / C); b++) {
            const l = g.get(a * 4096 + b);
            if (!l) continue;
            for (const j of l) {
              if (j <= i || stamp[j] === mark) continue;
              stamp[j] = mark;
              const B = items[j];
              if (A.fixed && B.fixed) continue;
              const dx = B.x - A.x, dy = B.y - A.y;
              const ox = A.hw + B.hw + GAP - Math.abs(dx), oy = A.hh + B.hh + GAP - Math.abs(dy);
              if (ox <= 0 || oy <= 0) continue;
              const wa = A.fixed ? 0 : B.fixed ? 1 : 0.5, wb = 1 - wa;
              if (ox < oy) { const s = dx > 0 ? 1 : dx < 0 ? -1 : (i & 1 ? 1 : -1); A.x -= s * ox * wa; B.x += s * ox * wb; }
              else { const s = dy > 0 ? 1 : dy < 0 ? -1 : (j & 1 ? 1 : -1); A.y -= s * oy * wa; B.y += s * oy * wb; }
              moved++;
            }
          }
      }
      for (const it of items) if (!it.fixed) { const sp = iter < 150 ? 0.02 : 0; it.x += (it.x0 - it.x) * sp; it.y += (it.y0 - it.y) * sp; }
      if (!moved) break;
    }
    for (const it of items) { it.x = Math.round(it.x); it.y = Math.round(it.y); }
  }

  const layouts = {};
  const layout = () => (nbMode && local ? local : globalLayout());
  function globalLayout() {
    if (layouts[level]) return layouts[level];
    const items = [];
    if (level === 'trans') for (const d of DEV) items.push(devItem(d));
    else {
      for (const lg of LOGIC) items.push(cellItem(lg));
      for (const d of DEV) if (d.cell < 0) items.push(devItem(d));
    }
    for (const p of PADS) if (p.net >= 0) items.push(padItem(p));
    relax(items);
    const netPins = new Map(), byDev = new Map(), byCell = new Map(), byPad = new Map();
    for (const it of items) {
      if (it.t === 'dev') byDev.set(it.d.id, it);
      else if (it.t === 'cell') byCell.set(it.c.id, it);
      else byPad.set(it.p, it);
      for (const p of it.pins) {
        p.x = it.x + p.dx; p.y = it.y + p.dy;
        if (!netPins.has(p.net)) netPins.set(p.net, []);
        netPins.get(p.net).push(p);
      }
    }
    return (layouts[level] = { items, netPins, byDev, byCell, byPad, edges: new Map(), base: {} });
  }

  // ------------------------------------------------------------------
  //  Vizinhança: esquema local da seleção, desenhado da esquerda para a
  //  direita: quem aciona as entradas → seleção → quem recebe a saída.
  //  Os fios correm em canais verticais entre as colunas; ligações que
  //  saem da vizinhança viram rótulos com o nome do nó.
  // ------------------------------------------------------------------
  const CAP = 32; // itens no máximo por coluna
  function buildLocal(s) {
    const G = globalLayout();
    if (!s) return null;
    let C = [], inN = [], outN = [], netMode = false, title = '';
    const addU = (arr, n) => { if (n >= 0 && !isPower(n) && !arr.includes(n)) arr.push(n); };
    if (s.type === 'device' || s.type === 'cell') {
      const cellId = s.type === 'cell' ? s.obj.id : G.byDev.has(s.obj.id) ? -1 : s.obj.cell;
      if (cellId >= 0 && G.byCell.has(cellId)) {
        const lg = LOGIC[cellId];
        C = [G.byCell.get(cellId)];
        lg.inputs.forEach((n) => addU(inN, n)); lg.pu.forEach((n) => addU(inN, n));
        addU(outN, lg.cell.out);
        title = `${lg.name} ${lg.expr}`;
      } else if (cellId >= 0) {
        const c = CELLS[cellId];
        C = c.devices.map((id) => G.byDev.get(id)).filter(Boolean);
        const internal = new Set();
        for (const it of C) for (const t of it.d.terms) internal.add(t.net);
        for (const it of C) if (!internal.has(it.d.gate)) addU(inN, it.d.gate);
        addU(outN, c.out);
        title = c.type;
      } else {
        const it = G.byDev.get(s.obj.id);
        if (!it) return null;
        C = [it];
        addU(inN, it.d.gate);
        it.d.terms.forEach((t) => addU(outN, t.net));
        title = `#${it.d.id} ${api.kindName(it.d.kind)}`;
      }
    } else if (s.type === 'net' || s.type === 'pad') {
      const n = s.type === 'net' ? s.id : s.obj.net;
      if (n < 0 || isPower(n)) return null;
      netMode = true; outN = [n];
      title = api.netName(n);
    } else return null;

    const pinsOn = (n) => G.netPins.get(n) || [];
    const isDrv = (q) => q.role === 't';
    const placed = new Set(C), left = [], right = [];
    const put = (col, it) => { if (!placed.has(it)) { placed.add(it); col.push(it); } };
    if (netMode) {
      for (const q of pinsOn(outN[0])) if (isDrv(q)) put(left, q.it);
      for (const q of pinsOn(outN[0])) put(right, q.it);
    } else {
      for (const n of inN) for (const q of pinsOn(n)) if (isDrv(q)) put(left, q.it);
      for (const n of outN) for (const q of pinsOn(n)) if (!isDrv(q)) put(right, q.it); // portas acionadas
      for (const n of outN) for (const q of pinsOn(n)) put(right, q.it);               // vizinhos no mesmo nó
    }
    const cols = { '-1': left.slice(0, CAP), 0: C, 1: right.slice(0, CAP) };
    const omitted = { '-1': Math.max(0, left.length - CAP), 1: Math.max(0, right.length - CAP) };

    // cópias dos itens, empilhadas em cada coluna. Pinos verticais (fonte/dreno, carga, capacitor)
    // ganham espaço extra no vão, para o rótulo do nó não cair sobre o vizinho nem sobre os fios.
    const items = [], colOf = new Map();
    const hasDir = (it, d) => it.pins.some((p) => p.dir === d);
    const gapBetween = (a, b) => 3 * U + (hasDir(a, 'D') ? 2.6 * U : 0) + (hasDir(b, 'U') ? 2.6 * U : 0);
    for (const c of [-1, 0, 1]) {
      const list = cols[c];
      let tot = 0;
      list.forEach((it, i) => { tot += 2 * it.hh + (i ? gapBetween(list[i - 1], it) : 0); });
      let y = -tot / 2;
      list.forEach((src, i) => {
        if (i) y += gapBetween(list[i - 1], src);
        const it = { ...src, src, pins: [] };
        it.pins = src.pins.map((p) => ({ ...p, it }));
        it.y = Math.round(y + src.hh); y += 2 * src.hh;
        colOf.set(it, c);
        items.push(it);
      });
    }
    // nós e canais
    const netPins = new Map();
    for (const it of items) for (const p of it.pins) { if (!netPins.has(p.net)) netPins.set(p.net, []); netPins.get(p.net).push(p); }
    const chanNets = { '-1.5': [], '-0.5': [], 0.5: [], 1.5: [] };
    const netChan = new Map();
    for (const [n, pins] of netPins) {
      if (isPower(n) || pins.length < 2) continue;
      const mean = pins.reduce((a, p) => a + colOf.get(p.it) + (p.dx > 0.1 ? 0.5 : p.dx < -0.1 ? -0.5 : 0), 0) / pins.length;
      const ch = Math.max(-1.5, Math.min(1.5, Math.round(mean - 0.5) + 0.5));
      netChan.set(n, ch);
      chanNets[ch].push(n);
    }
    // ordena as trilhas de cada canal pela altura média dos pinos (menos cruzamentos)
    const meanY = (n) => netPins.get(n).reduce((a, p) => a + p.it.y + p.dy, 0) / netPins.get(n).length;
    for (const k in chanNets) chanNets[k].sort((a, b) => meanY(a) - meanY(b));
    const TRK = 1.5 * U;
    // largura mínima de coluna: deixa espaço para o título dela (desenhado em tamanho de tela)
    const colW = (c) => (cols[c].length ? Math.max(12 * U, cols[c].reduce((a, it) => Math.max(a, 2 * it.hw), 0)) : 0);
    const chanW = (k) => (chanNets[k].length + 1) * TRK + 3 * U;
    const xs = {};
    let x = 0;
    for (const [kind, key] of [['ch', '-1.5'], ['col', -1], ['ch', '-0.5'], ['col', 0], ['ch', '0.5'], ['col', 1], ['ch', '1.5']]) {
      const w = kind === 'ch' ? chanW(key) : colW(key);
      xs[`${kind}${key}`] = x + (kind === 'col' ? w / 2 : 1.5 * U);
      x += w;
    }
    const shift = xs.col0;
    for (const it of items) {
      it.x = Math.round(xs[`col${colOf.get(it)}`] - shift);
      for (const p of it.pins) { p.x = it.x + p.dx; p.y = it.y + p.dy; }
    }
    const L = { local: true, items, netPins, byDev: new Map(), byCell: new Map(), byPad: new Map(), edges: new Map(), base: {}, trunks: [], texts: [], title };
    for (const it of items) {
      if (it.t === 'dev') L.byDev.set(it.d.id, it);
      else if (it.t === 'cell') L.byCell.set(it.c.id, it);
      else L.byPad.set(it.p, it);
    }
    // fios: cada pino sai reto até a trilha do canal; a trilha liga todos na vertical. Um pino
    // virado para o lado oposto ao da trilha (ex.: saída à direita, trilha à esquerda) contorna o
    // próprio símbolo por cima ou por baixo, em vez de atravessá-lo.
    for (const [n, ch] of netChan) {
      const pins = netPins.get(n);
      const tx = Math.round(xs[`ch${ch}`] - shift + (chanNets[ch].indexOf(n) + 1) * TRK);
      const segs = [], dotPts = [];
      const yMean = meanY(n);
      let y0 = Infinity, y1 = -Infinity;
      const joins = pins.map((p) => {
        const [sx, sy] = stubPt(p);
        const away = (p.dir === 'R' && tx < p.x) || (p.dir === 'L' && tx > p.x);
        const yb = away ? Math.round(p.it.y + (yMean >= p.it.y ? 1 : -1) * (p.it.hh + 1.2 * U)) : sy;
        y0 = Math.min(y0, yb); y1 = Math.max(y1, yb);
        return [sx, sy, yb];
      });
      pins.forEach((p, i) => { const [sx, sy, yb] = joins[i]; segs.push(p.x, p.y, sx, sy, sx, yb, tx, yb, tx, yb); });
      segs.push(tx, y0, tx, y0, tx, y0, tx, y1, tx, y1);
      for (const [, , yb] of joins) if (yb > y0 + 0.5 && yb < y1 - 0.5) dotPts.push(tx, yb);
      const box = [Math.min(tx, ...pins.map((p) => p.x)), y0, Math.max(tx, ...pins.map((p) => p.x)), y1];
      L.edges.set(n, { pins, segs, deg: new Uint16Array(pins.length), dotPts, box });
      L.trunks.push({ x: tx, y: y0, net: n });
    }
    // títulos das colunas e avisos
    let top = 0, bottom = 0;
    for (const it of items) { top = Math.min(top, it.y - it.hh); bottom = Math.max(bottom, it.y + it.hh); }
    const heads = netMode ? { '-1': tr('Acionam o nó'), 1: tr('Recebem o nó') } : { '-1': tr('Acionam as entradas'), 0: tr('Seleção'), 1: tr('Ligados à saída') };
    const shorts = netMode ? { '-1': tr('Acionam'), 1: tr('Recebem') } : { '-1': tr('Entradas'), 0: tr('Seleção'), 1: tr('Saída') };
    for (const c of [-1, 0, 1]) {
      if (!heads[c] || (!cols[c].length && c !== 0)) continue;
      L.texts.push({ x: xs[`col${c}`] - shift, y: top - 6 * U, text: heads[c], short: shorts[c], head: true });
      if (omitted[c]) L.texts.push({ x: xs[`col${c}`] - shift, y: bottom + 3 * U, text: tr`+${omitted[c]} não mostrados` });
    }
    let bx0 = Infinity, bx1 = -Infinity;
    for (const it of items) { bx0 = Math.min(bx0, it.x - it.hw - 3 * U); bx1 = Math.max(bx1, it.x + it.hw + 3 * U); }
    for (const t of L.trunks) { bx0 = Math.min(bx0, t.x - 2 * U); bx1 = Math.max(bx1, t.x + 2 * U); }
    if (!items.length) { bx0 = -100; bx1 = 100; }
    L.bounds = [bx0 - 8 * U, top - 9.5 * U, bx1 + 8 * U, bottom + 6 * U];
    L.counts = { left: left.length, right: right.length };
    L.netMode = netMode;
    return L;
  }

  // ------------------------------------------------------------------
  //  Fios: árvore geradora mínima (Prim, distância Manhattan) por nó
  // ------------------------------------------------------------------
  const stubPt = (q) => { const [ux, uy] = DIRV[q.dir]; return [q.x + ux * STUB, q.y + uy * STUB]; };
  function netEdges(L, net) {
    let e = L.edges.get(net);
    if (e) return e;
    const pins = L.netPins.get(net) || [];
    const n = pins.length, segs = [], deg = new Uint16Array(n);
    const box = [1e9, 1e9, -1e9, -1e9];
    if (n >= 2) {
      const inT = new Uint8Array(n), best = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1);
      best[0] = 0;
      for (let s = 0; s < n; s++) {
        let u = -1;
        for (let i = 0; i < n; i++) if (!inT[i] && (u < 0 || best[i] < best[u])) u = i;
        inT[u] = 1;
        if (from[u] >= 0) {
          const a = pins[from[u]], b = pins[u];
          const [ax, ay] = stubPt(a), [bx, by] = stubPt(b);
          const h = a.dir === 'L' || a.dir === 'R';
          segs.push(a.x, a.y, ax, ay, h ? bx : ax, h ? ay : by, bx, by, b.x, b.y);
          deg[u]++; deg[from[u]]++;
        }
        for (let i = 0; i < n; i++) if (!inT[i]) {
          const d = Math.abs(pins[i].x - pins[u].x) + Math.abs(pins[i].y - pins[u].y);
          if (d < best[i]) { best[i] = d; from[i] = u; }
        }
      }
    }
    for (const q of pins) { box[0] = Math.min(box[0], q.x); box[1] = Math.min(box[1], q.y); box[2] = Math.max(box[2], q.x); box[3] = Math.max(box[3], q.y); }
    e = { pins, segs, deg, box };
    L.edges.set(net, e);
    return e;
  }
  function addEdges(p, e) {
    const s = e.segs;
    for (let i = 0; i < s.length; i += 10) { p.moveTo(s[i], s[i + 1]); for (let k = 2; k < 10; k += 2) p.lineTo(s[i + k], s[i + k + 1]); }
  }
  function addDots(p, e) {
    const R = 0.32 * U;
    if (e.dotPts) {
      for (let i = 0; i < e.dotPts.length; i += 2) { p.moveTo(e.dotPts[i] + R, e.dotPts[i + 1]); p.arc(e.dotPts[i], e.dotPts[i + 1], R, 0, Math.PI * 2); }
      return;
    }
    e.pins.forEach((q, i) => { if (e.deg[i] >= 2) { const [x, y] = stubPt(q); p.moveTo(x + R, y); p.arc(x, y, R, 0, Math.PI * 2); } });
  }

  // ------------------------------------------------------------------
  //  Símbolos
  // ------------------------------------------------------------------
  function addSymbol(p, it) {
    const x = it.x, y = it.y;
    const mv = (a, b) => p.moveTo(x + a * U, y + b * U), ln = (a, b) => p.lineTo(x + a * U, y + b * U);
    const circ = (a, b, r) => { p.moveTo(x + (a + r) * U, y + b * U); p.arc(x + a * U, y + b * U, r * U, 0, Math.PI * 2); };
    if (it.t === 'dev') {
      if (it.sym === 'pmos') {
        if (it.pins.some((q) => q.role === 'g')) { mv(-2, 0); ln(-0.94, 0); circ(-0.72, 0, 0.22); } // bolha = pMOS
        mv(-0.5, -1.1); ln(-0.5, 1.1);                                                              // placa da porta
        mv(-0.1, -1.35); ln(-0.1, -0.55); mv(-0.1, -0.25); ln(-0.1, 0.25); mv(-0.1, 0.55); ln(-0.1, 1.35); // canal (enriquecimento)
        mv(-0.1, -0.9); ln(1, -0.9); ln(1, -2);
        mv(-0.1, 0.9); ln(1, 0.9); ln(1, 2);
        for (const q of it.pins) if (q.dir === 'R') { mv(-0.1, q.dy / U); ln(2, q.dy / U); }
      } else if (it.sym === 'res') {
        mv(0, -2); ln(0, -1.4);
        for (let i = 0; i < 6; i++) ln(i % 2 ? -0.55 : 0.55, -1.4 + (i + 0.5) * (2.8 / 6));
        ln(0, 1.4); ln(0, 2);
      } else {
        mv(0, -2); ln(0, -0.3); mv(-1, -0.3); ln(1, -0.3);
        mv(-1, 0.3); ln(1, 0.3); mv(0, 0.3); ln(0, 2);
      }
    } else if (it.t === 'cell') {
      const h2 = it.H / U / 2, sym = it.lg.sym;
      const backX = (yy) => { const t = (yy + h2) / (2 * h2); return -1.6 + 2 * t * (1 - t) * 0.7; };
      for (const q of it.pins) {
        if (q.dir === 'L') { const yy = q.dy / U; mv(-2.6, yy); ln(sym === 'nor' ? backX(yy) : -1.6, yy); }
        else if (q.pu) { mv(q.dx / U, -h2); ln(q.dx / U, q.dy / U); }
      }
      if (sym === 'tri') { mv(1.0, 0); ln(2.6, 0); } // sem a bolha: o driver não é uma função que inverte
      else { mv(1.5, 0); ln(2.6, 0); circ(1.25, 0, 0.25); }
      if (sym === 'not') { mv(-1.6, -1.2); ln(1.0, 0); ln(-1.6, 1.2); p.closePath(); }
      else if (sym === 'nor') {
        mv(-1.6, -h2);
        p.quadraticCurveTo(x - 0.9 * U, y, x - 1.6 * U, y + h2 * U);
        p.quadraticCurveTo(x + 0.3 * U, y + h2 * U, x + 1.0 * U, y);
        p.quadraticCurveTo(x + 0.3 * U, y - h2 * U, x - 1.6 * U, y - h2 * U);
      } else if (sym === 'nand') {
        mv(-1.6, -h2); ln(-0.2, -h2);
        p.quadraticCurveTo(x + 1.0 * U, y - h2 * U, x + 1.0 * U, y);
        p.quadraticCurveTo(x + 1.0 * U, y + h2 * U, x - 0.2 * U, y + h2 * U);
        ln(-1.6, h2); p.closePath();
      } else { mv(-1.6, -h2); ln(1.0, -h2); ln(1.0, h2); ln(-1.6, h2); p.closePath(); }
    } else {
      const s = PAD_S, q = it.pins[0], [ux, uy] = DIRV[q.dir];
      p.rect(x - s, y - s, 2 * s, 2 * s);
      p.rect(x - s * 0.62, y - s * 0.62, s * 1.24, s * 1.24);
      p.moveTo(x + ux * s, y + uy * s); p.lineTo(q.x, q.y);
    }
  }
  // VDD: barra; VSS: símbolo de terra (VSS é o "G" gravado no metal)
  function addPower(p, q) {
    const [ux, uy] = DIRV[q.dir], px = -uy, py = ux;
    const ex = q.x + ux * 0.9 * U, ey = q.y + uy * 0.9 * U;
    p.moveTo(q.x, q.y); p.lineTo(ex, ey);
    if (q.net === VDD) { const w = 0.9 * U; p.moveTo(ex - px * w, ey - py * w); p.lineTo(ex + px * w, ey + py * w); }
    else for (let i = 0; i < 3; i++) {
      const w = (0.9 - 0.3 * i) * U, ox = ex + ux * i * 0.3 * U, oy = ey + uy * i * 0.3 * U;
      p.moveTo(ox - px * w, oy - py * w); p.lineTo(ox + px * w, oy + py * w);
    }
  }
  function addFlag(p, q) {
    const [ux, uy] = DIRV[q.dir], R = 0.3 * U;
    const ex = q.x + ux * 1.1 * U, ey = q.y + uy * 1.1 * U;
    p.moveTo(q.x, q.y); p.lineTo(ex - ux * R, ey - uy * R);
    p.moveTo(ex + R, ey); p.arc(ex, ey, R, 0, Math.PI * 2);
  }

  function buildBase(L) {
    const key = showAll ? 'all' : 'some';
    if (L.base[key]) return L.base[key];
    const sym = new Path2D(), wires = new Path2D(), dots = new Path2D(), pow = new Path2D(), flag = new Path2D(), flags = [];
    for (const it of L.items) addSymbol(sym, it);
    for (const [net, pins] of L.netPins) {
      if (isPower(net)) { for (const q of pins) addPower(pow, q); continue; }
      if (pins.length < 2) { for (const q of pins) { addFlag(flag, q); flags.push(q); } continue; }
      if (pins.length > BIG && !showAll && !L.local) { for (const q of pins) { addFlag(flag, q); flags.push(q); } continue; }
      const e = netEdges(L, net);
      addEdges(wires, e); addDots(dots, e);
    }
    return (L.base[key] = { sym, wires, dots, pow, flag, flags });
  }

  // ------------------------------------------------------------------
  //  Estado, DOM
  // ------------------------------------------------------------------
  const root = document.getElementById('schematic');
  const canvas = document.getElementById('schcanvas');
  const ctx = canvas.getContext('2d');
  const tip = document.getElementById('schtip');
  let level = 'trans', showAll = false, focus = false, theme = 'paper', visible = false, nbMode = false, local = null;
  const view = { x: 0, y: 0, k: 0.3 };
  let anim = null, raf = 0, sel = null, hl = { active: false }, hov = null, hovPath = null;

  const invalidate = () => { if (!raf && visible) raf = requestAnimationFrame(render); };
  // área livre do canvas: descontada a barra de ferramentas, os painéis laterais e, em tela
  // estreita, o painel de informação como folha na parte de baixo
  const box = (id) => { const r = document.getElementById(id)?.getBoundingClientRect(); return r && r.width && r.height ? r : null; };
  function insets() {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const l = box('left'), r = box('right'), bar = box('schbar');
    let left = 0, right = 0, bottom = 12;
    const top = bar ? bar.bottom + 10 : 100;
    if (r && r.width > W * 0.6) bottom = Math.max(12, H - r.top + 8);
    else {
      if (l && l.right < W * 0.5) left = l.right + 8; // painel de navegação por cima de tudo (tela estreita) não conta
      if (r) right = W - r.left + 8;
    }
    return { W, H, left, right, top, bottom, cx: (left + W - right) / 2, cy: (top + H - bottom) / 2, vw: Math.max(200, W - left - right), vh: Math.max(160, H - top - bottom) };
  }
  let IN = null;
  const toScreen = (x, y) => [IN.cx + (x - view.x) * view.k, IN.cy + (y - view.y) * view.k];
  const toWorld = (sx, sy) => [view.x + (sx - IN.cx) / view.k, view.y + (sy - IN.cy) / view.k];

  // ------------------------------------------------------------------
  //  Destaques da seleção
  // ------------------------------------------------------------------
  function buildHighlight() {
    const L = layout();
    hl = { active: false, roles: new Map(), region: null };
    const s = sel;
    if (!s) return;
    const selItems = [];
    const role = (n, r) => { if (n >= 0 && !hl.roles.has(n)) hl.roles.set(n, r); };
    let powNet = -1;
    if (s.type === 'device') {
      const d = s.obj;
      const it = L.byDev.get(d.id) || (d.cell >= 0 ? L.byCell.get(d.cell) : null);
      if (it) selItems.push(it);
      role(d.gate, 'g');
      d.terms.forEach((t) => role(t.net, 't'));
    } else if (s.type === 'cell') {
      const c = s.obj;
      if (L.byCell.has(c.id)) selItems.push(L.byCell.get(c.id));
      else for (const id of c.devices) if (L.byDev.has(id)) selItems.push(L.byDev.get(id));
      role(c.out, 't');
      LOGIC[c.id].inputs.forEach((n) => role(n, 'g'));
      LOGIC[c.id].pu.forEach((n) => role(n, 'g'));
    } else if (s.type === 'net') {
      if (isPower(s.id)) powNet = s.id; else role(s.id, 'n');
    } else if (s.type === 'pad') {
      const it = L.byPad.get(s.obj);
      if (it) selItems.push(it);
      if (isPower(s.obj.net)) powNet = s.obj.net; else role(s.obj.net, 'n');
    } else if (s.type === 'block') hl.region = s.obj.rects;
    else if (s.type === 'row' || s.type === 'mark') hl.region = [s.rect];
    for (const n of [...hl.roles.keys()]) if (isPower(n)) hl.roles.delete(n);

    const related = new Set(selItems);
    hl.nets = [];
    for (const [n, r] of hl.roles) {
      const e = netEdges(L, n);
      const path = new Path2D(), dots = new Path2D();
      addEdges(path, e); addDots(dots, e);
      hl.nets.push({ n, r, path, dots, pins: e.pins });
      for (const q of e.pins) related.add(q.it);
    }
    if (powNet >= 0) {
      hl.pow = new Path2D();
      for (const q of L.netPins.get(powNet) || []) addPower(hl.pow, q);
    }
    hl.related = new Path2D();
    hl.relPow = new Path2D();
    for (const it of related) {
      addSymbol(hl.related, it);
      for (const q of it.pins) if (isPower(q.net)) addPower(hl.relPow, q);
    }
    hl.sel = new Path2D();
    for (const it of selItems) addSymbol(hl.sel, it);
    hl.selItems = selItems;
    hl.active = selItems.length > 0 || hl.roles.size > 0 || powNet >= 0;
  }

  // ------------------------------------------------------------------
  //  Desenho
  // ------------------------------------------------------------------
  function render(now = performance.now()) {
    raf = 0;
    if (!visible) return;
    if (anim) {
      const u = Math.min(1, (now - anim.t0) / anim.dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      view.x = anim.x0 + (anim.x1 - anim.x0) * e;
      view.y = anim.y0 + (anim.y1 - anim.y0) * e;
      view.k = Math.exp(Math.log(anim.k0) + (Math.log(anim.k1) - Math.log(anim.k0)) * e);
      if (u >= 1) anim = null;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    IN = insets();
    const T = THEMES[theme], k = view.k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, W, H);

    // grade milimetrada
    const raw = 26 / k, pw = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 5, 10].map((m) => m * pw).find((v) => v >= raw);
    const [wx0, wy0] = toWorld(0, 0), [wx1, wy1] = toWorld(W, H);
    ctx.strokeStyle = T.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = Math.ceil(wx0 / step) * step; gx <= wx1; gx += step) { const sx = Math.round(toScreen(gx, 0)[0]) + 0.5; ctx.moveTo(sx, 0); ctx.lineTo(sx, H); }
    for (let gy = Math.ceil(wy0 / step) * step; gy <= wy1; gy += step) { const sy = Math.round(toScreen(0, gy)[1]) + 0.5; ctx.moveTo(0, sy); ctx.lineTo(W, sy); }
    ctx.stroke();

    // mundo
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (IN.cx - view.x * k), dpr * (IN.cy - view.y * k));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.lineWidth = 1.5 / k; ctx.strokeStyle = T.die;
    ctx.setLineDash([10 / k, 6 / k]);
    const isLocal = nbMode && local;
    if (!isLocal) ctx.strokeRect(-HX, -HZ, 2 * HX, 2 * HZ);
    if (!isLocal) for (const b of BLOCKS) {
      ctx.fillStyle = hexA(b.color, T.blockA); ctx.strokeStyle = hexA(b.color, 0.55);
      for (const r of b.rects) { ctx.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); ctx.strokeRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); }
    }
    ctx.setLineDash([]);

    const L = layout(), B = buildBase(L);
    const dim = hl.active ? (focus ? 0.08 : 0.35) : 1;
    ctx.globalAlpha = dim;
    ctx.lineWidth = 1 / k; ctx.strokeStyle = T.wire; ctx.fillStyle = T.wire;
    ctx.stroke(B.wires); ctx.fill(B.dots);
    ctx.strokeStyle = T.flag; ctx.stroke(B.flag);
    ctx.lineWidth = 1.2 / k; ctx.strokeStyle = T.power; ctx.stroke(B.pow);
    ctx.lineWidth = 1.3 / k; ctx.strokeStyle = T.sym; ctx.stroke(B.sym);
    ctx.globalAlpha = 1;

    if (hl.active) {
      if (dim < 1) {
        ctx.lineWidth = 1.3 / k; ctx.strokeStyle = T.sym; ctx.stroke(hl.related);
        ctx.lineWidth = 1.2 / k; ctx.strokeStyle = T.power; ctx.stroke(hl.relPow);
      }
      for (const h of hl.nets) {
        ctx.lineWidth = 2.4 / k; ctx.strokeStyle = T[h.r]; ctx.fillStyle = T[h.r];
        ctx.stroke(h.path); ctx.fill(h.dots);
      }
      if (hl.pow) { ctx.lineWidth = 2.2 / k; ctx.strokeStyle = T.sel; ctx.stroke(hl.pow); }
      ctx.lineWidth = 2.8 / k; ctx.strokeStyle = T.sel; ctx.stroke(hl.sel);
    }
    if (hl.region) {
      ctx.lineWidth = 2.5 / k; ctx.strokeStyle = T.sel;
      for (const r of hl.region) ctx.strokeRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
    }
    if (hovPath) { ctx.lineWidth = 2 / k; ctx.strokeStyle = T.hover; ctx.stroke(hovPath); }

    // textos (espaço de tela)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawTexts(L, B, T, k, W, H);
    if (anim) invalidate();
  }

  function drawTexts(L, B, T, k, W, H) {
    const vis = (x, y, m = 0) => { const [sx, sy] = toScreen(x, y); return sx > -m && sx < W + m && sy > -m && sy < H + m ? [sx, sy] : null; };
    ctx.textBaseline = 'middle';
    // vizinhança: títulos das colunas e nome do nó no topo de cada trilha
    if (L.local) {
      ctx.textAlign = 'center';
      // os títulos têm tamanho de tela e as colunas, tamanho de mundo: com pouco zoom, o título
      // encolhe, passa para a forma curta e, no limite, some, mas nunca encosta no vizinho
      const headX = L.texts.filter((t) => t.head).map((t) => toScreen(t.x, t.y)[0]);
      const room = (sx) => headX.reduce((a, hx) => (hx === sx ? a : Math.min(a, Math.abs(hx - sx))), Infinity) - 14;
      for (const t of L.texts) {
        const s = vis(t.x, t.y, 200);
        if (!s) continue;
        if (!t.head) {
          ctx.font = 'italic 11px "Segoe UI", sans-serif'; ctx.fillStyle = T.muted;
          ctx.fillText(t.text, s[0], s[1]);
          continue;
        }
        const max = room(s[0]);
        let text = t.text, size = 12.5;
        ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
        let w = ctx.measureText(text).width;
        if (w > max) { size = Math.max(9, size * max / w); ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`; w = ctx.measureText(text).width; }
        if (w > max) { text = t.short; size = 12.5; ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`; w = ctx.measureText(text).width; }
        if (w > max) { size = size * max / w; if (size < 8) continue; ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`; }
        ctx.fillStyle = T.text;
        ctx.fillText(text, s[0], s[1]);
      }
      if (k > 0.5) {
        ctx.font = '10px Consolas, monospace';
        for (const t of L.trunks) {
          const s = vis(t.x, t.y, 100);
          if (!s) continue;
          const r = hl.roles?.get(t.net);
          ctx.fillStyle = r ? T[r] : T.wire;
          ctx.save();
          ctx.translate(s[0] + 3, s[1] - 8);
          ctx.rotate(-Math.PI / 2);
          ctx.textAlign = 'left';
          ctx.fillText(api.netShort(t.net), 0, 0);
          ctx.restore();
        }
      }
    }
    // blocos
    if (!L.local && k > 0.08 && k < 1.6) {
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'left';
      for (const b of BLOCKS) {
        const r = b.rects[0], s = vis(r[0], r[1], 200);
        if (!s) continue;
        ctx.fillStyle = theme === 'paper' ? hexA(b.color, 0.95) : b.color;
        ctx.fillText(b.name, s[0] + 5, s[1] + 10);
      }
    }
    // pads
    if (k > 0.1) {
      ctx.font = `600 ${Math.min(14, Math.max(10, 22 * k))}px Consolas, monospace`; ctx.textAlign = 'center'; ctx.fillStyle = T.text;
      for (const it of L.items) if (it.t === 'pad') { const s = vis(it.x, it.y, 40); if (s) ctx.fillText(it.p.pin.n ? `${it.p.pin.name}` : 'G', s[0], s[1]); }
    }
    // rótulos de sinais globais (na vizinhança, que é pequena e espaçada, aparecem mais cedo)
    if (k > 0.9 || (L.local && k > 0.4)) {
      ctx.font = '10.5px Consolas, monospace'; ctx.fillStyle = T.flag;
      for (const q of B.flags) {
        const [ux, uy] = DIRV[q.dir];
        const s = vis(q.x + ux * 1.5 * U, q.y + uy * 1.5 * U, 60);
        if (!s) continue;
        ctx.textAlign = ux < 0 ? 'right' : ux > 0 ? 'left' : 'center';
        ctx.fillText(api.netShort(q.net), s[0], s[1] + uy * 4);
      }
    }
    // alimentação
    if (k > 2.4) {
      ctx.font = '9.5px Consolas, monospace'; ctx.fillStyle = T.power;
      for (const n of [VDD, VSS]) for (const q of L.netPins.get(n) || []) {
        const [ux, uy] = DIRV[q.dir];
        const s = vis(q.x + ux * 1.7 * U, q.y + uy * 1.7 * U, 30);
        if (!s) continue;
        ctx.textAlign = ux < 0 ? 'right' : ux > 0 ? 'left' : 'center';
        ctx.fillText(n === VDD ? 'VDD' : 'VSS', s[0], s[1] + uy * 3);
      }
    }
    // símbolos
    if (k > 0.85 || (L.local && k > 0.4)) {
      for (const it of L.items) {
        if (it.t === 'pad') continue;
        const s = vis(it.x, it.y, 80);
        if (!s) continue;
        if (it.t === 'cell') {
          ctx.font = '600 10.5px "Segoe UI", sans-serif'; ctx.fillStyle = T.muted; ctx.textAlign = 'center';
          ctx.fillText(it.lg.name, s[0] - 0.3 * U * k, s[1] - (it.hh + 0.6 * U) * k);
          if ((it.lg.sym === 'aoi' || it.lg.sym === 'tri') && (k > 1.4 || L.local)) { ctx.font = '10px Consolas, monospace'; ctx.fillStyle = T.text; ctx.fillText(it.lg.expr, s[0] - 0.3 * U * k, s[1] + (it.hh + 0.7 * U) * k); }
          // letra de cada entrada junto do pino, para ler a expressão (A, B, C…) no desenho
          if (k > 2.2 || (L.local && 1.6 * U * k >= 10)) {
            ctx.font = '9.5px Consolas, monospace'; ctx.fillStyle = T.muted; ctx.textAlign = 'left';
            for (const q of it.pins) if (q.letter) ctx.fillText(q.letter, s[0] + (q.dx + (q.pu ? 0.15 : 0.95) * U) * k, s[1] + (q.pu ? 0.6 * U - it.H / 2 : q.dy) * k);
          }
        } else if (k > 1.9) {
          ctx.font = '9.5px Consolas, monospace'; ctx.fillStyle = T.muted; ctx.textAlign = 'left';
          ctx.fillText(`#${it.d.id}`, s[0] + 1.25 * U * k, s[1]);
        }
      }
    }
    // nomes dos nós junto dos pinos
    if (k > 3.4) {
      ctx.font = '9px Consolas, monospace'; ctx.fillStyle = T.wire;
      for (const it of L.items) {
        if (!vis(it.x, it.y, 120)) continue;
        for (const q of it.pins) {
          if (isPower(q.net)) continue;
          const [x, y] = stubPt(q), s = toScreen(x, y);
          const [ux, uy] = DIRV[q.dir];
          ctx.textAlign = ux < 0 ? 'right' : 'left';
          ctx.fillText(api.netShort(q.net), s[0] + (ux < 0 ? -3 : 3), s[1] + (uy ? uy * 7 : -6));
        }
      }
    }
  }

  // ------------------------------------------------------------------
  //  Seleção por clique e realce sob o cursor
  // ------------------------------------------------------------------
  function itemAt(x, y) {
    const L = layout(), m = 2 / view.k;
    let best = null, bd = Infinity;
    for (const it of L.items) {
      const dx = Math.abs(x - it.x), dy = Math.abs(y - it.y);
      if (dx <= it.hw + m && dy <= it.hh + m) { const d = dx / it.hw + dy / it.hh; if (d < bd) { bd = d; best = it; } }
    }
    return best;
  }
  function netAt(x, y) {
    const L = layout(), tol = 5 / view.k;
    let best = -1, bd = tol;
    for (const [net, pins] of L.netPins) {
      if (isPower(net) || pins.length < 2) continue;
      if (pins.length > BIG && !showAll && !L.local && !hl.roles?.has(net)) continue;
      const e = netEdges(L, net);
      if (x < e.box[0] - 2 * U - tol || x > e.box[2] + 2 * U + tol || y < e.box[1] - 2 * U - tol || y > e.box[3] + 2 * U + tol) continue;
      const s = e.segs;
      for (let i = 0; i < s.length; i += 10) for (let j = 0; j < 8; j += 2) {
        const x1 = s[i + j], y1 = s[i + j + 1], x2 = s[i + j + 2], y2 = s[i + j + 3];
        const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
        const t = l2 ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l2)) : 0;
        const d = Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
        if (d < bd) { bd = d; best = net; }
      }
    }
    return best;
  }
  function pickAt(sx, sy) {
    const [x, y] = toWorld(sx, sy);
    const it = itemAt(x, y);
    if (it) return { item: it };
    const n = netAt(x, y);
    if (n >= 0) return { net: n };
    return { x, y };
  }
  function selOf(h) {
    if (h.item) {
      const it = h.item;
      if (it.t === 'dev') return { type: 'device', obj: it.d };
      if (it.t === 'cell') return { type: 'cell', obj: it.c };
      return { type: 'pad', obj: it.p };
    }
    if (h.net !== undefined) return { type: 'net', id: h.net };
    if (nbMode && local) return null; // clique no vazio não sai da vizinhança
    const b = BLOCKS.find((bb) => bb.rects.some((r) => h.x >= r[0] && h.x <= r[2] && h.y >= r[1] && h.y <= r[3]));
    if (b) return { type: 'block', obj: b };
    return { type: 'chip' };
  }
  function tipText(h) {
    if (h.item) {
      const it = h.item;
      if (it.t === 'dev') {
        const d = it.d;
        return `<b>#${d.id}</b> ${api.kindName(d.kind)}<br>G: ${api.netName(d.gate)} · ${d.terms.map((t) => api.netName(t.net)).join(' / ')}`;
      }
      if (it.t === 'cell') {
        const lg = it.lg;
        return `<b>${lg.name}</b> <code>${lg.expr}</code><br>${[...lg.inputs.map((n, i) => `${letter(i)} = ${api.netName(n)}`), ...lg.puLetters.map((l, j) => `${l} = ${api.netName(lg.pu[j])}`)].join(' · ')}<br>${tr('saída:')} ${api.netName(lg.cell.out)}`;
      }
      return `<b>Pad ${it.p.pin.n || ''} ${it.p.pin.name}</b><br>${api.netName(it.p.net)}`;
    }
    if (h.net !== undefined) {
      const n = NETS[h.net];
      return `<b>${api.netName(h.net)}</b><br>${tr`${n.gates.length} porta(s) · ${new Set(n.terms).size} fonte/dreno`}`;
    }
    return '';
  }
  function setHover(h, ev) {
    const L = layout();
    const key = h ? (h.item ? `i${L.items.indexOf(h.item)}` : h.net !== undefined ? `n${h.net}` : '') : '';
    if (key !== (hov?.key || '')) {
      hov = key ? { key, h } : null;
      hovPath = null;
      if (hov) {
        hovPath = new Path2D();
        if (h.item) addSymbol(hovPath, h.item);
        else { const e = netEdges(L, h.net); addEdges(hovPath, e); }
      }
      invalidate();
    }
    canvas.style.cursor = drag ? 'grabbing' : key ? 'pointer' : '';
    if (hov && ev) {
      tip.innerHTML = tipText(hov.h);
      tip.style.display = 'block';
      tip.style.transform = `translate(${ev.clientX + 14}px, ${ev.clientY + 16}px)`;
    } else tip.style.display = 'none';
  }

  // Mouse: arrastar move, roda dá zoom. Toque: um dedo move, dois dedos dão zoom (pinça) e movem
  // juntos; soltar depois de uma pinça não vira clique; dois toques rápidos centralizam.
  let drag = null, moved = false, moveEv = null, pinch = null, multi = false, lastTap = null;
  const ptrs = new Map();
  const two = () => { const [a, b] = [...ptrs.values()]; return { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
  canvas.addEventListener('pointerdown', (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    // a animação de enquadramento só para quando o gesto de fato move a vista (arrasto, pinça,
    // roda); um toque ou clique não a interrompe, senão o segundo toque de um toque duplo a
    // cortaria logo no começo
    if (ptrs.size === 1) { drag = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; moved = false; multi = false; }
    else if (ptrs.size === 2) { multi = true; drag = null; anim = null; pinch = two(); tip.style.display = 'none'; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) {
      const p = two();
      view.x -= (p.mx - pinch.mx) / view.k;
      view.y -= (p.my - pinch.my) / view.k;
      zoomAt(p.mx, p.my, p.d / pinch.d);
      pinch = p;
      return;
    }
    if (multi) return; // ainda há um dedo na tela depois da pinça
    if (drag) {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        if (anim) { anim = null; Object.assign(drag, { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }); } // segue da posição atual, sem salto
      }
      if (moved) { view.x = drag.vx - dx / view.k; view.y = drag.vy - dy / view.k; tip.style.display = 'none'; invalidate(); return; }
    }
    if (!moveEv) requestAnimationFrame(() => {
      const ev = moveEv;
      moveEv = null;
      if (drag && moved) return;
      const h = pickAt(ev.clientX, ev.clientY);
      setHover(h.item || h.net !== undefined ? h : null, ev);
    });
    moveEv = e;
  });
  const release = (e) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    const wasMulti = multi;
    if (!ptrs.size) multi = false;
    const was = drag;
    drag = null;
    return !wasMulti && was;
  };
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerup', (e) => {
    if (!release(e) || moved || e.button !== 0) return;
    // clique ou toque duplo (substitui o evento dblclick): o primeiro já selecionou e pode ter
    // redesenhado a vizinhança; o segundo só centraliza o que o primeiro escolheu, em vez de
    // selecionar o que agora estiver sob o cursor ou o dedo
    const now = performance.now();
    if (lastTap && now - lastTap.t < 400 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < (e.pointerType === 'touch' ? 30 : 6)) {
      if (lastTap.s) centerOn(lastTap.s);
      lastTap = null;
      return;
    }
    const s = selOf(pickAt(e.clientX, e.clientY));
    lastTap = { t: now, x: e.clientX, y: e.clientY, s };
    if (s) api.onSelect(s, false);
  });
  canvas.addEventListener('pointerleave', () => { setHover(null); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    anim = null;
    zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)));
  }, { passive: false });
  function zoomAt(sx, sy, f) {
    IN = insets();
    const [x, y] = toWorld(sx, sy);
    view.k = Math.max(0.04, Math.min(40, view.k * f));
    view.x = x - (sx - IN.cx) / view.k;
    view.y = y - (sy - IN.cy) / view.k;
    invalidate();
  }
  new ResizeObserver(invalidate).observe(canvas);

  // ------------------------------------------------------------------
  //  Enquadramento
  // ------------------------------------------------------------------
  function goTo(r, maxK = 4) {
    IN = insets();
    const w = Math.max(r[2] - r[0], 1), h = Math.max(r[3] - r[1], 1);
    const k1 = Math.max(0.04, Math.min(maxK, IN.vw / w, IN.vh / h));
    anim = { t0: performance.now(), dur: 650, x0: view.x, y0: view.y, k0: view.k, x1: (r[0] + r[2]) / 2, y1: (r[1] + r[3]) / 2, k1 };
    invalidate();
  }
  function rectOf(s) {
    const L = layout();
    const its = [];
    const m = 6 * U;
    if (s.type === 'device') { const it = L.byDev.get(s.obj.id) || L.byCell.get(s.obj.cell); if (it) its.push(it); }
    else if (s.type === 'cell') { if (L.byCell.has(s.obj.id)) its.push(L.byCell.get(s.obj.id)); else for (const id of s.obj.devices) if (L.byDev.has(id)) its.push(L.byDev.get(id)); }
    else if (s.type === 'pad') { const it = L.byPad.get(s.obj); if (it) its.push(it); }
    else if (s.type === 'net') {
      const pins = L.netPins.get(s.id) || [];
      if (pins.length && !isPower(s.id)) { const e = netEdges(L, s.id); return [e.box[0] - m, e.box[1] - m, e.box[2] + m, e.box[3] + m]; }
      return [-HX, -HZ, HX, HZ];
    } else if (s.type === 'block') return s.obj.rect;
    else if (s.type === 'row' || s.type === 'mark') return s.rect;
    else return [-HX - 60, -HZ - 60, HX + 60, HZ + 60];
    if (!its.length) return [-HX, -HZ, HX, HZ];
    const r = [1e9, 1e9, -1e9, -1e9];
    for (const it of its) { r[0] = Math.min(r[0], it.x - it.hw); r[1] = Math.min(r[1], it.y - it.hh); r[2] = Math.max(r[2], it.x + it.hw); r[3] = Math.max(r[3], it.y + it.hh); }
    return [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
  }
  function centerOn(s) { if (nbMode && local) goTo(local.bounds, 5); else goTo(rectOf(s), s.type === 'net' ? 3 : 3.2); }
  function fit() { if (nbMode && local) goTo(local.bounds, 5); else goTo([-HX - 60, -HZ - 60, HX + 60, HZ + 60]); }

  // reconstrói o esquema local da seleção atual e enquadra
  const hint = document.getElementById('schhint');
  function refreshLocal(frame = true) {
    hov = null; hovPath = null;
    local = nbMode ? buildLocal(sel) : null;
    if (nbMode && local) {
      const { left, right } = local.counts;
      hint.textContent = local.netMode
        ? tr`Vizinhança de ${local.title}: ${left} acionam o nó · ${right} recebem o nó. Clique num símbolo para andar pelo circuito; clique num fio para ver o nó.`
        : tr`Vizinhança de ${local.title}: ${left} acionam as entradas · ${right} ligados à saída. Clique num símbolo para andar pelo circuito; clique num fio para ver o nó.`;
    }
    else if (nbMode) hint.textContent = tr('Selecione um transistor, uma porta lógica, um nó ou um pad para ver a vizinhança dele.');
    hint.hidden = !nbMode;
    buildHighlight();
    if (frame && visible) {
      if (nbMode && local) goTo(local.bounds, 5);
      else if (sel && !['chip', 'package'].includes(sel.type)) goTo(rectOf(sel), 3.2);
    }
    invalidate();
  }
  const scopeBtns = document.querySelectorAll('#schScope button');
  function setNeighborhood(on) {
    nbMode = !!on;
    scopeBtns.forEach((b) => b.classList.toggle('on', (b.dataset.s === 'nb') === nbMode));
    refreshLocal();
    api.onScope?.(nbMode);
  }
  scopeBtns.forEach((b) => b.addEventListener('click', () => setNeighborhood(b.dataset.s === 'nb')));

  // ------------------------------------------------------------------
  //  Barra de ferramentas
  // ------------------------------------------------------------------
  const levelBtns = document.querySelectorAll('#schLevel button');
  function setLevel(l, keepView = true) {
    if (l !== 'trans' && l !== 'logic') return;
    level = l;
    levelBtns.forEach((b) => b.classList.toggle('on', b.dataset.l === l));
    globalLayout();
    refreshLocal(nbMode);
    if (!keepView && sel) centerOn(sel);
    api.onLevel?.(l);
  }
  levelBtns.forEach((b) => b.addEventListener('click', () => setLevel(b.dataset.l)));
  document.getElementById('schAll').addEventListener('change', (e) => { showAll = e.target.checked; invalidate(); });
  document.getElementById('schFocus').addEventListener('change', (e) => { focus = e.target.checked; invalidate(); });
  document.getElementById('schPaper').addEventListener('change', (e) => { theme = e.target.checked ? 'paper' : 'dark'; root.classList.toggle('dark', theme === 'dark'); invalidate(); });
  document.getElementById('schFit').addEventListener('click', fit);

  let fitted = false, lastInsets = '';
  return {
    get level() { return level; },
    setLevel,
    setVisible(v) {
      visible = v;
      root.hidden = !v;
      if (v) {
        globalLayout();
        refreshLocal(false);
        if (!fitted) {
          fitted = true;
          IN = insets();
          const r = [-HX - 60, -HZ - 60, HX + 60, HZ + 60];
          view.k = Math.min(IN.vw / (r[2] - r[0]), IN.vh / (r[3] - r[1]));
          view.x = 0; view.y = 0;
          if (sel && !['chip', 'package'].includes(sel.type)) centerOn(sel);
        } else if (nbMode && local) goTo(local.bounds, 5);
        invalidate();
      } else tip.style.display = 'none';
    },
    setSelection(s) { sel = s; if (visible) refreshLocal(nbMode); },
    get neighborhood() { return nbMode; },
    setNeighborhood,
    centerOn,
    fit,
    zoom(f) { IN = insets(); zoomAt(IN.cx, IN.cy, f); },
    // a área livre do canvas mudou (folha de informação, barra superior): redesenha e, se a
    // vizinhança está aberta, reenquadra nela
    insetsChanged() {
      if (!visible) return;
      const I = insets(), key = `${I.left}|${I.right}|${Math.round(I.top)}|${Math.round(I.bottom)}|${I.W}|${I.H}`;
      if (key === lastInsets) return;
      lastInsets = key;
      if (nbMode && local) goTo(local.bounds, 5); else invalidate();
    },
    describeCell(c) { return LOGIC[c.id]; },
    letter,
  };
}
