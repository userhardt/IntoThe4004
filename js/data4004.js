// =====================================================================
//  Intel 4004: dados de arquitetura
//  A geometria vem das máscaras do chip (data/masks.json). Coordenadas
//  "px" estão na grade das máscaras girada 90° no sentido horário
//  (u: 0..2706 para a direita, v: 0..1968 para baixo).
//  Unidades da cena: micrômetros, origem no centro da pastilha.
// =====================================================================
import { tr, trFields } from './i18n.js';

// Escala adotada, não medida: as máscaras não trazem a escala. Com 1,5 µm por pixel a pastilha fica
// com 12,0 mm², de acordo com os cerca de 12 mm² publicados.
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
// "box" é o quadrado do pad na grade, medido na máscara de metal, sem a trilha que sai dele.
export const PINS = [
  { n: 1,  name: 'D0',      label: 'D0', box: [42, 743, 127, 852], kind: 'E/S',         desc: 'Barramento de dados bidirecional, bit 0. Multiplexado: transporta endereços de 12 bits (3 nibbles), instruções de 8 bits (2 nibbles) e dados de 4 bits.' },
  { n: 2,  name: 'D1',      label: 'D1', box: [41, 1227, 125, 1334], kind: 'E/S',         desc: 'Barramento de dados bidirecional, bit 1.' },
  { n: 3,  name: 'D2',      label: 'D2', box: [216, 1853, 321, 1938], kind: 'E/S',         desc: 'Barramento de dados bidirecional, bit 2.' },
  { n: 4,  name: 'D3',      label: 'D3', box: [682, 1856, 784, 1942], kind: 'E/S',         desc: 'Barramento de dados bidirecional, bit 3.' },
  { n: 5,  name: 'VSS',     label: 'G',  box: [2040, 1856, 2146, 1942], kind: 'Alimentação', desc: 'Alimentação VSS, o potencial mais positivo (VDD = VSS − 15 V). Rotulado "G" (ground) no metal.' },
  { n: 6,  name: 'φ1',      label: 'φ1', box: [2334, 1856, 2440, 1942], kind: 'Entrada',     desc: 'Clock de fase 1 (não sobreposto a φ2).' },
  { n: 7,  name: 'φ2',      label: 'φ2', box: [2578, 1555, 2663, 1658], kind: 'Entrada',     desc: 'Clock de fase 2.' },
  { n: 8,  name: 'SYNC',    label: 'S',  box: [2579, 1005, 2665, 1108], kind: 'Saída',       desc: 'Sinal de sincronismo gerado pelo 4004 durante o estado X3: avisa as 4001/4002/4003 que o próximo ciclo de instrução começa (estado A1).' },
  { n: 9,  name: 'RESET',   label: 'C',  box: [2580, 585, 2666, 689], kind: 'Entrada',     desc: 'Reinicialização ("clear", rotulado "C" no metal). No esquemático o sinal interno chama-se POC (power-on clear).' },
  { n: 10, name: 'TEST',    label: 'T',  box: [2581, 213, 2667, 317], kind: 'Entrada',     desc: 'Entrada de teste, examinada pela instrução de salto condicional JCN. Na revisão das máscaras é um inversor simples (o esquemático rev. G mostra um Schmitt trigger).' },
  { n: 11, name: 'CM-ROM',  label: 'RM', box: [2229, 27, 2339, 113], kind: 'Saída',       desc: 'Command ROM: habilita as ROMs 4001 durante A3 e em instruções de E/S.' },
  { n: 12, name: 'VDD',     label: 'V',  box: [1168, 26, 1277, 112], kind: 'Alimentação', desc: 'Alimentação VDD (−15 V em relação a VSS).' },
  { n: 13, name: 'CM-RAM3', label: 'R3', box: [812, 26, 921, 112], kind: 'Saída',       desc: 'Command RAM banco 3 (seleção de bancos de 4002 via instrução DCL).' },
  { n: 14, name: 'CM-RAM2', label: 'R2', box: [511, 26, 620, 112], kind: 'Saída',       desc: 'Command RAM banco 2.' },
  { n: 15, name: 'CM-RAM1', label: 'R1', box: [43, 151, 129, 259], kind: 'Saída',       desc: 'Command RAM banco 1.' },
  { n: 16, name: 'CM-RAM0', label: 'R0', box: [42, 495, 128, 605], kind: 'Saída',       desc: 'Command RAM banco 0 (selecionado após RESET).' },
];
// pad extra rotulado "G" entre φ2 e SYNC (sem pino próprio no DIP)
export const EXTRA_PADS = [
  { n: 0, name: 'G (aux.)', label: 'G', box: [2578, 1225, 2664, 1314], kind: 'Alimentação', desc: 'Segundo pad rotulado "G" (terra), entre φ2 e SYNC. Não há pino dedicado a ele no DIP-16, por isso não recebe fio de ligação neste modelo.' },
];

