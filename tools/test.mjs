// =====================================================================
//  Testes do que a página afirma sobre o chip. Precisa só do Node 22.7 ou mais novo:
//
//    node tools/test.mjs             confere tudo (cerca de 15 s); termina com erro se algo falhar
//    node tools/test.mjs --sinais    reescreve js/signals.js (depois de importar as máscaras de novo)
//
//  1. As contagens da netlist batem com as publicadas.
//  2. Cada linha de memória, pad e bloco contém os transistores que diz conter.
//  3. O chip simulado executa instruções ao acaso como o manual manda.
//  4. Cada expressão lógica mostrada concorda com a simulação da netlist.
//  5. Cada nó com nome de sinal (js/signals.js) segue mesmo esse sinal.
// =====================================================================
import { writeFileSync } from 'node:fs';
import { DATA, M, STATE, PHASES, pin, run } from './sim.mjs';
import { gateLogic, letter } from '../js/schematic.js';
import { SIGNALS } from '../js/signals.js';

const { nets: NETS, devices: DEV, cells: CELLS, pads: PADS, layers, VDD, VSS } = M;
let failures = 0;
function check(ok, text, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${text}${!ok && detail ? `: ${detail}` : ''}`);
}

// ---------------------------------------------------------------------
//  Sinais: o valor que cada um deve ter, pelo emulador, e os nós que o têm em todas as amostras
// ---------------------------------------------------------------------
const bit = (x, b) => (x >> b) & 1;
const MNEMONIC = { 0: 'NOP', 1: 'JCN', 4: 'JUN', 5: 'JMS', 6: 'INC', 7: 'ISZ', 8: 'ADD', 9: 'SUB', 10: 'LD', 11: 'XCH', 12: 'BBL', 13: 'LDM' };
const EF = 'WRM WMP WRR WPM WR0 WR1 WR2 WR3 SBM RDM RDR ADM RD0 RD1 RD2 RD3 CLB CLC IAC CMC CMA RAL RAR TCC DAC TCS STC DAA KBP DCL'.split(' ');
const mnemonic = (op) => {
  const hi = op >> 4;
  if (hi === 2) return op & 1 ? 'SRC' : 'FIM';
  if (hi === 3) return op & 1 ? 'JIN' : 'FIN';
  return hi >= 14 ? EF[op - 0xe0] : MNEMONIC[hi];
};
const ORDER = ['NOP', 'JCN', 'FIM', 'SRC', 'FIN', 'JIN', 'JUN', 'JMS', 'INC', 'ISZ', 'ADD', 'SUB', 'LD', 'XCH', 'BBL', 'LDM', ...EF];
const PIN_D = [0, 1, 2, 3].map((i) => pin(`D${i}`));
// a palavra da pilha usada depois de cada JMS: a ordem física não é a da contagem
const WORD = [0, 2, 1, 3];

function findSignals(instructions, seed) {
  const all = NETS.map((n) => n.id), found = new Map(); // nome -> nós que ainda servem, com o valor igual e com o inverso
  const sample = (name, value, v) => {
    let s = found.get(name);
    if (!s) found.set(name, s = { same: all, inv: all, seen: 0 });
    s.seen |= 1 << value;
    s.same = s.same.filter((n) => v[n] === value);
    s.inv = s.inv.filter((n) => v[n] !== value);
  };
  // linhas do decodificador: nível de cada nó de X1 a X3, por instrução (-1 = ainda não visto)
  const line = NETS.map(() => new Int8Array(ORDER.length).fill(-1));
  let steady = all; // nós cujo nível nesse trecho só depende da instrução
  let regs = null, after = null, cycle = [], before = [];
  const result = run(instructions, seed, {
    phase(s, p, v) {
      if (!s && !p) { before = cycle; cycle = []; }
      cycle.push(Uint8Array.from(v));
      for (let k = 0; k < 8; k++) { // A12 = saída do contador para o estado A1: do φ1 de A1 ao φ1 de A2
        const at = (s * PHASES + p - k * PHASES + 8 * PHASES) % (8 * PHASES);
        sample(`${STATE[k]}2`, at >= 1 && at <= PHASES ? 1 : 0, v);
      }
      if (after && s === 2 && p === PHASES - 1) { // acumulador e registradores: já no começo do ciclo seguinte
        for (const [name, value] of after) sample(name, value, v);
        after = null;
      }
    },
    end(cpu, op, v) {
      const hi = op >> 4, two = [1, 4, 5, 7].includes(hi) || ((hi === 2 || hi === 3) && !(op & 1));
      const first = two ? before : cycle, m = ORDER.indexOf(mnemonic(op));
      if (first.length === 8 * PHASES) {
        for (let t = 5 * PHASES; t < first.length; t++) {
          steady = steady.filter((n) => {
            if (line[n][m] < 0) line[n][m] = first[t][n];
            return line[n][m] === first[t][n];
          });
        }
        for (let b = 0; b < 4; b++) {
          sample(`D${b} int.`, bit(op, 4 + b), first[3 * PHASES + 3]);
          sample(`D${b} int.`, bit(op, b), first[4 * PHASES + 3]);
          for (let s = 0; s < 5; s++) sample(`pino ${b}`, first[s * PHASES + 3][PIN_D[b]], first[s * PHASES + 3]);
        }
        if (regs && hi >= 8 && hi <= 11) for (let b = 0; b < 4; b++) { // ADD, SUB, LD, XCH: o registrador passa pelo barramento até TMP
          sample(`D${b} int.`, bit(regs[op & 15], b), first[6 * PHASES - 1]);
          sample(`TMP.${b}`, bit(regs[op & 15], b), first.at(-1));
        }
      }
      for (let b = 0; b < 4; b++) { sample(`OPA.${b}`, bit(op, b), v); sample(`OPR.${b}`, bit(op, 4 + b), v); }
      // a palavra ativa muda durante os saltos; as outras três estão guardadas
      for (let w = 0; w < 4; w++) if (w !== cpu.sp) for (let b = 0; b < 12; b++) sample(`PC${WORD[w]}.${b}`, bit(cpu.stack[w], b), v);
      after = [['CY', cpu.cy], ['PTR.0', cpu.sp & 1], ['PTR.1', cpu.sp >> 1]];
      for (let w = 0; w < 4; w++) after.push([`SEL.PC${WORD[w]}`, +(w === cpu.sp)]);
      for (let b = 0; b < 4; b++) after.push([`ACC.${b}`, bit(cpu.acc, b)]);
      for (let b = 0; b < 3; b++) after.push([`DCL.${b}`, bit(cpu.dcl, b)]);
      for (let r = 0; r < 16; r++) for (let b = 0; b < 4; b++) after.push([`R${r}.${b}`, bit(cpu.r[r], b)]);
      regs = Uint8Array.from(cpu.r);
    },
  });
  const taken = new Set([VDD, VSS, ...PADS.map((p) => p.net)]), out = {};
  const put = (name, same, inv) => {
    if (/^(R|PC)\d/.test(name)) { // de cada bit das memórias, só a célula: os nós de leitura mudam a cada refresh
      const cell = (n) => NETS[n].terms.length === 1 && NETS[n].gates.length === 1;
      same = same.filter(cell); inv = inv.filter(cell);
    }
    const nodes = [...same.filter((n) => !taken.has(n)), ...inv.filter((n) => !taken.has(n)).map((n) => `~${n}`)];
    for (const n of [...same, ...inv]) taken.add(n);
    if (nodes.length) out[name] = nodes.join(' ');
  };
  // os nós que copiam os pinos D0–D3 em todos os estados são os buffers de entrada, não o barramento interno
  for (let b = 0; b < 4; b++) { const s = found.get(`pino ${b}`); s.same.concat(s.inv).forEach((n) => taken.add(n)); found.delete(`pino ${b}`); }
  for (const [name, s] of found) if (s.seen === 3) put(name, s.same, s.inv);
  // decodificador: nós que, de X1 a X3, valem sempre 1 (ou sempre 0) só em certas instruções
  const lines = new Map();
  for (const id of steady) {
    if (taken.has(id) || line[id].includes(-1)) continue;
    const on = ORDER.filter((_, m) => line[id][m]), off = ORDER.filter((_, m) => !line[id][m]);
    const [set, k] = on.length <= off.length ? [on, 0] : [off, 1];
    if (!set.length || set.length > 8) continue;
    const key = set.join('+');
    const name = key === EF.slice(0, 8).join('+') ? 'IOW' : key === EF.slice(8, 16).join('+') ? 'IOR' : key;
    if (set.length > 6 && name === key) continue;
    if (!lines.has(name)) lines.set(name, [[], []]);
    lines.get(name)[k].push(id);
  }
  for (const [name, [same, inv]] of [...lines].sort((a, b) => a[0].split('+').length - b[0].split('+').length)) put(name, same, inv);
  // na ordem em que se lê: estados, barramento, registradores, memórias e, por fim, as linhas do decodificador
  const rank = [/^[AMX]\d2$/, /int\.$/, /^OPR/, /^OPA/, /^ACC/, /^CY/, /^TMP/, /^DCL\./, /^PTR/, /^SEL/, /^PC/, /^R\d+\./];
  const place = (k) => { const i = rank.findIndex((re) => re.test(k)); return i < 0 ? rank.length : i; };
  const num = (k) => place(k) < rank.length ? k.match(/\d+/g)?.reduce((a, x) => a * 100 + +x, 0) ?? 0 : 0;
  const names = Object.keys(out).map((k, i) => [k, i]).sort((a, b) => place(a[0]) - place(b[0]) || (place(a[0]) ? num(a[0]) - num(b[0]) : 0) || a[1] - b[1]);
  return { signals: Object.fromEntries(names.map(([k]) => [k, out[k]])), result };
}

if (process.argv.includes('--sinais')) {
  // só ficam os nós que servem em três programas diferentes
  const [signals, ...others] = [2026, 1971, 4004].map((seed) => findSignals(2500, seed).signals);
  for (const [k, nodes] of Object.entries(signals)) {
    signals[k] = nodes.split(' ').filter((n) => others.every((o) => o[k]?.split(' ').includes(n))).join(' ');
    if (!signals[k]) delete signals[k];
  }
  writeFileSync(new URL('../js/signals.js', import.meta.url), `// Gerado por "node tools/test.mjs --sinais"; não edite à mão.
// Nós da netlist que seguem um sinal conhecido em toda a simulação, com os nomes do esquemático de
// 4004.com. "~" = o nó tem o valor invertido. js/main.js mostra esses nomes no lugar de "nó N".
export const SIGNALS = {
${Object.entries(signals).map(([k, v]) => `  '${k}': '${v}',`).join('\n')}
};
`);
  console.log(`js/signals.js: ${Object.keys(signals).length} sinais, ${Object.values(signals).join(' ').split(' ').length} nós`);
  process.exit(0);
}

// ---------------------------------------------------------------------
//  1. Contagens
// ---------------------------------------------------------------------
const { counts } = M, { ref } = DATA.CHIP;
check(DEV.length === ref.total, `${DEV.length} dispositivos`);
check(counts.chaveamento + counts.passagem + counts.bootstrap + counts['pull-up'] === ref.transistors, `${ref.transistors} transistores`, JSON.stringify(counts));
check(counts.carga === ref.resistors && counts.capacitor === ref.capacitors && counts.esd === ref.esd, 'cargas, capacitores e proteção ESD', JSON.stringify(counts));
check(counts.bootstrap === counts.capacitor, 'uma carga com bootstrap para cada capacitor', JSON.stringify(counts));

// ---------------------------------------------------------------------
//  2. Linhas de memória, pads e blocos
// ---------------------------------------------------------------------
const nodesOf = (name) => (SIGNALS[name] ?? '').split(' ').filter((s) => s && s[0] !== '~').map(Number);
// célula de três transistores: escrita (passagem), armazenamento e leitura
function cellDevices(name) {
  const n = nodesOf(name).find((x) => NETS[x].terms.length === 1 && NETS[x].gates.length === 1);
  if (n === undefined) return null;
  const write = DEV[NETS[n].terms[0]], store = DEV[NETS[n].gates[0]];
  const mid = store.terms.map((t) => t.net).find((t) => t !== VSS), read = NETS[mid].terms.map((id) => DEV[id]).find((d) => d !== store);
  return [write, store, read];
}
for (const [id, bitsOf] of [['regs', (r) => [2 * r, 2 * r + 1].flatMap((k) => [0, 1, 2, 3].map((b) => `R${k}.${b}`))], ['stack', (r) => Array.from({ length: 12 }, (_, b) => `PC${r}.${b}`)]]) {
  const b = DATA.BLOCK_BY_ID[id];
  b.rowPx.forEach(([v0, v1], r) => {
    const cells = bitsOf(r).map(cellDevices), all = cells.flat();
    const ok = all.every((d) => d && d.box[0] >= b.px[0][0] && d.box[2] <= b.px[0][2]) && Math.min(...all.map((d) => d.box[1])) === v0 && Math.max(...all.map((d) => d.box[3])) === v1;
    check(ok, `linha ${b.rowNames[r]}: ${all.length} transistores de memória entre v = ${v0} e ${v1}`, all.map((d) => d?.box).join(' | ').slice(0, 200));
  });
}
{
  const W = M.width, map = new Int32Array(W * M.height).fill(-1), a = layers.metal;
  for (let i = 0; i < a.length; i += 5) for (let v = a[i + 1]; v < a[i + 3]; v++) map.fill(a[i + 4], v * W + a[i], v * W + a[i + 2]);
  // parte de uma moldura (a caixa mais "out" px para fora) coberta pelo metal do pad
  const frame = ([u0, v0, u1, v1], out, net) => {
    let on = 0, all = 0;
    const at = (u, v) => { all++; if (map[v * W + u] === net) on++; };
    for (let u = u0 - out; u < u1 + out; u++) { at(u, v0 - out); at(u, v1 + out - 1); }
    for (let v = v0 - out; v < v1 + out; v++) { at(u0 - out, v); at(u1 + out - 1, v); }
    return on / all;
  };
  const bad = PADS.filter((p) => frame(p.pin.box, -5, p.net) < 0.95 || frame(p.pin.box, 5, p.net) > 0.5);
  check(!bad.length, `${PADS.length} pads: a caixa acaba onde acaba o metal`, bad.map((p) => `${p.pin.name} ${frame(p.pin.box, -5, p.net).toFixed(2)} ${frame(p.pin.box, 5, p.net).toFixed(2)}`).join(', '));
}
{
  const rects = DATA.BLOCKS.flatMap((b) => b.px.map((r) => [b.id, r])), over = [];
  rects.forEach(([x, p], i) => rects.slice(i + 1).forEach(([y, q]) => { if (Math.min(p[2], q[2]) > Math.max(p[0], q[0]) && Math.min(p[3], q[3]) > Math.max(p[1], q[1])) over.push(`${x}/${y}`); }));
  check(!over.length, 'os blocos não se sobrepõem', over.join(' '));
  const lost = DEV.filter((d) => !d.block);
  check(!lost.length, 'todo dispositivo pertence a um bloco', lost.map((d) => `#${d.id}`).join(' '));
  // os transistores que acionam cada sinal ficam no bloco que leva o nome dele
  const home = { data: /^(ACC|TMP|CY)/, ir: /^OPR/, cmram: /^DCL\./, stackp: /^(PTR|SEL)/ };
  for (const [id, re] of Object.entries(home)) {
    const drivers = Object.keys(SIGNALS).filter((k) => re.test(k)).flatMap(nodesOf).flatMap((n) => NETS[n].terms).map((i) => DEV[i]);
    const out = drivers.filter((d) => d.block !== id);
    check(drivers.length && !out.length, `${drivers.length} transistores de ${re.source} no bloco ${id}`, out.map((d) => `#${d.id} ${d.block}`).join(' '));
  }
}

