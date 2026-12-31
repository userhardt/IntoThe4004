// =====================================================================
//  Simulador da netlist extraída das máscaras, para os testes (tools/test.mjs). Roda no Node, sem
//  dependências, e usa os próprios módulos do projeto (js/masks.js, js/data4004.js).
//
//  - Chip: simulação no nível de chaves. Cada transistor é uma chave ligada ou desligada; não há
//    tensões nem atrasos. Níveis em lógica negativa, como no 4004: 1 = VDD, 0 = VSS.
//  - Mcs4: o chip com o clock de duas fases e o barramento, um ciclo de máquina por vez.
//  - Cpu: emulador das instruções pelo manual, que diz o que o chip deveria fazer.
// =====================================================================
import { readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
// o mínimo do navegador que os módulos do projeto usam ao carregar
globalThis.location = { search: '', href: 'http://localhost/' };
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { getElementById: () => ({ addEventListener() {} }) };
globalThis.fetch = async (url) => {
  const b = readFileSync(new URL(String(url).replace(/\?.*/, ''), ROOT));
  return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
};
export const DATA = await import('../js/data4004.js');
export const M = await (await import('../js/masks.js')).loadMasks();
const { nets: NETS, devices: DEV, VDD, VSS } = M;

// ---------------------------------------------------------------------
//  Chip
// ---------------------------------------------------------------------
// peso de cada nó quando nada o aciona e ele divide a carga guardada com outro (RAM dinâmica)
const CAP = Float64Array.from(NETS, (n) => n.metalPx * 0.4 + n.polyPx * 0.4 + n.diffPx * 1.5 + 1);
const px2 = DATA.UM_PER_PX * DATA.UM_PER_PX;
for (const d of DEV) if (d.gate >= 0) CAP[d.gate] += (d.area / px2) * 6;

export class Chip {
  constructor() {
    this.v = new Uint8Array(NETS.length); this.v[VDD] = 1;
    this.force = new Int8Array(NETS.length).fill(-1); // nível imposto de fora (pinos); -1 = nenhum
    this.at = NETS.map(() => []); this.gated = NETS.map(() => []);
    for (const d of DEV) {
      if (d.terms.length !== 2) continue;
      const t = { a: d.terms[0].net, b: d.terms[1].net, on: this.v[d.gate] === 1 };
      this.at[t.a].push(t); this.at[t.b].push(t); this.gated[d.gate].push(t);
    }
    this.settle(NETS.map((n) => n.id));
  }
  // nós ligados a n pelos transistores que conduzem, sem atravessar a alimentação
  group(n) {
    const seen = new Set([n]), todo = [n];
    while (todo.length) {
      const x = todo.pop();
      if (x === VDD || x === VSS) continue;
      for (const t of this.at[x]) {
        const o = t.a === x ? t.b : t.a;
        if (t.on && !seen.has(o)) { seen.add(o); todo.push(o); }
      }
    }
    return seen;
  }
  level(g) {
    let high = 0, low = 0, forced1 = false;
    for (const x of g) {
      if (this.force[x] === 0) return 0;
      if (this.force[x] === 1) forced1 = true;
      if (this.v[x]) high += CAP[x]; else low += CAP[x];
    }
    if (forced1) return 1;
    if (g.has(VSS)) return 0; // o caminho até VSS vence a carga, que é mais fraca
    return g.has(VDD) || high > low ? 1 : 0;
  }
  settle(nets) {
    let todo = new Set(nets);
    for (let round = 0; todo.size; round++) {
      if (round > 400) throw new Error('a simulação não estabilizou');
      const next = new Set(), done = new Set([VDD, VSS]);
      for (const n of todo) {
        if (done.has(n)) continue;
        const g = this.group(n);
        const supplies = [VDD, VSS].filter((s) => g.has(s));
        const val = this.level(g);
        supplies.forEach((s) => g.delete(s));
        for (const x of g) {
          done.add(x);
          if (this.v[x] === val) continue;
          this.v[x] = val;
          for (const t of this.gated[x]) { t.on = val === 1; next.add(t.a); next.add(t.b); }
        }
      }
      todo = next;
    }
  }
  drive(levels) { // [[nó, 0 | 1 | -1], …]
    for (const [n, val] of levels) this.force[n] = val;
    this.settle(levels.map(([n]) => n));
  }
}

// ---------------------------------------------------------------------
//  Mcs4: um ciclo de máquina = 8 estados, cada um com φ1 e φ2
// ---------------------------------------------------------------------
export const STATE = ['A1', 'A2', 'A3', 'M1', 'M2', 'X1', 'X2', 'X3'];
export const PHASES = 5; // por estado: repouso, φ1, repouso, φ2, repouso
export const pin = (name) => M.pads.find((p) => p.pin.name === name).net;

export class Mcs4 {
  constructor() {
    this.chip = new Chip();
    this.bus = [0, 1, 2, 3].map((i) => pin(`D${i}`));
    this.ram = [0, 1, 2, 3].map((i) => pin(`CM-RAM${i}`));
    this.onPhase = null; // chamado com (estado, fase) depois de cada fase
    this.chip.drive([[pin('φ1'), 0], [pin('φ2'), 0], [pin('RESET'), 1], [pin('TEST'), 0]]);
    for (let i = 0; i < 300; i++) this.state(-1);
    this.chip.drive([[pin('RESET'), 0]]);
    for (let i = 0; !this.state(-1).sync; i++) if (i > 40) throw new Error('o chip não gera SYNC');
  }
  get v() { return this.chip.v; }
  test(level) { this.chip.drive([[pin('TEST'), level]]); }
  // um estado, com um valor posto no barramento pela memória (null = barramento livre)
  state(s, data = null) {
    const { chip } = this;
    chip.drive(this.bus.map((n, i) => [n, data === null ? -1 : (data >> i) & 1]));
    let out;
    [[0, 0], [1, 0], [0, 0], [0, 1], [0, 0]].forEach(([c1, c2], phase) => {
      chip.drive([[pin('φ1'), c1], [pin('φ2'), c2]]);
      if (phase === 3) {
        out = {
          bus: this.bus.reduce((a, n, i) => a | (chip.v[n] << i), 0), sync: chip.v[pin('SYNC')], rom: chip.v[pin('CM-ROM')],
          ram: this.ram.reduce((a, n, i) => a | (chip.v[n] << i), 0),
        };
      }
      if (s >= 0) this.onPhase?.(s, phase);
    });
    return out;
  }
  // rom(endereço) dá o byte da instrução; read é o nibble que a memória põe no barramento em X2
  cycle(rom, read = null) {
    const r = [];
    for (let s = 0; s < 3; s++) r.push(this.state(s));
    const addr = r[0].bus | (r[1].bus << 4) | (r[2].bus << 8), byte = rom(addr);
    r.push(this.state(3, byte >> 4), this.state(4, byte & 15), this.state(5), this.state(6, read), this.state(7));
    return { addr, byte, states: r };
  }
}

// ---------------------------------------------------------------------
//  Cpu: as 46 instruções, pelo manual do MCS-4
// ---------------------------------------------------------------------
const READS = [0xe8, 0xe9, 0xea, 0xeb, 0xec, 0xed, 0xee, 0xef]; // SBM RDM RDR ADM RD0–RD3
export class Cpu {
  acc = 0; cy = 0; dcl = 0; test = 0; sp = 0;
  r = new Uint8Array(16);
  stack = [0, 0, 0, 0]; // na ordem de uso; stack[sp] é o PC
  get pc() { return this.stack[this.sp]; }
  set pc(a) { this.stack[this.sp] = a & 0xfff; }
  pair(k) { return (this.r[k & 14] << 4) | this.r[k | 1]; }
  add(x) { const s = this.acc + x; this.acc = s & 15; this.cy = s >> 4; }
  // executa uma instrução. fetch(endereço, leitura) roda um ciclo de máquina e devolve o byte lido.
  step(fetch, read) {
    const next = () => { const a = this.pc; this.pc = a + 1; return a; };
    const at = this.pc, op = fetch(next(), null, true), lo = op & 15, hi = op >> 4;
    const { r } = this;
    const jump = (low) => { this.pc = (this.pc & 0xf00) | low; }; // a página é a da instrução seguinte
    const io = { at, op };
    switch (hi) {
      case 0x1: { // JCN
        const low = fetch(next()), c = (lo & 4 && !this.acc) || (lo & 2 && this.cy) || (lo & 1 && !this.test);
        if (!!c !== !!(lo & 8)) jump(low);
        break;
      }
      case 0x2:
        if (lo & 1) io.src = this.pair(lo); // SRC
        else { const d = fetch(next()); r[lo] = d >> 4; r[lo | 1] = d & 15; } // FIM
        break;
      case 0x3:
        if (lo & 1) jump(this.pair(lo)); // JIN
        else { const d = fetch((this.pc & 0xf00) | this.pair(0)); r[lo] = d >> 4; r[lo | 1] = d & 15; } // FIN
        break;
      case 0x4: { const low = fetch(next()); this.pc = (lo << 8) | low; break; } // JUN
      case 0x5: { const low = fetch(next()); this.sp = (this.sp + 1) & 3; this.pc = (lo << 8) | low; break; } // JMS
      case 0x6: r[lo] = (r[lo] + 1) & 15; break; // INC
      case 0x7: { const low = fetch(next()); r[lo] = (r[lo] + 1) & 15; if (r[lo]) jump(low); break; } // ISZ
      case 0x8: this.add(r[lo] + this.cy); break; // ADD
      case 0x9: this.add((~r[lo] & 15) + (1 - this.cy)); break; // SUB
      case 0xa: this.acc = r[lo]; break; // LD
      case 0xb: [this.acc, r[lo]] = [r[lo], this.acc]; break; // XCH
      case 0xc: this.sp = (this.sp + 3) & 3; this.acc = lo; break; // BBL
      case 0xd: this.acc = lo; break; // LDM
      case 0xe:
        if (op === 0xe8) this.add((~read & 15) + (1 - this.cy)); // SBM
        else if (op === 0xeb) this.add(read + this.cy); // ADM
        else if (READS.includes(op)) this.acc = read;
        else io.write = this.acc;
        break;
      case 0xf: this.group(lo); break;
      default: // NOP
    }
    return io;
  }
  group(k) {
    const { acc, cy } = this;
    const set = (a, c) => { this.acc = a & 15; this.cy = c; };
    [
      () => set(0, 0), () => set(acc, 0), () => this.add(1), () => set(acc, 1 - cy), () => set(~acc, cy), // CLB CLC IAC CMC CMA
      () => set((acc << 1) | cy, acc >> 3), () => set((acc >> 1) | (cy << 3), acc & 1), () => set(cy, 0), // RAL RAR TCC
      () => this.add(15), () => set(9 + cy, 0), () => set(acc, 1), // DAC TCS STC
      () => { if (cy || acc > 9) set(acc + 6, acc + 6 > 15 ? 1 : cy); }, // DAA
      () => set([0, 1, 2, 15, 3, 15, 15, 15, 4][acc] ?? 15, cy), () => { this.dcl = acc & 7; }, // KBP DCL
    ][k]();
  }
}
export const isRead = (op) => READS.includes(op);

// números pseudoaleatórios repetíveis
export function random(seed) {
  return (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
}

// ---------------------------------------------------------------------
//  Programa aleatório no chip e no emulador, lado a lado
// ---------------------------------------------------------------------
// hooks: phase(estado, fase, v), end(cpu, op) ao fim de cada instrução. Devolve as diferenças.
export function run(instructions, seed, hooks = {}) {
  const rnd = random(seed), chip = new Mcs4(), cpu = new Cpu(), diffs = [], seen = new Set();
  // a memória muda a cada instrução: um programa fixo de bytes ao acaso logo cairia num laço curto.
  // As instruções de um código só (E0–FD) saem com mais frequência; 01–0F, FE e FF não são instruções.
  const mem = Uint8Array.from({ length: 4096 }, () => rnd(256));
  const opcode = () => (rnd(8) ? (rnd(2) ? 0x10 + rnd(208) : 0xe0 + rnd(30)) : rnd(2) ? 0xfd : 0);
  const fail = (what, got, want) => { if (diffs.length < 20) diffs.push(`${what}: chip ${got}, manual ${want}`); };
  if (hooks.phase) chip.onPhase = (s, p) => hooks.phase(s, p, chip.v, cpu);
  // o chip acorda com as memórias em estado qualquer: um programa inicial escreve tudo o que será comparado
  const init = [0xf0, ...[0, 2, 4, 6, 8, 10, 12, 14].flatMap((p) => [0x20 | p, rnd(256)]), 0xd0, 0xfd, 0xf0];
  const start = [...init, ...Array.from({ length: 4 }, () => [0x50 | rnd(16), rnd(256)]).flat()];
  let k = 0, read = 0;
  const fetch = (want) => {
    const c = chip.cycle((a) => (k < start.length ? start[k++] : mem[a]), read);
    if (k >= start.length && live && c.addr !== want) fail('endereço', c.addr.toString(16), want.toString(16));
    last = c;
    return c.byte;
  };
  let last, live = false;
  cpu.stack = [0, 0, 0, 0];
  while (k < start.length) { read = null; cpu.step(fetch, 0); }
  live = true;
  for (let i = 0; i < instructions; i++) {
    const op = opcode(), value = rnd(16);
    mem[cpu.pc] = op; mem[(cpu.pc + 1) & 0xfff] = rnd(256);
    read = isRead(op) ? value : null;
    cpu.test = rnd(2); chip.test(cpu.test);
    const lines = [1, 2, 4, 6, 8, 10, 12, 14][cpu.dcl]; // CM-RAM ativas para cada valor do DCL
    let first = null;
    const io = cpu.step((a, _, isFirst) => { const b = fetch(a); if (isFirst) first = last; return b; }, value);
    seen.add(io.op);
    const st = first.states, name = `${io.op.toString(16)} em ${io.at.toString(16)}`;
    if (io.src !== undefined && ((st[6].bus << 4) | st[7].bus) !== io.src) fail(`SRC ${name}`, `${st[6].bus},${st[7].bus}`, io.src);
    if (io.write !== undefined && st[6].bus !== io.write) fail(`escrita ${name}`, st[6].bus, io.write);
    const active = STATE.filter((s, j) => st[j].rom).join(), want = ['A3', ...(io.op >> 4 === 14 ? ['M2'] : []), ...(io.src !== undefined ? ['X2'] : [])].join();
    if (active !== want) fail(`CM-ROM ${name}`, active, want);
    if (st[2].ram !== lines) fail(`CM-RAM ${name}`, st[2].ram, lines);
    if (STATE.filter((s, j) => st[j].sync).join() !== 'X3') fail(`SYNC ${name}`, STATE.filter((s, j) => st[j].sync).join(), 'X3');
    hooks.end?.(cpu, io.op, chip.v);
  }
  return { diffs, seen, chip, cpu };
}
