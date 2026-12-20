// =====================================================================
//  Intel 4004: dados de arquitetura
//  A geometria vem das máscaras originais (data/masks.json). Coordenadas
//  "px" estão na grade das máscaras girada 90° no sentido horário
//  (u: 0..2706 para a direita, v: 0..1968 para baixo; 1 px = 1,5 µm).
//  Unidades da cena: micrômetros, origem no centro da pastilha.
// =====================================================================
import { tr, trFields } from './i18n.js';

export const UM_PER_PX = 1.5;
export const GRID_W = 2706, GRID_H = 1968;

export const CHIP = {
  name: 'Intel 4004',
  year: 1971,
  designers: 'Federico Faggin, Ted Hoff, Stanley Mazor, Masatoshi Shima',
  process: 'pMOS de porta de silício (silicon-gate), cargas de enriquecimento, 10 µm',
  dieW: GRID_W * UM_PER_PX, // 4059 µm
  dieH: GRID_H * UM_PER_PX, // 2952 µm
  dieThickness: 350,
  clock: '740 kHz máx. (clock de duas fases φ1/φ2 não sobrepostas)',
  cycle: '8 períodos de clock por ciclo de máquina: 10,8 µs mínimo',
  supply: 'VSS − VDD = 15 V ± 5 %',
  ref: { transistors: 1807, resistors: 427, capacitors: 66, esd: 8, total: 2308 }, // netlist de L. Kintli
  instructions: 46,
};

export const pxToX = (u) => u * UM_PER_PX - CHIP.dieW / 2;
export const pxToZ = (v) => v * UM_PER_PX - CHIP.dieH / 2;
export const xToPx = (x) => (x + CHIP.dieW / 2) / UM_PER_PX;
export const zToPx = (z) => (z + CHIP.dieH / 2) / UM_PER_PX;

// Pinagem oficial do DIP-16. "label" é o texto gravado no metal do pad;
// "pad" é a posição aproximada do rótulo na grade (o centro exato é obtido da máscara).
export const PINS = [
  { n: 1,  name: 'D0',      label: 'D0', pad: [89, 780],    kind: 'E/S',         desc: 'Barramento de dados bidirecional, bit 0. Multiplexado: transporta endereços de 12 bits (3 nibbles), instruções de 8 bits (2 nibbles) e dados de 4 bits.' },
  { n: 2,  name: 'D1',      label: 'D1', pad: [89, 1270],   kind: 'E/S',         desc: 'Barramento de dados bidirecional, bit 1.' },
  { n: 3,  name: 'D2',      label: 'D2', pad: [275, 1900],  kind: 'E/S',         desc: 'Barramento de dados bidirecional, bit 2.' },
  { n: 4,  name: 'D3',      label: 'D3', pad: [735, 1900],  kind: 'E/S',         desc: 'Barramento de dados bidirecional, bit 3.' },
  { n: 5,  name: 'VSS',     label: 'G',  pad: [2095, 1900], kind: 'Alimentação', desc: 'Alimentação VSS, o potencial mais positivo (VDD = VSS − 15 V). Rotulado "G" (ground) no metal.' },
  { n: 6,  name: 'φ1',      label: 'φ1', pad: [2385, 1900], kind: 'Entrada',     desc: 'Clock de fase 1 (não sobreposto a φ2).' },
  { n: 7,  name: 'φ2',      label: 'φ2', pad: [2621, 1600], kind: 'Entrada',     desc: 'Clock de fase 2.' },
  { n: 8,  name: 'SYNC',    label: 'S',  pad: [2621, 1054], kind: 'Saída',       desc: 'Sinal de sincronismo gerado pelo 4004 durante o estado X3: avisa as 4001/4002/4003 que o próximo ciclo de instrução começa (estado A1).' },
  { n: 9,  name: 'RESET',   label: 'C',  pad: [2621, 636],  kind: 'Entrada',     desc: 'Reinicialização ("clear", rotulado "C" no metal). No esquemático o sinal interno chama-se POC (power-on clear).' },
  { n: 10, name: 'TEST',    label: 'T',  pad: [2621, 260],  kind: 'Entrada',     desc: 'Entrada de teste, examinada pela instrução de salto condicional JCN. Na revisão das máscaras é um inversor simples (o esquemático rev. G mostra um Schmitt trigger).' },
  { n: 11, name: 'CM-ROM',  label: 'RM', pad: [2285, 70],   kind: 'Saída',       desc: 'Command ROM: habilita as ROMs 4001 durante A3 e em instruções de E/S.' },
  { n: 12, name: 'VDD',     label: 'V',  pad: [1225, 70],   kind: 'Alimentação', desc: 'Alimentação VDD (−15 V em relação a VSS).' },
  { n: 13, name: 'CM-RAM3', label: 'R3', pad: [875, 70],    kind: 'Saída',       desc: 'Command RAM banco 3 (seleção de bancos de 4002 via instrução DCL).' },
  { n: 14, name: 'CM-RAM2', label: 'R2', pad: [565, 70],    kind: 'Saída',       desc: 'Command RAM banco 2.' },
  { n: 15, name: 'CM-RAM1', label: 'R1', pad: [89, 200],    kind: 'Saída',       desc: 'Command RAM banco 1.' },
  { n: 16, name: 'CM-RAM0', label: 'R0', pad: [89, 540],    kind: 'Saída',       desc: 'Command RAM banco 0 (selecionado após RESET).' },
];
// pad extra rotulado "G" entre φ2 e SYNC (sem pino próprio no DIP)
export const EXTRA_PADS = [
  { n: 0, name: 'G (aux.)', label: 'G', pad: [2621, 1270], kind: 'Alimentação', desc: 'Segundo pad rotulado "G" (terra), entre φ2 e SYNC. Não há pino dedicado a ele no DIP-16, por isso não recebe fio de ligação neste modelo.' },
];