// ---------------------------------------------------------------------
//  3 e 4. O chip contra o manual, e as expressões mostradas contra o chip
// ---------------------------------------------------------------------
const evaluate = (lg) => {
  const js = lg.expr.replace(/[A-Z]\d*/g, (x) => `v[${lg.inputs[lg.inputs.findIndex((_, i) => letter(i) === x)]}]`);
  return new Function('v', `return ${js.replace(/·/g, '&').replace(/\+/g, '|').replace(/¬/g, '1^')}`);
};
const gates = CELLS.filter((c) => c.form !== 'TRI').map((c) => ({ c, lg: gateLogic(M, c), wrong: 0 }));
for (const g of gates) g.fn = evaluate(g.lg);
let samples = 0;
const short = run(400, 4004, { phase(s, p, v) { samples++; for (const g of gates) if (g.fn(v) !== v[g.c.out]) g.wrong++; } });
check(!short.diffs.length, '400 instruções seguidas fase a fase', short.diffs.join('; '));
const wrong = gates.filter((g) => g.wrong);
check(!wrong.length, `${gates.length} expressões lógicas de acordo com a simulação em ${samples} instantes`, wrong.map((g) => `n${g.c.out} ${g.lg.expr} (${g.wrong})`).join('; '));

// ---------------------------------------------------------------------
//  5. Sinais, com outro programa ao acaso
// ---------------------------------------------------------------------
const { signals, result } = findSignals(2500, 71);
check(!result.diffs.length, `2.500 instruções (${result.seen.size} códigos diferentes) como no manual: endereços, SRC, escritas, CM-ROM, CM-RAM e SYNC`, result.diffs.join('; '));
const used = new Set([...result.seen].map(mnemonic)), missing = ORDER.filter((m) => !used.has(m));
check(!missing.length && ORDER.length === DATA.CHIP.instructions, `as ${ORDER.length} instruções foram exercitadas`, missing.join(' '));
const stray = Object.entries(SIGNALS).flatMap(([k, nodes]) => nodes.split(' ').filter((n) => !signals[k]?.split(' ').includes(n)).map((n) => `${k} n${n}`));
const lost = Object.keys(signals).filter((k) => !SIGNALS[k]);
check(!stray.length && !lost.length, `${Object.keys(SIGNALS).length} sinais de js/signals.js: cada nó segue o seu`, [...stray, ...lost.map((k) => `falta ${k}`)].join('; '));

console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo');
process.exit(failures ? 1 : 0);
