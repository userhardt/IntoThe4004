// =====================================================================
//  Carrega as máscaras do 4004 (data/masks.json) e a netlist extraída
//  (data/netlist.json) e classifica os dispositivos.
// =====================================================================
import { PINS, EXTRA_PADS, BLOCKS, UM_PER_PX, pxToX, pxToZ } from './data4004.js';
import { tr } from './i18n.js';

// os dados levam a mesma versão (?v=) deste arquivo no index.html: ao publicar, o navegador não mistura
// código novo com dados antigos
const VERSION = new URL(import.meta.url).search;

async function fetchWithProgress(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  if (!res.body || !res.body.getReader) return res.arrayBuffer();
  const reader = res.body.getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length; onBytes(value.length);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}

// Recorta os retângulos de "a" (5 valores cada: u0, v0, u1, v1, dono) pelos de "holes": devolve os pedaços
// que ficam dentro (inn) e fora (out) deles, com o dono de "a".
export function clipRects(a, holes) {
  const C = 32, grid = new Map(), key = (i, j) => i * 4096 + j;
  const cellsOf = (r, k, fn) => {
    for (let i = Math.floor(r[k] / C); i <= Math.floor((r[k + 2] - 1) / C); i++)
      for (let j = Math.floor(r[k + 1] / C); j <= Math.floor((r[k + 3] - 1) / C); j++) fn(key(i, j));
  };
  for (let h = 0; h < holes.length; h += 5) cellsOf(holes, h, (c) => { if (!grid.has(c)) grid.set(c, []); grid.get(c).push(h); });
  const inn = [], out = [];
  for (let k = 0; k < a.length; k += 5) {
    const near = new Set();
    cellsOf(a, k, (c) => { for (const h of grid.get(c) ?? []) near.add(h); });
    let rest = [[a[k], a[k + 1], a[k + 2], a[k + 3]]];
    for (const h of near) {
      const next = [];
      for (const r of rest) {
        const u0 = Math.max(r[0], holes[h]), v0 = Math.max(r[1], holes[h + 1]), u1 = Math.min(r[2], holes[h + 2]), v1 = Math.min(r[3], holes[h + 3]);
        if (u0 >= u1 || v0 >= v1) { next.push(r); continue; }
        inn.push(u0, v0, u1, v1, a[k + 4]);
        if (r[1] < v0) next.push([r[0], r[1], r[2], v0]);
        if (v1 < r[3]) next.push([r[0], v1, r[2], r[3]]);
        if (r[0] < u0) next.push([r[0], v0, u0, v1]);
        if (u1 < r[2]) next.push([u1, v0, r[2], v1]);
      }
      rest = next;
    }
    for (const r of rest) out.push(...r, a[k + 4]);
  }
  return { inn, out };
}