export const STATES = [
  ['A1', 'Saída do nibble baixo do endereço (PC[3:0]); SYNC ativo'],
  ['A2', 'Saída do nibble médio do endereço (PC[7:4])'],
  ['A3', 'Saída do nibble alto do endereço (PC[11:8]) + CM-ROM'],
  ['M1', 'Leitura de OPR (4 bits altos da instrução)'],
  ['M2', 'Leitura de OPA (4 bits baixos da instrução)'],
  ['X1', 'Execução'],
  ['X2', 'Execução / E/S (SRC envia endereço)'],
  ['X3', 'Execução / E/S'],
];

export const INSTRUCTIONS = [
  'NOP', 'JCN', 'FIM', 'SRC', 'FIN', 'JIN', 'JUN', 'JMS', 'INC', 'ISZ', 'ADD', 'SUB', 'LD', 'XCH', 'BBL', 'LDM',
  'WRM', 'WMP', 'WRR', 'WPM', 'WR0', 'WR1', 'WR2', 'WR3', 'SBM', 'RDM', 'RDR', 'ADM', 'RD0', 'RD1', 'RD2', 'RD3',
  'CLB', 'CLC', 'IAC', 'CMC', 'CMA', 'RAL', 'RAR', 'TCC', 'DAC', 'TCS', 'STC', 'DAA', 'KBP', 'DCL',
];