export const STATES = [
  ['A1', 'Saída do nibble baixo do endereço (PC[3:0])'],
  ['A2', 'Saída do nibble médio do endereço (PC[7:4])'],
  ['A3', 'Saída do nibble alto do endereço (PC[11:8]); CM-ROM e a CM-RAM do banco selecionado ativas'],
  ['M1', 'Leitura de OPR (4 bits altos da instrução)'],
  ['M2', 'Leitura de OPA (4 bits baixos da instrução); CM-ROM e CM-RAM ativas se for instrução de E/S'],
  ['X1', 'Execução'],
  ['X2', 'Execução / E/S; SRC envia o nibble alto do endereço, com CM-ROM e CM-RAM ativas'],
  ['X3', 'Execução / E/S; SRC envia o nibble baixo do endereço; SYNC ativo'],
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
//  px: retângulos [u0, v0, u1, v1] do bloco, sem sobreposição entre blocos; o primeiro leva o nome.
//  rowPx: [v0, v1] de cada linha de memória, medido nos transistores das células dela.
// ---------------------------------------------------------------------
export const BLOCKS = [
  {
    id: 'regs', name: 'Registradores de índice (16 × 4 bits)', group: 'Memória interna', color: '#00bfa5', placement: 'documentada',
    px: [[2165, 1060, 2470, 1590]], rowPx: [[1145, 1183], [1194, 1231], [1238, 1276], [1287, 1325], [1331, 1369], [1380, 1418], [1424, 1462], [1472, 1511]],
    rowNames: ['P0 (R0,R1)', 'P1 (R2,R3)', 'P2 (R4,R5)', 'P3 (R6,R7)', 'P4 (R8,R9)', 'P5 (R10,R11)', 'P6 (R12,R13)', 'P7 (R14,R15)'],
    desc: 'Memória de rascunho (scratch-pad) com 16 registradores de 4 bits (R0–R15), usados também como 8 pares de 8 bits (P0–P7) por FIM, SRC, FIN e JIN. RAM dinâmica para economizar área. Segundo The Chip Letter, ocupa "a área inferior direita, logo acima do aviso de copyright", exatamente onde está nas máscaras. Os amplificadores de refresh (REG-RFSH) ficam acima das linhas; as cargas e a pré-carga das colunas, abaixo.',
  },
  {
    id: 'stack', name: 'Pilha de endereços (4 × 12 bits)', group: 'Memória interna', color: '#3fa7d6', placement: 'identificada',
    px: [[2010, 562, 2470, 870]], rowPx: [[618, 656], [667, 705], [712, 749], [761, 798]], rowNames: ['PC0', 'PC1', 'PC2', 'PC3'],
    desc: 'Matriz dinâmica de 4 palavras de 12 bits (PC0–PC3 no esquemático). Uma delas é o contador de programa ativo, as outras três guardam endereços de retorno (pilha de 3 níveis). Um ponteiro de 2 bits (ADDR-PTR) escolhe a palavra ativa: JMS avança, BBL recua. Depois do RESET a ordem de uso é PC0, PC2, PC1, PC3, confirmada pela simulação da netlist. Os amplificadores de refresh (ADDR-RFSH) ficam acima das linhas; as cargas e a pré-carga das colunas, abaixo.',
  },
  {
    id: 'stackp', name: 'Ponteiro, seleção de palavra e refresh da pilha', group: 'Memória interna', color: '#2e86ab', placement: 'aproximada',
    px: [[1720, 870, 2160, 1060], [1772, 562, 2010, 870]],
    desc: 'Ponteiro de pilha de 2 bits (ADDR-PTR), contador que percorre as 4 palavras no refresh e drivers que selecionam a palavra lida ou escrita na pilha.',
  },
  {
    id: 'pcinc', name: 'Incrementador do PC e multiplexação do endereço', group: 'Memória interna', color: '#5c7cfa', placement: 'aproximada',
    px: [[1800, 200, 2470, 562]],
    desc: 'Calcula PC + 1, um nibble por estado (A1, A2 e A3), com o vai-um passando de um nibble ao seguinte, e liga ao barramento interno o nibble da pilha de cada estado. Localizado pela simulação da netlist.',
  },
  {
    id: 'regp', name: 'Endereçamento e refresh dos registradores', group: 'Memória interna', color: '#26a69a', placement: 'aproximada',
    px: [[1783, 1060, 2165, 1700], [2160, 870, 2470, 1060]],
    desc: 'Contador de refresh dos registradores, seleção de linha de escrita/leitura da matriz (WRAB/RRAB, WADB/RADB no esquemático) e, acima da matriz, as chaves entre as colunas e o barramento interno.',
  },
  {
    id: 'ioctl', name: 'Saídas CM-ROM e SYNC, entradas RESET e TEST', group: 'E/S', color: '#c06bd6', placement: 'aproximada',
    px: [[1800, 40, 2500, 200]],
    desc: 'Transistores de saída largos dos pinos CM-ROM (pad "RM") e SYNC (pad "S") e a proteção ESD das entradas RESET (pad "C") e TEST (pad "T"). O transistor que lê o TEST fica longe daqui, no alto do decodificador de instruções.',
  },
  {
    id: 'clk', name: 'Entradas de clock φ1/φ2 e VSS', group: 'Controle', color: '#e0a030', placement: 'aproximada',
    px: [[1850, 1700, 2520, 1930]],
    desc: 'Proteção ESD das entradas de clock φ1 e φ2, ao lado do pad de VSS ("G"). São os únicos dispositivos daqui: os clocks seguem direto pelas trilhas até o restante da pastilha.',
  },
  {
    id: 'ctrlA', name: 'Controle de ciclo e endereçamento', group: 'Controle', color: '#d65b5b', placement: 'aproximada',
    px: [[1360, 40, 1800, 545], [1480, 545, 1772, 870]],
    desc: 'Geração dos sinais de controle de cada estado (SC, INH, JMS/BBL), carga e leitura do PC e controle do refresh das memórias dinâmicas.',
  },
  {
    id: 'ctrlB', name: 'Controle de registradores e condição', group: 'Controle', color: '#f08a5d', placement: 'aproximada',
    px: [[1480, 1060, 1783, 1930], [1480, 870, 1720, 1060], [1783, 1700, 1850, 1930]],
    desc: 'Lógica que liga o decodificador às memórias: seleção de registrador a partir de OPA, controle de instruções de 2 ciclos e avaliação de condição para JCN e ISZ.',
  },
  {
    id: 'decoder', name: 'Decodificador de instruções', group: 'Controle', color: '#673ab7', placement: 'aproximada',
    px: [[860, 330, 1360, 1400], [1360, 545, 1480, 1400], [1194, 1400, 1300, 1650], [700, 330, 860, 560]],
    desc: 'Matriz de portas NOR que decodifica os 46 opcodes a partir de OPR/OPA e, combinada com os estados de temporização, gera os sinais de controle de cada ciclo (ADD, SUB, LD, XCH, IAC, DAA, KBP...). As linhas de OPA cruzam o centro do bloco e as de OPR, a borda direita.',
  },
  {
    id: 'ir', name: 'Registrador de instrução (OPR/OPA)', group: 'Controle', color: '#9c7ce0', placement: 'aproximada',
    px: [[903, 1400, 1194, 1650], [1010, 1650, 1300, 1700], [1300, 1400, 1480, 1815]],
    desc: 'Latches de 8 bits do código da instrução: OPR (4 bits altos, lido em M1) e OPA (4 bits baixos, lido em M2), com as saídas verdadeira e complementada que alimentam o decodificador. OPA fica à esquerda e OPR, à direita.',
  },
  {
    id: 'timing', name: 'Temporização (contador de estados A1…X3)', group: 'Controle', color: '#ffc107', placement: 'aproximada',
    px: [[230, 40, 1360, 330]],
    desc: 'Registrador de deslocamento que percorre os 8 estados do ciclo de máquina (A1, A2, A3, M1, M2, X1, X2, X3) a cada par de pulsos φ1/φ2. A fileira de células idênticas ao longo da borda é o próprio contador. Dele sai também o SYNC, cujos transistores de saída ficam no canto superior direito da pastilha.',
  },
  {
    id: 'cmram', name: 'Drivers CM-RAM e registrador DCL', group: 'E/S', color: '#ab47bc', placement: 'aproximada',
    px: [[20, 40, 230, 560], [230, 330, 610, 505], [610, 330, 700, 440]],
    desc: 'Registrador de seleção de banco de RAM (DCL, 3 bits) e os drivers de saída das linhas CM-RAM0…3 (pads R0–R3).',
  },
  {
    id: 'data', name: 'Unidade de dados: acumulador, ULA, temporário, carry', group: 'Dados', color: '#f44336', placement: 'aproximada',
    px: [[150, 560, 860, 1650], [230, 505, 700, 560], [610, 440, 700, 505]],
    desc: 'Somador binário de 4 bits com carry (ULA), acumulador ACC.0–3, registrador temporário TMP.0–3, flip-flop de carry (CY) e lógica de ajuste decimal (DAA) e KBP. As estruturas repetidas 4 vezes nesta região correspondem aos 4 bits do caminho de dados.',
  },
  {
    id: 'iobuf', name: 'Buffers do barramento de dados D0–D3', group: 'E/S', color: '#8bc34a', placement: 'aproximada',
    px: [[150, 1650, 1010, 1940], [20, 800, 150, 1940], [1010, 1760, 1200, 1940], [860, 1400, 903, 1650]],
    desc: 'Quatro buffers bidirecionais entre o barramento interno e os pinos D0–D3. Os transistores de saída em forma de pente (interdigitados), ao lado dos pads, são os maiores da pastilha.',
  },
];
// Inscrições na máscara de metal: 19 peças soltas, sem ligação com o circuito. px como nos blocos.
export const MARKS = [
  { id: 'ff', name: 'F.F.', words: 'FF iniciais initials assinatura signature Federico Faggin', px: [2428, 69, 2509, 119], desc: 'Iniciais de Federico Faggin, que chefiou o projeto do chip e o assinou na máscara de metal. Com a pastilha nesta orientação, elas aparecem de cabeça para baixo.' },
  { id: 'number', name: '4004', words: 'número number', px: [2607, 772, 2662, 931], desc: 'O número do chip, girado 90° com a pastilha nesta orientação.' },
  { id: 'round', name: 'Marca redonda', words: 'marca redonda round mark', px: [2590, 1391, 2657, 1458], desc: 'Figura redonda isolada, junto à borda da pastilha. As fontes usadas por este projeto não dizem para que serve.' },
  { id: 'logo', name: '© intel TM 71', words: 'logotipo logo copyright 1971', px: [2369, 1732, 2633, 1883], desc: 'Aviso de copyright com o logotipo da Intel, a sigla TM (marca comercial) e o ano das máscaras, 1971.' },
];
// textos na língua da página (ver i18n.js)
for (const k of ['process', 'clock', 'cycle', 'supply']) CHIP[k] = tr(CHIP[k]);
trFields(PINS, 'kind', 'desc');
trFields(EXTRA_PADS, 'name', 'kind', 'desc');
for (const s of STATES) s[1] = tr(s[1]);
trFields(BLOCKS, 'name', 'group', 'desc');
trFields(MARKS, 'name', 'desc');
for (const m of MARKS) m.rect = [pxToX(m.px[0]), pxToZ(m.px[1]), pxToX(m.px[2]), pxToZ(m.px[3])];

export const BLOCK_BY_ID = Object.fromEntries(BLOCKS.map((b) => [b.id, b]));
for (const b of BLOCKS) {
  b.rects = b.px.map(([u0, v0, u1, v1]) => [pxToX(u0), pxToZ(v0), pxToX(u1), pxToZ(v1)]);
  b.rect = [Math.min(...b.rects.map((r) => r[0])), Math.min(...b.rects.map((r) => r[1])), Math.max(...b.rects.map((r) => r[2])), Math.max(...b.rects.map((r) => r[3]))];
}

export const SOURCES = [
  ['Máscaras: © Intel (licença não comercial), via 4004.com (T. McNerney, L. Kintli, CC BY-NC-SA 3.0)', 'https://www.4004.com/research/mcs4/'],
  ['Intel: manual do MCS-4 (1974)', 'https://deramp.com/downloads/mfe_archive/011-Other%20Computers%20and%20Boards/Intel/MCS-4/MCS-4_Manual.pdf'],
  ['Wikipedia: Intel 4004', 'https://en.wikipedia.org/wiki/Intel_4004'],
  ['The Chip Letter: The Strangeness of the Intel 4004', 'https://thechipletter.substack.com/p/the-strangeness-of-the-intel-4004'],
];
for (const s of SOURCES.slice(0, 2)) s[0] = tr(s[0]);