export async function loadMasks(onProgress = () => {}) {
  let got = 0;
  const tick = (k) => { got += k; onProgress(got); };
  const [mBuf, nlBuf] = await Promise.all([fetchWithProgress(`data/masks.json${VERSION}`, tick), fetchWithProgress(`data/netlist.json${VERSION}`, tick)]);
  const nl = JSON.parse(new TextDecoder().decode(nlBuf));
  const raw = atob(JSON.parse(new TextDecoder().decode(mBuf)).data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const bin = bytes.buffer;

  // ------------------------- camadas -------------------------
  const dv = new DataView(bin);
  if (dv.getUint32(0, true) !== 0x34303034) throw new Error(tr('masks.json inválido'));
  const nLayers = dv.getUint16(8, true);
  let off = 12;
  const heads = [];
  for (let i = 0; i < nLayers; i++) {
    let name = '';
    for (let k = 0; k < 8; k++) { const c = dv.getUint8(off + k); if (c) name += String.fromCharCode(c); }
    heads.push({ name, count: dv.getUint32(off + 8, true) });
    off += 12;
  }
  const layers = {};
  for (const h of heads) {
    layers[h.name] = new Uint16Array(bin, off, h.count * 5); // u0 v0 u1 v1 dono
    off += h.count * 10;
  }

  // ------------------------- nós -------------------------
  const nets = nl.nets.map((a, id) => ({ id, metalPx: a[0], polyPx: a[1], diffPx: a[2], box: [a[3], a[4], a[5], a[6]], gates: [], terms: [], name: null }));

  // ------------------------- pads -------------------------
  const metal = layers.metal;
  const pads = [];
  for (const p of [...PINS, ...EXTRA_PADS]) {
    const [bu0, bv0, bu1, bv1] = p.box;
    // nó de metal dominante dentro do quadrado do pad
    const votes = new Map();
    for (let i = 0; i < metal.length; i += 5) {
      const u0 = metal[i], v0 = metal[i + 1], u1 = metal[i + 2], v1 = metal[i + 3];
      if (u1 <= bu0 || u0 >= bu1 || v1 <= bv0 || v0 >= bv1) continue;
      const a = (Math.min(u1, bu1) - Math.max(u0, bu0)) * (Math.min(v1, bv1) - Math.max(v0, bv0));
      votes.set(metal[i + 4], (votes.get(metal[i + 4]) || 0) + a);
    }
    let net = -1, best = 0;
    for (const [k, v] of votes) if (v > best) { best = v; net = k; }
    const pad = { pin: p, net, x: pxToX((bu0 + bu1) / 2), z: pxToZ((bv0 + bv1) / 2), w: (bu1 - bu0) * UM_PER_PX, h: (bv1 - bv0) * UM_PER_PX, extra: p.n === 0 };
    pads.push(pad);
    if (net >= 0 && !nets[net].name) nets[net].name = p.n ? p.name : 'VSS';
  }
  const netOfPin = (n) => pads.find((p) => p.pin.n === n)?.net ?? -1;
  const VDD = netOfPin(12), VSS = netOfPin(5);
  const padNets = new Set(pads.map((p) => p.net));

  // ------------------------- dispositivos -------------------------
  const devices = nl.devices.map((a, id) => {
    const [u0, v0, u1, v1, area, , , gate, tl] = a;
    const terms = [];
    for (let k = 0; k < tl.length; k += 2) terms.push({ net: tl[k], edge: tl[k + 1] });
    return {
      id, box: [u0, v0, u1, v1], rect: [pxToX(u0), pxToZ(v0), pxToX(u1), pxToZ(v1)],
      area: area * UM_PER_PX * UM_PER_PX,
      gate, terms, kind: null, block: null, cell: -1,
    };
  });
  for (const d of devices) {
    if (d.gate >= 0) nets[d.gate].gates.push(d.id);
    for (const t of d.terms) nets[t.net].terms.push(d.id);
  }
  for (const d of devices) {
    const tn = d.terms.map((t) => t.net);
    const has = (n) => tn.includes(n);
    if (tn.length <= 1) d.kind = 'capacitor';
    else if (has(VSS) && d.gate === VSS && tn.some((n) => padNets.has(n) && n !== VSS && n !== VDD)) d.kind = 'esd';
    else if (has(VDD) && (d.gate === VDD)) d.kind = 'carga';
    else if (has(VDD)) d.kind = 'pull-up';
    else if (has(VSS)) d.kind = 'chaveamento';
    else d.kind = 'passagem';
  }
  // carga com bootstrap: a porta do pull-up é carregada por uma carga fixa e empurrada por um capacitor
  // ligado à saída que ele aciona. Os outros pull-ups têm a porta comandada por um sinal.
  for (const d of devices) {
    if (d.kind !== 'pull-up') continue;
    const g = nets[d.gate], kindOf = (id) => devices[id].kind;
    const boost = g.gates.some((id) => kindOf(id) === 'capacitor' && devices[id].terms.some((t) => t.net !== VDD && d.terms.some((q) => q.net === t.net)));
    if (boost && g.terms.some((id) => kindOf(id) === 'carga')) d.kind = 'bootstrap';
  }
  const counts = {};
  for (const d of devices) counts[d.kind] = (counts[d.kind] || 0) + 1;

  // ------------------------- W/L do canal -------------------------
  // O canal pode ser reto, dobrado ou em pente, e medir só as bordas erra nos cantos. Por isso a
  // condução é calculada: a equação de Laplace é resolvida no desenho do canal (1 px = 1 quadrado),
  // com um terminal em 1 e o outro em 0. A condutância, em quadrados, é o W/L; W e L são os lados do
  // retângulo com a mesma área e o mesmo W/L. Só é feito para o dispositivo selecionado.
  const channelSize = (d) => {
    if (d.terms.length !== 2) return null;
    if (d.size) return d.size;
    const [u0, v0, u1, v1] = d.box, w = u1 - u0 + 2, h = v1 - v0 + 2; // 1 px de folga em volta
    const map = new Uint8Array(w * h); // 1 = canal, 2 e 3 = difusão de cada terminal
    const paint = (rects, owner, val) => {
      for (let i = 0; i < rects.length; i += 5) {
        if (rects[i + 4] !== owner) continue;
        const a0 = Math.max(rects[i] - u0 + 1, 0), a1 = Math.min(rects[i + 2] - u0 + 1, w);
        const b0 = Math.max(rects[i + 1] - v0 + 1, 0), b1 = Math.min(rects[i + 3] - v0 + 1, h);
        for (let y = b0; y < b1; y++) for (let x = a0; x < a1; x++) map[y * w + x] = val;
      }
    };
    paint(layers.gate, d.id, 1);
    d.terms.forEach((t, i) => paint(layers.diff, t.net, i + 2));
    const at = new Int32Array(w * h).fill(-1), px = [];
    map.forEach((m, k) => { if (m === 1) { at[k] = px.length; px.push(k); } });
    const n = px.length, side = [1, -1, w, -w];
    const nb = new Int32Array(n * 4).fill(-1), gA = new Float64Array(n), gB = new Float64Array(n), sum = new Float64Array(n);
    px.forEach((k, i) => side.forEach((s, j) => {
      const m = map[k + s];
      if (m === 1) { nb[i * 4 + j] = at[k + s]; sum[i] += 1; }
      else if (m) { (m === 2 ? gA : gB)[i] += 2; sum[i] += 2; } // a borda está a meio pixel do centro
    }));
    // gradiente conjugado com pré-condicionador diagonal
    const v = new Float64Array(n), r = Float64Array.from(gA), p = new Float64Array(n), q = new Float64Array(n);
    let rz = 0;
    for (let i = 0; i < n; i++) if (sum[i]) { p[i] = r[i] / sum[i]; rz += r[i] * p[i]; }
    for (let step = 0, stop = rz * 1e-10; step < 4000 && rz > stop; step++) {
      let pq = 0;
      for (let i = 0; i < n; i++) {
        let s = sum[i] * p[i];
        for (let j = i * 4; j < i * 4 + 4; j++) if (nb[j] >= 0) s -= p[nb[j]];
        q[i] = s; pq += p[i] * s;
      }
      const al = rz / pq;
      let next = 0;
      for (let i = 0; i < n; i++) if (sum[i]) { v[i] += al * p[i]; r[i] -= al * q[i]; next += r[i] * r[i] / sum[i]; }
      for (let i = 0; i < n; i++) if (sum[i]) p[i] = r[i] / sum[i] + (next / rz) * p[i];
      rz = next;
    }
    let ratio = 0;
    for (let i = 0; i < n; i++) ratio += gB[i] * v[i];
    d.size = { ratio, W: Math.sqrt(d.area * ratio), L: Math.sqrt(d.area / ratio) };
    return d.size;
  };

  // ------------------------- blocos -------------------------
  const inR = (r, x, z) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
  for (const b of BLOCKS) { b.devCount = 0; b.kinds = {}; b.cellCount = 0; }
  for (const d of devices) {
    const x = (d.rect[0] + d.rect[2]) / 2, z = (d.rect[1] + d.rect[3]) / 2;
    const b = BLOCKS.find((bb) => bb.rects.some((r) => inR(r, x, z)));
    if (b) { d.block = b.id; b.devCount++; b.kinds[d.kind] = (b.kinds[d.kind] || 0) + 1; }
  }

  // ------------------------- portas lógicas -------------------------
  // saída = nó com carga (pull-up). A rede que a leva a VSS é percorrida por inteiro, com
  // quantos transistores em série houver, passando só por nós internos sem carga e sem pad.
  // pull(n) = ramos de n até VSS: [{ id, next }], com next = null (chega a VSS) ou os ramos seguintes.
  const isLoad = (d) => d.kind === 'carga' || d.kind === 'bootstrap' || d.kind === 'pull-up';
  const hasLoad = new Set();
  for (const d of devices) if (isLoad(d)) for (const t of d.terms) if (t.net !== VDD) hasLoad.add(t.net);
  const pull = (n, seen) => {
    const out = [];
    for (const id of nets[n].terms) {
      const d = devices[id];
      if (d.kind !== 'chaveamento' && d.kind !== 'passagem') continue;
      const other = d.terms.map((t) => t.net).find((x) => x !== n);
      if (other === undefined || seen.includes(other)) continue;
      if (other === VSS) { out.push({ id, next: null }); continue; }
      if (hasLoad.has(other) || padNets.has(other)) continue;
      const next = pull(other, [...seen, other]);
      if (next.length) out.push({ id, next });
    }
    return out;
  };
  const idsOf = (branches) => branches.flatMap((b) => (b.next ? [b.id, ...idsOf(b.next)] : [b.id]));
  // colunas de leitura das memórias dinâmicas: descem a VSS pelas células, mas não são portas lógicas
  const inMemoryRow = (d) => {
    const v = (d.box[1] + d.box[3]) / 2;
    return !!BLOCKS.find((b) => b.id === d.block)?.rowPx?.some(([v0, v1]) => v >= v0 && v <= v1);
  };
  // a cadeia de vai-um do incrementador do PC também não: são nós pré-carregados pelo clock e ligados
  // entre si por transistores de passagem, e cada um pode descer a VSS pelo vizinho.
  // φ1 e φ2 chegam às portas dos pull-ups direto ou por um transistor sempre ligado.
  const clocks = new Set([netOfPin(6), netOfPin(7)]);
  for (const d of devices) if (d.kind === 'passagem' && d.gate === VDD && d.terms.some((t) => clocks.has(t.net))) for (const t of d.terms) clocks.add(t.net);
  const loadsOf = (n) => nets[n].terms.filter((id) => isLoad(devices[id]));
  const precharged = (n) => n !== VDD && hasLoad.has(n) && loadsOf(n).every((id) => clocks.has(devices[id].gate));
  // driver de três estados: o pull-up e o pull-down têm comandos independentes e o nó também é acionado
  // por outro circuito (pinos D0–D3 ou transistores de passagem). Com os dois lados desligados ele fica
  // solto, então a saída não é função só das entradas desta porta.
  const dataPads = new Set([1, 2, 3, 4].map(netOfPin));
  const inverts = (a, b) => { const p = hasLoad.has(a) ? pull(a, [a]) : []; return p.length === 1 && !p[0].next && devices[p[0].id].gate === b; };
  const isTriState = (out, loads, ids) => {
    if (!loads.every((id) => devices[id].kind === 'pull-up')) return false;
    if (!dataPads.has(out) && !nets[out].terms.some((id) => devices[id].kind === 'passagem' && !ids.includes(id))) return false;
    const down = [...new Set(ids.filter((id) => !loads.includes(id)).map((id) => devices[id].gate))];
    return !(down.length === 1 && loads.every((id) => inverts(devices[id].gate, down[0]) || inverts(down[0], devices[id].gate)));
  };
  // número de transistores numa pilha simples, todos em série; 0 se houver ramo em paralelo
  const stackOf = (bs) => { let k = 0; for (; bs; bs = bs[0].next) { if (bs.length !== 1) return 0; k++; } return k; };
  // porta complexa de um ramo só, em que o único trecho em paralelo é o último e não tem série dentro: um
  // produto de somas (OAI). As demais são somas de produtos (AOI), às vezes com um nível a mais.
  const isOai = (bs) => { for (; bs.length === 1 && bs[0].next; bs = bs[0].next); return bs.length > 1 && bs.every((b) => !b.next); };
  const inPrechargedChain = (n) => precharged(n) && nets[n].terms.some((id) => devices[id].terms.some((t) => t.net !== n && precharged(t.net)));
  const cells = [];
  for (const out of hasLoad) {
    if (out === VSS || out === VDD) continue;
    const branches = pull(out, [out]);
    if (!branches.length || branches.some((b) => inMemoryRow(devices[b.id])) || inPrechargedChain(out)) continue;
    const loads = loadsOf(out);
    // um transistor pode servir a mais de uma porta (pilhas com trecho comum); ele guarda só a primeira
    const ids = [...new Set([...loads, ...idsOf(branches)])];
    const box = [1e9, 1e9, -1e9, -1e9];
    for (const id of ids) {
      const r = devices[id].rect;
      box[0] = Math.min(box[0], r[0]); box[1] = Math.min(box[1], r[1]); box[2] = Math.max(box[2], r[2]); box[3] = Math.max(box[3], r[3]);
    }
    const series = branches.some((b) => b.next);
    // transistores em paralelo com a mesma porta contam como uma entrada só
    const pulls = series ? branches.length : new Set(branches.map((b) => devices[b.id].gate)).size;
    const tri = isTriState(out, loads, ids), nand = series ? stackOf(branches) : 0;
    const form = tri ? 'TRI' : nand ? 'NAND' : series ? (pulls === 1 && isOai(branches) ? 'OAI' : 'AOI') : pulls === 1 ? 'NOT' : 'NOR';
    const type = tri ? tr('Driver de três estados') : nand ? `NAND${nand}` : form === 'OAI' ? 'OAI'
      : series ? (pulls === 1 ? tr('AOI (1 ramo)') : tr`AOI (${pulls} ramos)`) : pulls === 1 ? tr('Inversor') : `NOR${pulls}`;
    const cell = { id: cells.length, out, devices: ids, branches, form, type, loads: loads.length, rect: box };
    for (const id of ids) if (devices[id].cell < 0) devices[id].cell = cell.id;
    cells.push(cell);
  }
  for (const c of cells) {
    const d = devices[c.devices[0]];
    c.block = d.block;
    const b = BLOCKS.find((bb) => bb.id === c.block);
    if (b) b.cellCount++;
  }
  // nomes automáticos de nós
  for (const n of nets) if (!n.name && n.id === VDD) n.name = 'VDD';

  return { layers, nets, devices, cells, pads, VDD, VSS, counts, channelSize, width: nl.width, height: nl.height };
}