// ---------------------------------------------------------------------
//  Blocos funcionais sobre a geometria real.
//  placement:
//    'documentada'  posição dada por fonte publicada
//    'identificada' estrutura regular inequívoca nas máscaras, confirmada pelo esquemático
//    'aproximada'   fronteira inferida (lógica aleatória sem limites nítidos)
// ---------------------------------------------------------------------
export const BLOCKS = [
  {
    id: 'regs', name: 'Registradores de índice (16 × 4 bits)', group: 'Memória interna', color: '#00bfa5', placement: 'documentada',
    px: [[2110, 1090, 2470, 1570]], rows: 8, rowNames: ['P0 (R0,R1)', 'P1 (R2,R3)', 'P2 (R4,R5)', 'P3 (R6,R7)', 'P4 (R8,R9)', 'P5 (R10,R11)', 'P6 (R12,R13)', 'P7 (R14,R15)'],
    desc: 'Memória de rascunho (scratch-pad) com 16 registradores de 4 bits (R0–R15), usados também como 8 pares de 8 bits (P0–P7) por FIM, SRC, FIN e JIN. RAM dinâmica para economizar área. Segundo The Chip Letter, ocupa "a área inferior direita, logo acima do aviso de copyright", exatamente onde está nas máscaras.',
  },
  {
    id: 'stack', name: 'Pilha de endereços (4 × 12 bits)', group: 'Memória interna', color: '#3fa7d6', placement: 'identificada',
    px: [[1990, 540, 2470, 840]], rows: 4, rowNames: ['PC0', 'PC1', 'PC2', 'PC3'],
    desc: 'Matriz dinâmica de 4 palavras de 12 bits (PC0–PC3 no esquemático). Uma delas é o contador de programa ativo, as outras três guardam endereços de retorno (pilha de 3 níveis). Um ponteiro de 2 bits (ADDR-PTR) escolhe a palavra ativa: JMS avança, BBL recua.',
  },
  {
    id: 'stackp', name: 'Refresh, incrementador e ponteiro da pilha', group: 'Memória interna', color: '#2e86ab', placement: 'aproximada',
    px: [[1700, 840, 2470, 1090]],
    desc: 'Amplificadores de refresh das colunas da pilha (ADDR-RFSH), ponteiro de pilha de 2 bits (ADDR-PTR), multiplexação dos nibbles de endereço enviados em A1/A2/A3 e incrementador do PC.',
  },
  {
    id: 'regp', name: 'Endereçamento e refresh dos registradores', group: 'Memória interna', color: '#26a69a', placement: 'aproximada',
    px: [[1850, 1090, 2110, 1600]],
    desc: 'Amplificadores de refresh (REG-RFSH) e seleção de linha de escrita/leitura da matriz de registradores de índice (WRAB/RRAB, WADB/RADB no esquemático).',
  },
  {
    id: 'ioctl', name: 'Driver CM-ROM, entrada TEST e controle de E/S', group: 'E/S', color: '#c06bd6', placement: 'aproximada',
    px: [[1800, 40, 2500, 540]],
    desc: 'Transistores de saída largos do pino CM-ROM (pad "RM"), o inversor de entrada do pino TEST (pad "T") e a lógica de comando de E/S associada.',
  },
  {
    id: 'clk', name: 'Entradas de clock φ1/φ2 e VSS', group: 'Controle', color: '#e0a030', placement: 'aproximada',
    px: [[1850, 1600, 2520, 1930]],
    desc: 'Estruturas de entrada dos clocks de duas fases φ1 e φ2, com o pad de VSS ("G") e a distribuição dos clocks para o restante da pastilha.',
  },
  {
    id: 'ctrlA', name: 'Controle de ciclo e endereçamento', group: 'Controle', color: '#d65b5b', placement: 'aproximada',
    px: [[1360, 40, 1800, 840]],
    desc: 'Geração dos sinais de controle de cada estado (SC, INH, JMS/BBL), carga e leitura do PC e controle do refresh das memórias dinâmicas.',
  },
  {
    id: 'ctrlB', name: 'Controle de registradores e condição', group: 'Controle', color: '#f08a5d', placement: 'aproximada',
    px: [[1360, 840, 1850, 1930]],
    desc: 'Lógica que liga o decodificador às memórias: seleção de registrador a partir de OPA, controle de instruções de 2 ciclos e avaliação de condição para JCN e ISZ.',
  },
  {
    id: 'decoder', name: 'Decodificador de instruções', group: 'Controle', color: '#673ab7', placement: 'aproximada',
    px: [[860, 300, 1360, 1560]],
    desc: 'Matriz de portas NOR que decodifica os 46 opcodes a partir de OPR/OPA e, combinada com os estados de temporização, gera os sinais de controle de cada ciclo (ADD, SUB, LD, XCH, IAC, DAA, KBP...).',
  },
  {
    id: 'ir', name: 'Registrador de instrução (OPR/OPA)', group: 'Controle', color: '#9c7ce0', placement: 'aproximada',
    px: [[1010, 1560, 1360, 1940]],
    desc: 'Latches de 8 bits do código da instrução: OPR (4 bits altos, lido em M1) e OPA (4 bits baixos, lido em M2), com as saídas verdadeira e complementada que alimentam o decodificador.',
  },
  {
    id: 'timing', name: 'Temporização (contador de estados A1…X3)', group: 'Controle', color: '#ffc107', placement: 'aproximada',
    px: [[230, 40, 1360, 300]],
    desc: 'Registrador de deslocamento que percorre os 8 estados do ciclo de máquina (A1, A2, A3, M1, M2, X1, X2, X3) a cada par de pulsos φ1/φ2. A fileira de células idênticas ao longo da borda é o próprio contador. Gera também SYNC.',
  },
  {
    id: 'cmram', name: 'Drivers CM-RAM e registrador DCL', group: 'E/S', color: '#ab47bc', placement: 'aproximada',
    px: [[20, 40, 230, 560]],
    desc: 'Registrador de seleção de banco de RAM (DCL, 3 bits) e os drivers de saída das linhas CM-RAM0…3 (pads R0–R3).',
  },
  {
    id: 'data', name: 'Unidade de dados: acumulador, ULA, temporário, carry', group: 'Dados', color: '#f44336', placement: 'aproximada',
    px: [[150, 560, 860, 1650]],
    desc: 'Somador binário de 4 bits com carry (ULA), acumulador ACC.0–3, registrador temporário TMP.0–3, flip-flop de carry (CY) e lógica de ajuste decimal (DAA) e KBP. As estruturas repetidas 4 vezes nesta região correspondem aos 4 bits do caminho de dados.',
  },
  {
    id: 'iobuf', name: 'Buffers do barramento de dados D0–D3', group: 'E/S', color: '#8bc34a', placement: 'aproximada',
    px: [[20, 800, 150, 1650], [150, 1650, 1010, 1940]],
    desc: 'Quatro buffers bidirecionais entre o barramento interno e os pinos D0–D3. Os transistores de saída em forma de pente (interdigitados), ao lado dos pads, são os maiores da pastilha.',
  },
];
// textos na língua da página (ver i18n.js)
for (const k of ['process', 'clock', 'cycle', 'supply']) CHIP[k] = tr(CHIP[k]);
trFields(PINS, 'kind', 'desc');
trFields(EXTRA_PADS, 'name', 'kind', 'desc');
for (const s of STATES) s[1] = tr(s[1]);
trFields(BLOCKS, 'name', 'group', 'desc');

export const BLOCK_BY_ID = Object.fromEntries(BLOCKS.map((b) => [b.id, b]));
for (const b of BLOCKS) {
  b.rects = b.px.map(([u0, v0, u1, v1]) => [pxToX(u0), pxToZ(v0), pxToX(u1), pxToZ(v1)]);
  b.rect = [Math.min(...b.rects.map((r) => r[0])), Math.min(...b.rects.map((r) => r[1])), Math.max(...b.rects.map((r) => r[2])), Math.max(...b.rects.map((r) => r[3]))];
}

export const SOURCES = [
  ['Máscaras: © Intel (licença não comercial), via 4004.com (T. McNerney, L. Kintli, CC BY-NC-SA 3.0)', 'https://www.4004.com/research/mcs4/'],
  ['Wikipedia: Intel 4004', 'https://en.wikipedia.org/wiki/Intel_4004'],
  ['The Chip Letter: The Strangeness of the Intel 4004', 'https://thechipletter.substack.com/p/the-strangeness-of-the-intel-4004'],
];
SOURCES[0][0] = tr(SOURCES[0][0]);
