// =====================================================================
//  Carrega as máscaras originais (data/masks.json) e a netlist extraída
//  (data/netlist.json) e classifica os dispositivos.
// =====================================================================
import { PINS, EXTRA_PADS, BLOCKS, UM_PER_PX, pxToX, pxToZ } from './data4004.js';
import { tr } from './i18n.js';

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

export async function loadMasks(onProgress = () => {}) {
  let got = 0;
  const tick = (k) => { got += k; onProgress(got); };
  const [mBuf, nlBuf] = await Promise.all([fetchWithProgress('data/masks.json', tick), fetchWithProgress('data/netlist.json', tick)]);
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
    const [pu, pv] = p.pad;
    // nó de metal dominante perto do rótulo
    const votes = new Map();
    for (let i = 0; i < metal.length; i += 5) {
      const u0 = metal[i], v0 = metal[i + 1], u1 = metal[i + 2], v1 = metal[i + 3];
      if (u1 < pu - 45 || u0 > pu + 45 || v1 < pv - 45 || v0 > pv + 45) continue;
      const a = (Math.min(u1, pu + 45) - Math.max(u0, pu - 45)) * (Math.min(v1, pv + 45) - Math.max(v0, pv - 45));
      votes.set(metal[i + 4], (votes.get(metal[i + 4]) || 0) + a);
    }
    let net = -1, best = 0;
    for (const [k, v] of votes) if (v > best) { best = v; net = k; }
    // quadrado do pad: caixa dos retângulos desse nó perto do rótulo
    let b = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < metal.length; i += 5) {
      if (metal[i + 4] !== net) continue;
      const u0 = metal[i], v0 = metal[i + 1], u1 = metal[i + 2], v1 = metal[i + 3];
      if (u1 < pu - 60 || u0 > pu + 60 || v1 < pv - 60 || v0 > pv + 60) continue;
      b = [Math.min(b[0], u0), Math.min(b[1], v0), Math.max(b[2], u1), Math.max(b[3], v1)];
    }
    const cu = (b[0] + b[2]) / 2, cv = (b[1] + b[3]) / 2;
    const pad = { pin: p, net, x: pxToX(cu), z: pxToZ(cv), w: (b[2] - b[0]) * UM_PER_PX, h: (b[3] - b[1]) * UM_PER_PX, extra: p.n === 0 };
    pads.push(pad);
    if (net >= 0 && !nets[net].name) nets[net].name = p.n ? p.name : 'VSS';
  }
  const netOfPin = (n) => pads.find((p) => p.pin.n === n)?.net ?? -1;
  const VDD = netOfPin(12), VSS = netOfPin(5);
  const padNets = new Set(pads.map((p) => p.net));

  // ------------------------- dispositivos -------------------------
  const devices = nl.devices.map((a, id) => {
    const [u0, v0, u1, v1, area, eh, ev, gate, tl] = a;
    const terms = [];
    for (let k = 0; k < tl.length; k += 2) terms.push({ net: tl[k], edge: tl[k + 1] });
    const horiz = eh >= ev; // corrente na direção u
    const wPx = Math.max(1, (horiz ? eh : ev) / Math.max(1, Math.min(2, terms.length)));
    const lPx = area / wPx;
    return {
      id, box: [u0, v0, u1, v1], rect: [pxToX(u0), pxToZ(v0), pxToX(u1), pxToZ(v1)],
      area: area * UM_PER_PX * UM_PER_PX, W: wPx * UM_PER_PX, L: lPx * UM_PER_PX,
      gate, terms, kind: null, block: null, cell: -1,
    };
  });
  for (const d of devices) {
    if (d.gate >= 0) nets[d.gate].gates.push(d.id);
    for (const t of d.terms) nets[t.net].terms.push(d.id);
  }
  const counts = {};
  for (const d of devices) {
    const tn = d.terms.map((t) => t.net);
    const has = (n) => tn.includes(n);
    if (tn.length <= 1) d.kind = 'capacitor';
    else if (has(VSS) && d.gate === VSS && tn.some((n) => padNets.has(n) && n !== VSS && n !== VDD)) d.kind = 'esd';
    else if (has(VDD) && (d.gate === VDD)) d.kind = 'carga';
    else if (has(VDD)) d.kind = 'pull-up';
    else if (has(VSS)) d.kind = 'chaveamento';
    else d.kind = 'passagem';
    counts[d.kind] = (counts[d.kind] || 0) + 1;
  }

  // ------------------------- portas lógicas -------------------------
  // saída = nó com carga (pull-up); membros = carga(s) + dispositivos que
  // descem até VSS, inclusive pilhas em série por nós internos sem carga.
  const hasLoad = new Set();
  for (const d of devices) if (d.kind === 'carga' || d.kind === 'pull-up') for (const t of d.terms) if (t.net !== VDD) hasLoad.add(t.net);
  const cells = [];
  for (const out of hasLoad) {
    if (out === VSS || out === VDD) continue;
    const members = new Set();
    let series = false, pulls = 0;
    for (const id of nets[out].terms) {
      const d = devices[id];
      if (d.kind === 'carga' || d.kind === 'pull-up') { members.add(id); continue; }
      if (d.kind !== 'chaveamento' && d.kind !== 'passagem') continue;
      const other = d.terms.map((t) => t.net).find((n) => n !== out);
      if (other === VSS) { members.add(id); pulls++; continue; }
      // pilha em série: nó interno sem carga que chega a VSS
      if (other !== undefined && !hasLoad.has(other) && !padNets.has(other)) {
        const chain = nets[other].terms.filter((j) => j !== id && devices[j].terms.some((t) => t.net === VSS));
        if (chain.length && nets[other].terms.length <= 4) { members.add(id); chain.forEach((j) => members.add(j)); series = true; pulls++; }
      }
    }
    if (members.size < 2 || pulls === 0) continue;
    const ids = [...members].filter((id) => devices[id].cell < 0);
    if (ids.length < 2) continue;
    const loads = ids.filter((id) => devices[id].kind === 'carga' || devices[id].kind === 'pull-up').length;
    const box = [1e9, 1e9, -1e9, -1e9];
    for (const id of ids) {
      const r = devices[id].rect;
      box[0] = Math.min(box[0], r[0]); box[1] = Math.min(box[1], r[1]); box[2] = Math.max(box[2], r[2]); box[3] = Math.max(box[3], r[3]);
    }
    const type = series ? tr`Porta complexa (${pulls} ramos)` : pulls === 1 ? tr('Inversor') : `NOR${pulls}`;
    const cell = { id: cells.length, out, devices: ids, type, loads, rect: box };
    for (const id of ids) devices[id].cell = cell.id;
    cells.push(cell);
  }

  // ------------------------- blocos -------------------------
  const inR = (r, x, z) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
  for (const b of BLOCKS) { b.devCount = 0; b.kinds = {}; b.cellCount = 0; }
  for (const d of devices) {
    const x = (d.rect[0] + d.rect[2]) / 2, z = (d.rect[1] + d.rect[3]) / 2;
    const b = BLOCKS.find((bb) => bb.rects.some((r) => inR(r, x, z)));
    if (b) { d.block = b.id; b.devCount++; b.kinds[d.kind] = (b.kinds[d.kind] || 0) + 1; }
  }
  for (const c of cells) {
    const d = devices[c.devices[0]];
    c.block = d.block;
    const b = BLOCKS.find((bb) => bb.id === c.block);
    if (b) b.cellCount++;
  }
  // nomes automáticos de nós
  for (const n of nets) if (!n.name && n.id === VDD) n.name = 'VDD';

  return { layers, nets, devices, cells, pads, VDD, VSS, counts, width: nl.width, height: nl.height };
}
