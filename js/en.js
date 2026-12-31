// Os textos da página em inglês, pelo texto em português do código (ver i18n.js).
export const EN = {
  // ------------------------------------------------------------ index.html
  'Circuito inteiro':
    'Whole circuit',
  'Vizinhança':
    'Neighbourhood',
  'Transistores':
    'Transistors',
  'Portas lógicas':
    'Logic gates',
  'Todos os fios':
    'All wires',
  'Foco na seleção':
    'Focus on selection',
  'Papel':
    'Paper',
  'Ajustar':
    'Fit',
  'Circuito inteiro ou só a vizinhança da seleção (tecla V)':
    'Whole circuit or only the neighbourhood of the selection (V key)',
  'Nível de abstração (tecla L)':
    'Level of abstraction (L key)',
  'Sinais com muitas ligações (clocks, temporização) aparecem como rótulos; marque para desenhar todos os fios':
    'Signals with many connections (clocks, timing) are shown as labels; tick to draw every wire',
  'Apaga tudo o que não está ligado à seleção':
    'Dims everything that is not connected to the selection',
  'Legenda':
    'Key',
  'Transistor pMOS (porta à esquerda)':
    'pMOS transistor (gate on the left)',
  'Carga (porta em VDD)':
    'Load (gate at VDD)',
  'Capacitor de bootstrap':
    'Bootstrap capacitor',
  'NOT · NAND · NOR · AOI · OAI · TRI (nível lógico)':
    'NOT · NAND · NOR · AOI · OAI · TRI (logic level)',
  'Sinal global (rótulo)':
    'Global signal (label)',
  'Fio · junção':
    'Wire · junction',
  'Navegação e camadas':
    'Navigation and layers',
  'Explorador 3D':
    '3D explorer',
  'Alternar entre a pastilha em 3D e o esquema elétrico (tecla E)':
    'Switch between the 3D die and the circuit diagram (E key)',
  'Esquema':
    'Schematic',
  'Origem dos dados e bibliografia':
    'Data sources and bibliography',
  'Dados e fontes':
    'Data and sources',
  'Buscar: ULA, R7, pino 9, pilha, decodificador…':
    'Search: ALU, R7, pin 9, stack, decoder…',
  'Navegação':
    'Navigation',
  'Camadas':
    'Layers',
  'Exagero vertical':
    'Vertical exaggeration',
  'Recolher ou abrir o painel':
    'Collapse or open the panel',
  'Recolher ou abrir o painel de informação':
    'Collapse or open the information panel',
  'Fechar (Esc)':
    'Close (Esc)',
  'Fechar':
    'Close',
  'Dados e fontes · Into the 4004':
    'Data and sources · Into the 4004',
  'Máscaras do 4004: © Intel Corporation,':
    '4004 masks: © Intel Corporation,',
  'licença Creative Commons de uso não comercial':
    'Creative Commons non-commercial licence',
  'Imagens e analisador: T. McNerney e L. Kintli,':
    'Images and analyser: T. McNerney and L. Kintli,',
  'Dados derivados (data/masks.json, data/netlist.json): CC BY-NC-SA 3.0':
    'Derived data (data/masks.json, data/netlist.json): CC BY-NC-SA 3.0',
  'Projeto independente, sem fins comerciais, não afiliado nem endossado pela Intel':
    'Independent, non-commercial project, not affiliated with or endorsed by Intel',
  '"Intel" é marca da Intel Corporation':
    '"Intel" is a trademark of Intel Corporation',
  'Código:':
    'Code:',
  'licença MIT':
    'MIT licence',
  'Desenvolvido por':
    'Developed by',
  'Daniel Hardt Lima':
    'Daniel Hardt Lima',
  '• Coautoria: Claude Opus 5.6':
    '• Co-author: Claude Opus 5.6',
  'Clique para voar até o ponto':
    'Click to fly to the point',
  'Controles':
    'Controls',
  'Arrastar (botão esq.)':
    'Drag (left button)',
  'mover':
    'move',
  'Arrastar (botão dir.) / Ctrl+arrastar':
    'Drag (right button) / Ctrl+drag',
  'girar / inclinar':
    'rotate / tilt',
  'Roda do mouse':
    'Mouse wheel',
  'zoom no cursor':
    'zoom at the cursor',
  'Clique':
    'Click',
  'selecionar':
    'select',
  'Duplo clique':
    'Double click',
  'voar até':
    'fly to',
  'Teclas + / −':
    'Keys + / −',
  'zoom':
    'zoom',
  'Tecla R':
    'R key',
  'vista inicial':
    'starting view',
  'Tecla T':
    'T key',
  'vista de cima':
    'top view',
  'Tecla E':
    'E key',
  'esquema elétrico':
    'circuit diagram',
  'Carregando as máscaras do 4004…':
    'Loading the 4004 masks…',

  // ------------------------------------------------------------ data4004.js
  'pMOS de porta de silício (silicon-gate), cargas de enriquecimento, 10 µm':
    'Silicon-gate pMOS, enhancement-mode loads, 10 µm',
  '740 kHz máx. (clock de duas fases φ1/φ2 não sobrepostas)':
    '740 kHz max. (two-phase non-overlapping clock φ1/φ2)',
  '8 períodos de clock por ciclo de máquina: 10,8 µs mínimo':
    '8 clock periods per machine cycle: 10.8 µs minimum',
  'E/S':
    'I/O',
  'Alimentação':
    'Power',
  'Entrada':
    'Input',
  'Saída':
    'Output',
  'Barramento de dados bidirecional, bit 0. Multiplexado: transporta endereços de 12 bits (3 nibbles), instruções de 8 bits (2 nibbles) e dados de 4 bits.':
    'Bidirectional data bus, bit 0. Multiplexed: it carries 12-bit addresses (3 nibbles), 8-bit instructions (2 nibbles) and 4-bit data.',
  'Barramento de dados bidirecional, bit 1.':
    'Bidirectional data bus, bit 1.',
  'Barramento de dados bidirecional, bit 2.':
    'Bidirectional data bus, bit 2.',
  'Barramento de dados bidirecional, bit 3.':
    'Bidirectional data bus, bit 3.',
  'Alimentação VSS, o potencial mais positivo (VDD = VSS − 15 V). Rotulado "G" (ground) no metal.':
    'VSS supply, the most positive potential (VDD = VSS − 15 V). Labelled "G" (ground) in the metal.',
  'Clock de fase 1 (não sobreposto a φ2).':
    'Phase 1 clock (not overlapping φ2).',
  'Clock de fase 2.':
    'Phase 2 clock.',
  'Sinal de sincronismo gerado pelo 4004 durante o estado X3: avisa as 4001/4002/4003 que o próximo ciclo de instrução começa (estado A1).':
    'Synchronisation signal generated by the 4004 during state X3: it tells the 4001/4002/4003 that the next instruction cycle is starting (state A1).',
  'Reinicialização ("clear", rotulado "C" no metal). No esquemático o sinal interno chama-se POC (power-on clear).':
    'Reset ("clear", labelled "C" in the metal). In the schematic the internal signal is called POC (power-on clear).',
  'Entrada de teste, examinada pela instrução de salto condicional JCN. Na revisão das máscaras é um inversor simples (o esquemático rev. G mostra um Schmitt trigger).':
    'Test input, examined by the conditional jump instruction JCN. In this revision of the masks it is a plain inverter (the rev. G schematic shows a Schmitt trigger).',
  'Command ROM: habilita as ROMs 4001 durante A3 e em instruções de E/S.':
    'Command ROM: enables the 4001 ROMs during A3 and in I/O instructions.',
  'Alimentação VDD (−15 V em relação a VSS).':
    'VDD supply (−15 V relative to VSS).',
  'Command RAM banco 3 (seleção de bancos de 4002 via instrução DCL).':
    'Command RAM bank 3 (selection of 4002 banks through the DCL instruction).',
  'Command RAM banco 2.':
    'Command RAM bank 2.',
  'Command RAM banco 1.':
    'Command RAM bank 1.',
  'Command RAM banco 0 (selecionado após RESET).':
    'Command RAM bank 0 (selected after RESET).',
  'Segundo pad rotulado "G" (terra), entre φ2 e SYNC. Não há pino dedicado a ele no DIP-16, por isso não recebe fio de ligação neste modelo.':
    'Second pad labelled "G" (ground), between φ2 and SYNC. There is no pin for it in the DIP-16, so it gets no bond wire in this model.',
  'Saída do nibble baixo do endereço (PC[3:0])':
    'Output of the low nibble of the address (PC[3:0])',
  'Saída do nibble médio do endereço (PC[7:4])':
    'Output of the middle nibble of the address (PC[7:4])',
  'Saída do nibble alto do endereço (PC[11:8]); CM-ROM e a CM-RAM do banco selecionado ativas':
    'Output of the high nibble of the address (PC[11:8]); CM-ROM and the CM-RAM of the selected bank active',
  'Leitura de OPR (4 bits altos da instrução)':
    'Read OPR (high 4 bits of the instruction)',
  'Leitura de OPA (4 bits baixos da instrução); CM-ROM e CM-RAM ativas se for instrução de E/S':
    'Read OPA (low 4 bits of the instruction); CM-ROM and CM-RAM active if it is an I/O instruction',
  'Execução':
    'Execution',
  'Execução / E/S; SRC envia o nibble alto do endereço, com CM-ROM e CM-RAM ativas':
    'Execution / I/O; SRC sends the high nibble of the address, with CM-ROM and CM-RAM active',
  'Execução / E/S; SRC envia o nibble baixo do endereço; SYNC ativo':
    'Execution / I/O; SRC sends the low nibble of the address; SYNC active',
  'Memória interna':
    'Internal memory',
  'Controle':
    'Control',
  'Dados':
    'Data',
  'Registradores de índice (16 × 4 bits)':
    'Index registers (16 × 4 bits)',
  'Memória de rascunho (scratch-pad) com 16 registradores de 4 bits (R0–R15), usados também como 8 pares de 8 bits (P0–P7) por FIM, SRC, FIN e JIN. RAM dinâmica para economizar área. Segundo The Chip Letter, ocupa "a área inferior direita, logo acima do aviso de copyright", exatamente onde está nas máscaras. Os amplificadores de refresh (REG-RFSH) ficam acima das linhas; as cargas e a pré-carga das colunas, abaixo.':
    'Scratch-pad memory with 16 registers of 4 bits (R0–R15), also used as 8 pairs of 8 bits (P0–P7) by FIM, SRC, FIN and JIN. Dynamic RAM, to save area. According to The Chip Letter it takes up "the lower right area, just above the copyright notice", which is exactly where it is in the masks. The refresh amplifiers (REG-RFSH) are above the rows; the column loads and precharge are below them.',
  'Pilha de endereços (4 × 12 bits)':
    'Address stack (4 × 12 bits)',
  'Matriz dinâmica de 4 palavras de 12 bits (PC0–PC3 no esquemático). Uma delas é o contador de programa ativo, as outras três guardam endereços de retorno (pilha de 3 níveis). Um ponteiro de 2 bits (ADDR-PTR) escolhe a palavra ativa: JMS avança, BBL recua. Depois do RESET a ordem de uso é PC0, PC2, PC1, PC3, confirmada pela simulação da netlist. Os amplificadores de refresh (ADDR-RFSH) ficam acima das linhas; as cargas e a pré-carga das colunas, abaixo.':
    'Dynamic array of 4 words of 12 bits (PC0–PC3 in the schematic). One of them is the active program counter; the other three hold return addresses (a 3-level stack). A 2-bit pointer (ADDR-PTR) chooses the active word: JMS moves it forward, BBL moves it back. After RESET the order of use is PC0, PC2, PC1, PC3, confirmed by simulating the netlist. The refresh amplifiers (ADDR-RFSH) are above the rows; the column loads and precharge are below them.',
  'Ponteiro, seleção de palavra e refresh da pilha':
    'Stack pointer, word select and refresh',
  'Ponteiro de pilha de 2 bits (ADDR-PTR), contador que percorre as 4 palavras no refresh e drivers que selecionam a palavra lida ou escrita na pilha.':
    '2-bit stack pointer (ADDR-PTR), the counter that steps through the 4 words for refresh, and the drivers that select the stack word being read or written.',
  'Incrementador do PC e multiplexação do endereço':
    'PC incrementer and address multiplexing',
  'Calcula PC + 1, um nibble por estado (A1, A2 e A3), com o vai-um passando de um nibble ao seguinte, e liga ao barramento interno o nibble da pilha de cada estado. Localizado pela simulação da netlist.':
    'Computes PC + 1, one nibble per state (A1, A2 and A3), with the carry passed from one nibble to the next, and connects the stack nibble of each state to the internal bus. Located by simulating the netlist.',
  'Endereçamento e refresh dos registradores':
    'Register addressing and refresh',
  'Contador de refresh dos registradores, seleção de linha de escrita/leitura da matriz (WRAB/RRAB, WADB/RADB no esquemático) e, acima da matriz, as chaves entre as colunas e o barramento interno.':
    'Refresh counter of the registers, write/read row selection for the array (WRAB/RRAB, WADB/RADB in the schematic) and, above the array, the switches between the columns and the internal bus.',
  'Saídas CM-ROM e SYNC, entradas RESET e TEST':
    'CM-ROM and SYNC outputs, RESET and TEST inputs',
  'Transistores de saída largos dos pinos CM-ROM (pad "RM") e SYNC (pad "S") e a proteção ESD das entradas RESET (pad "C") e TEST (pad "T"). O transistor que lê o TEST fica longe daqui, no alto do decodificador de instruções.':
    'The wide output transistors of the CM-ROM (pad "RM") and SYNC (pad "S") pins, and the ESD protection of the RESET (pad "C") and TEST (pad "T") inputs. The transistor that reads TEST is far from here, at the top of the instruction decoder.',
  'Entradas de clock φ1/φ2 e VSS':
    'Clock inputs φ1/φ2 and VSS',
  'Proteção ESD das entradas de clock φ1 e φ2, ao lado do pad de VSS ("G"). São os únicos dispositivos daqui: os clocks seguem direto pelas trilhas até o restante da pastilha.':
    'ESD protection of the φ1 and φ2 clock inputs, next to the VSS pad ("G"). These are the only devices here: the clocks run straight along the traces to the rest of the die.',
  'Controle de ciclo e endereçamento':
    'Cycle and addressing control',
  'Geração dos sinais de controle de cada estado (SC, INH, JMS/BBL), carga e leitura do PC e controle do refresh das memórias dinâmicas.':
    'Generation of the control signals for each state (SC, INH, JMS/BBL), loading and reading of the PC, and control of the refresh of the dynamic memories.',
  'Controle de registradores e condição':
    'Register and condition control',
  'Lógica que liga o decodificador às memórias: seleção de registrador a partir de OPA, controle de instruções de 2 ciclos e avaliação de condição para JCN e ISZ.':
    'Logic that connects the decoder to the memories: register selection from OPA, control of 2-cycle instructions and evaluation of the condition for JCN and ISZ.',
  'Decodificador de instruções':
    'Instruction decoder',
  'Matriz de portas NOR que decodifica os 46 opcodes a partir de OPR/OPA e, combinada com os estados de temporização, gera os sinais de controle de cada ciclo (ADD, SUB, LD, XCH, IAC, DAA, KBP...). As linhas de OPA cruzam o centro do bloco e as de OPR, a borda direita.':
    'An array of NOR gates that decodes the 46 opcodes from OPR/OPA and, combined with the timing states, generates the control signals for each cycle (ADD, SUB, LD, XCH, IAC, DAA, KBP...). The OPA lines cross the centre of the block, and the OPR lines its right edge.',
  'Registrador de instrução (OPR/OPA)':
    'Instruction register (OPR/OPA)',
  'Latches de 8 bits do código da instrução: OPR (4 bits altos, lido em M1) e OPA (4 bits baixos, lido em M2), com as saídas verdadeira e complementada que alimentam o decodificador. OPA fica à esquerda e OPR, à direita.':
    '8-bit latches for the instruction code: OPR (high 4 bits, read in M1) and OPA (low 4 bits, read in M2), with the true and complemented outputs that feed the decoder. OPA is on the left and OPR on the right.',
  'Temporização (contador de estados A1…X3)':
    'Timing (state counter A1…X3)',
  'Registrador de deslocamento que percorre os 8 estados do ciclo de máquina (A1, A2, A3, M1, M2, X1, X2, X3) a cada par de pulsos φ1/φ2. A fileira de células idênticas ao longo da borda é o próprio contador. Dele sai também o SYNC, cujos transistores de saída ficam no canto superior direito da pastilha.':
    'A shift register that steps through the 8 states of the machine cycle (A1, A2, A3, M1, M2, X1, X2, X3) with each pair of φ1/φ2 pulses. The row of identical cells along the edge is the counter itself. SYNC also comes from it; its output transistors are in the upper right corner of the die.',
  'Drivers CM-RAM e registrador DCL':
    'CM-RAM drivers and DCL register',
  'Registrador de seleção de banco de RAM (DCL, 3 bits) e os drivers de saída das linhas CM-RAM0…3 (pads R0–R3).':
    'RAM bank selection register (DCL, 3 bits) and the output drivers of the CM-RAM0…3 lines (pads R0–R3).',
  'Unidade de dados: acumulador, ULA, temporário, carry':
    'Data unit: accumulator, ALU, temporary, carry',
  'Somador binário de 4 bits com carry (ULA), acumulador ACC.0–3, registrador temporário TMP.0–3, flip-flop de carry (CY) e lógica de ajuste decimal (DAA) e KBP. As estruturas repetidas 4 vezes nesta região correspondem aos 4 bits do caminho de dados.':
    '4-bit binary adder with carry (ALU), accumulator ACC.0–3, temporary register TMP.0–3, carry flip-flop (CY) and the logic for decimal adjust (DAA) and KBP. The structures repeated 4 times in this region are the 4 bits of the data path.',
  'Buffers do barramento de dados D0–D3':
    'Data bus buffers D0–D3',
  'Quatro buffers bidirecionais entre o barramento interno e os pinos D0–D3. Os transistores de saída em forma de pente (interdigitados), ao lado dos pads, são os maiores da pastilha.':
    'Four bidirectional buffers between the internal bus and the pins D0–D3. The comb-shaped (interdigitated) output transistors next to the pads are the largest on the die.',
  'Iniciais de Federico Faggin, que chefiou o projeto do chip e o assinou na máscara de metal. Com a pastilha nesta orientação, elas aparecem de cabeça para baixo.':
    'Initials of Federico Faggin, who led the design of the chip and signed it in the metal mask. With the die in this orientation they appear upside down.',
  'O número do chip, girado 90° com a pastilha nesta orientação.':
    'The number of the chip, turned 90° with the die in this orientation.',
  '© intel TM 71':
    '© intel TM 71',
  'Marca redonda':
    'Round mark',
  'Figura redonda isolada, junto à borda da pastilha. As fontes usadas por este projeto não dizem para que serve.':
    'An isolated round figure near the edge of the die. The sources used by this project do not say what it is for.',
  'Aviso de copyright com o logotipo da Intel, a sigla TM (marca comercial) e o ano das máscaras, 1971.':
    'Copyright notice with the Intel logo, the letters TM (trademark) and the year of the masks, 1971.',
  'Máscaras: © Intel (licença não comercial), via 4004.com (T. McNerney, L. Kintli, CC BY-NC-SA 3.0)':
    'Masks: © Intel (non-commercial licence), via 4004.com (T. McNerney, L. Kintli, CC BY-NC-SA 3.0)',
  'Intel: manual do MCS-4 (1974)':
    'Intel: MCS-4 manual (1974)',

  // ------------------------------------------------------------ masks.js
  'masks.json inválido':
    'invalid masks.json',
  'Driver de três estados':
    'Three-state driver',
  'AOI (1 ramo)':
    'AOI (1 branch)',
  'AOI ({0} ramos)':
    'AOI ({0} branches)',
  'Inversor':
    'Inverter',

  // ------------------------------------------------------------ main.js
  'Este navegador ou computador não oferece WebGL, necessário para a visualização 3D. Tente um Chrome, Edge, Firefox ou Safari atualizado e verifique se a aceleração por hardware está ligada.':
    'This browser or computer does not offer WebGL, which the 3D view needs. Try an up-to-date Chrome, Edge, Firefox or Safari and check that hardware acceleration is turned on.',
  'Carregando as máscaras do 4004… {0} MB':
    'Loading the 4004 masks… {0} MB',
  'Não foi possível carregar as máscaras do 4004 ({0}). Verifique a conexão e recarregue a página.':
    'The 4004 masks could not be loaded ({0}). Check the connection and reload the page.',
  'Montando a cena…':
    'Building the scene…',
  // camadas
  'Difusão p+':
    'p+ diffusion',
  'Canal (porta)':
    'Channel (gate)',
  'Polissilício':
    'Polysilicon',
  'Contato enterrado':
    'Buried contact',
  'Contato':
    'Contact',
  'Contatos':
    'Contacts',
  'Alumínio':
    'Aluminium',
  'Encapsulamento':
    'Package',
  'Fios de ligação':
    'Bond wires',
  'Vidro de passivação':
    'Passivation glass',
  'Alumínio (metal)':
    'Aluminium (metal)',
  'Metal translúcido (raio-X)':
    'Translucent metal (X-ray)',
  'Óxido (isolante)':
    'Oxide (insulator)',
  'Camada isolante que cobre o chip. As aberturas sobre os pads são supostas: as máscaras usadas não as trazem.':
    'Insulating layer that covers the chip. The openings over the pads are a guess: the masks used here do not include them.',
  'Trilhas de cima. As depressões escuras são os pontos em que o metal desce por um contato.':
    'Upper traces. The dark dips are the points where the metal goes down through a contact.',
  'Dióxido de silício que separa o silício, o polissilício e o metal. Mostrado como um bloco translúcido.':
    'Silicon dioxide that separates the silicon, the polysilicon and the metal. Shown as a translucent slab.',
  'Janelas no óxido em que o metal desce até o polissilício ou a difusão. O arquivo desta máscara chama-se "vias".':
    'Windows in the oxide where the metal goes down to the polysilicon or the diffusion. The file of this mask is called "vias".',
  'Trilhas de baixo e portas dos transistores: onde ele cruza a difusão, desce até o óxido fino sobre o canal.':
    'Lower traces and transistor gates: where it crosses the diffusion, it goes down to the thin oxide over the channel.',
  'Janelas em que o polissilício toca a difusão direto, sem passar pelo metal.':
    'Windows where the polysilicon touches the diffusion directly, without going through the metal.',
  'Regiões condutoras dentro do silício: fontes, drenos e ligações curtas.':
    'Conducting regions inside the silicon: sources, drains and short connections.',
  'Não é uma máscara: é calculada, onde o polissilício cruza a difusão fora dos contatos enterrados.':
    'Not a mask: it is computed, where the polysilicon crosses the diffusion outside the buried contacts.',
  'Contatos enterrados':
    'Buried contacts',
  'Canais dos transistores':
    'Transistor channels',
  'Mapa de blocos':
    'Block map',
  'Rótulos':
    'Labels',
  // posição dos blocos
  'Posição dada por fonte publicada':
    'Position given by a published source',
  'posição documentada':
    'documented position',
  'Estrutura regular inequívoca nas máscaras, confirmada pelo esquemático':
    'Unmistakable regular structure in the masks, confirmed by the schematic',
  'identificada nas máscaras':
    'identified in the masks',
  'A geometria é real; a fronteira do bloco foi inferida':
    'The geometry is real; the boundary of the block was inferred',
  'fronteira aproximada':
    'approximate boundary',
  // tipos de dispositivo
  'Transistor de chaveamento':
    'Switching transistor',
  'Liga um nó a VSS quando a porta é ativada (lógica pMOS: VSS é o potencial alto; o nível lógico ativo é o negativo, próximo de VDD).':
    'Connects a node to VSS when the gate is active (pMOS logic: VSS is the high potential; the active logic level is the negative one, close to VDD).',
  'Carga (resistor de pull-up)':
    'Load (pull-up resistor)',
  'Transistor com a porta ligada a VDD, usado como resistor de carga. No esquemático aparece como resistor; Kintli conta 427 destes.':
    'A transistor with its gate tied to VDD, used as a load resistor. In the schematic it is drawn as a resistor; Kintli counts 427 of them.',
  'Carga com bootstrap':
    'Bootstrapped load',
  'Transistor ligado a VDD cuja porta é carregada por uma carga pequena e empurrada, por um capacitor, para além de VDD quando a saída sobe em direção a VDD. Assim a saída chega ao nível de VDD sem perder a tensão de limiar.':
    'A transistor connected to VDD whose gate is charged by a small load and pushed beyond VDD by a capacitor as the output moves towards VDD. That way the output reaches the VDD level without losing the threshold voltage.',
  'Pull-up acionado':
    'Driven pull-up',
  'Transistor ligado a VDD cuja porta é comandada por um sinal: estágio de saída de um driver ou pré-carga por um clock.':
    'A transistor connected to VDD whose gate is controlled by a signal: the output stage of a driver, or a precharge driven by a clock.',
  'Transistor de passagem':
    'Pass transistor',
  'Chave entre dois nós de sinal (nenhum terminal é alimentação): transferência para latches dinâmicos, células de memória e multiplexadores.':
    'A switch between two signal nodes (neither terminal is a supply): transfer into dynamic latches, memory cells and multiplexers.',
  'Polissilício sobre difusão com um único nó de difusão: forma um capacitor que leva a tensão de porta de uma carga além de VDD (mais negativa que VDD), acelerando a transição.':
    'Polysilicon over diffusion with a single diffusion node: it forms a capacitor that pushes the gate voltage of a load beyond VDD (more negative than VDD), speeding up the transition.',
  'Proteção ESD':
    'ESD protection',
  'Transistor com porta em VSS ligado a um pad de entrada, que descarrega surtos eletrostáticos.':
    'A transistor with its gate at VSS, connected to an input pad, that discharges electrostatic surges.',
  'nenhum':
    'none',
  'nó {0}':
    'node {0}',
  // sinais
  'estado {0} do contador de ciclo':
    'state {0} of the cycle counter',
  'barramento interno de dados, bit {0}':
    'internal data bus, bit {0}',
  'registrador de instrução {0}, bit {1}':
    'instruction register {0}, bit {1}',
  'acumulador, bit {0}':
    'accumulator, bit {0}',
  'vai-um (carry)':
    'carry',
  'registrador temporário, bit {0}':
    'temporary register, bit {0}',
  'registrador DCL, bit {0}':
    'DCL register, bit {0}',
  'ponteiro da pilha, bit {0}':
    'stack pointer, bit {0}',
  'seleção da palavra {0} da pilha':
    'selection of stack word {0}',
  'célula da palavra {0} da pilha, bit {1}':
    'cell of stack word {0}, bit {1}',
  'célula do registrador {0}, bit {1}':
    'cell of register {0}, bit {1}',
  'linha do decodificador: instruções de escrita, WRM a WR3':
    'decoder line: write instructions, WRM to WR3',
  'linha do decodificador: instruções de leitura, SBM a RD3':
    'decoder line: read instructions, SBM to RD3',
  'linha do decodificador: {0}':
    'decoder line: {0}',
  'Sinal':
    'Signal',
  'O nome do sinal vem da simulação da netlist: o nó tem o mesmo valor que ele (ou o contrário, com ¬) em todos os programas testados.':
    'The name of the signal comes from simulating the netlist: the node has the same value as the signal (or the opposite one, with ¬) in every program tested.',
  'Inscrição no metal':
    'Inscription in the metal',
  'Inscrições no metal':
    'Inscriptions in the metal',
  'inscrição no metal':
    'inscription in the metal',
  'Desenhada na máscara do alumínio, sem ligação com o circuito.':
    'Drawn in the aluminium mask, with no connection to the circuit.',
  // painel de informação
  'Centralizar':
    'Centre',
  'Voar até aqui':
    'Fly here',
  'Subir um nível':
    'Up one level',
  'Ver em 3D':
    'View in 3D',
  'Ver no esquema':
    'View in the schematic',
  'Esquema da vizinhança':
    'Neighbourhood schematic',
  'Microprocessador · {0}':
    'Microprocessor · {0}',
  'Primeiro microprocessador comercial em um único chip: CPU de 4 bits do conjunto MCS-4 (4001 ROM, 4002 RAM, 4003 registrador de deslocamento).':
    'The first commercial single-chip microprocessor: the 4-bit CPU of the MCS-4 set (4001 ROM, 4002 RAM, 4003 shift register).',
  'Projeto':
    'Design',
  'Processo':
    'Process',
  'Pastilha':
    'Die',
  'Ciclo de instrução':
    'Instruction cycle',
  'Registradores':
    'Registers',
  'acumulador + 16 × 4 bits de índice + PC e pilha de 3 níveis (12 bits)':
    'accumulator + 16 × 4-bit index + PC and 3-level stack (12 bits)',
  'Instruções':
    'Instructions',
  'Extraído das máscaras':
    'Extracted from the masks',
  'Dispositivos (portas sobre difusão)':
    'Devices (gates over diffusion)',
  'escala estimada':
    'estimated scale',
  '+ {0} peças de metal soltas: as inscrições':
    '+ {0} loose pieces of metal: the inscriptions',
  'Nós elétricos':
    'Electrical nodes',
  'Portas lógicas reconhecidas':
    'Logic gates recognised',
  'Retângulos de máscara':
    'Mask rectangles',
  'Referência da netlist de Kintli: {0} transistores + {1} resistores de carga + {2} capacitores + {3} ESD = {4}. A classificação acima é feita pela conectividade de cada dispositivo (porta e terminais): chaveamento, passagem, bootstrap e pull-up somam os transistores.':
    'Reference from Kintli\'s netlist: {0} transistors + {1} load resistors + {2} capacitors + {3} ESD = {4}. The classification above is made from the connectivity of each device (gate and terminals): switching, pass, bootstrapped and pull-up add up to the transistors.',
  'A Intel fala em 2.300 transistores e outras fontes, em 2.250. Aqui conta cada porta sobre difusão, inclusive as que servem de resistor, capacitor ou proteção; sem os {0} capacitores são {1}.':
    'Intel speaks of 2,300 transistors and other sources of 2,250. Here every gate over diffusion counts, including those used as a resistor, a capacitor or protection; without the {0} capacitors there are {1}.',
  'Fontes:':
    'Sources:',
  'DIP cerâmico de 16 pinos (C4004)':
    '16-pin ceramic DIP (C4004)',
  'Corpo cerâmico com a cavidade aberta (tampa removida; o aro dourado marca o lugar dela). A pastilha fica sobre o pad dourado e é ligada aos dedos do encapsulamento por fios de alumínio de 25 µm.':
    'Ceramic body with the cavity open (lid removed; the gold ring marks its place). The die sits on the gold pad and is connected to the fingers of the package by 25 µm aluminium wires.',
  'Afaste dois dedos sobre a pastilha, ou toque duas vezes nela, para entrar nas máscaras do chip.':
    'Spread two fingers over the die, or tap it twice, to enter the masks of the chip.',
  'Aproxime com a roda do mouse sobre a pastilha, ou dê duplo clique nela, para entrar nas máscaras do chip.':
    'Zoom in with the mouse wheel over the die, or double-click it, to enter the masks of the chip.',
  'Passo dos pinos':
    'Pin pitch',
  'Espaçamento entre fileiras':
    'Row spacing',
  'Bloco funcional':
    'Functional block',
  'Dispositivos':
    'Devices',
  'Extensão':
    'Size',
  'Estados do ciclo de máquina':
    'States of the machine cycle',
  'Os 46 mnemônicos':
    'The 46 mnemonics',
  '<b>Linhas</b> (clique para voar)':
    '<b>Rows</b> (click to fly)',
  'Linha de memória':
    'Memory row',
  'Linha do par <code>P{0}</code>, formado por <code>R{1}</code> e <code>R{2}</code>: 8 bits de RAM dinâmica. FIM, SRC, FIN e JIN acessam o par inteiro.':
    'Row of the pair <code>P{0}</code>, made of <code>R{1}</code> and <code>R{2}</code>: 8 bits of dynamic RAM. FIM, SRC, FIN and JIN access the whole pair.',
  'Palavra <code>{0}</code> de 12 bits. O ponteiro de pilha decide se ela é o PC ativo ou um endereço de retorno guardado. Depois do RESET a ordem de uso é PC0, PC2, PC1, PC3.':
    '12-bit word <code>{0}</code>. The stack pointer decides whether it is the active PC or a stored return address. After RESET the order of use is PC0, PC2, PC1, PC3.',
  'Faixa medida nas máscaras: vai do primeiro ao último transistor das células desta linha.':
    'Strip measured in the masks: it runs from the first to the last transistor of the cells in this row.',
  'Porta lógica':
    'Logic gate',
  'pastilha':
    'die',
  'Porta reconhecida na netlist: {0} carga(s) ligada(s) a VDD e {1} transistor(es) que descem a saída até VSS. A saída vai a VSS quando um caminho inteiro conduz: transistores em paralelo formam NOR, em série formam NAND.':
    'Gate recognised in the netlist: {0} load(s) connected to VDD and {1} transistor(s) that pull the output down to VSS. The output goes to VSS when a whole path conducts: transistors in parallel form a NOR, in series a NAND.',
  'Driver reconhecido na netlist: {0} transistor(es) levam a saída a VDD e {1} a levam a VSS, com comandos separados. Com os dois lados desligados a saída fica solta e outro circuito define o nó; por isso ela não é função só destas entradas.':
    'Driver recognised in the netlist: {0} transistor(s) take the output to VDD and {1} take it to VSS, with separate controls. With both sides off the output floats and another circuit sets the node; that is why it is not a function of these inputs alone.',
  'AOI (AND-OR-INVERT): cada ramo é uma pilha de transistores em série (E), os ramos em paralelo se somam (OU) e a saída sai invertida. Um ramo pode se dividir em outros.':
    'AOI (AND-OR-INVERT): each branch is a stack of transistors in series (AND), the parallel branches add up (OR) and the output comes out inverted. A branch can split into others.',
  'OAI (OR-AND-INVERT): grupos de transistores em paralelo (OU) empilhados em série (E), com a saída invertida.':
    'OAI (OR-AND-INVERT): groups of transistors in parallel (OR) stacked in series (AND), with the output inverted.',
  'Função lógica':
    'Logic function',
  'Nó de saída (Y)':
    'Output node (Y)',
  'Entradas':
    'Inputs',
  'Porta do pull-up':
    'Pull-up gate',
  'bootstrap / driver':
    'bootstrap / driver',
  'Saída alimenta':
    'Output drives',
  '{0} porta(s) de transistor':
    '{0} transistor gate(s)',
  'Dispositivo #{0}':
    'Device #{0}',
  'geometria e conexões reais':
    'real geometry and connections',
  'Tipo':
    'Type',
  'pMOS de enriquecimento, porta de silício':
    'Enhancement-mode pMOS, silicon gate',
  'Área poly/difusão':
    'Poly/diffusion area',
  'W / L (estimado)':
    'W / L (estimated)',
  'Bloco':
    'Block',
  'fora dos blocos':
    'outside the blocks',
  'Porta (G)':
    'Gate (G)',
  'Dreno/fonte':
    'Drain/source',
  'Fonte/dreno':
    'Source/drain',
  'Difusão {0}':
    'Diffusion {0}',
  'Posição':
    'Position',
  'O canal fica sob o <b style="color:#e0704f">polissilício</b> que cruza a <b style="color:#b9c45a">difusão p+</b>. Em laranja, o nó da porta; em ciano, os nós ligados à fonte e ao dreno (alimentação não é destacada). Clique num nó para segui-lo pela pastilha.':
    'The channel lies under the <b style="color:#e0704f">polysilicon</b> that crosses the <b style="color:#b9c45a">p+ diffusion</b>. In orange, the gate node; in cyan, the nodes connected to the source and drain (supplies are not highlighted). Click a node to follow it across the die.',
  'Nó elétrico #{0}':
    'Electrical node #{0}',
  'extraído das máscaras':
    'extracted from the masks',
  'Conjunto de metal, polissilício e difusão eletricamente ligados por contatos e contatos enterrados.':
    'A set of metal, polysilicon and diffusion electrically connected by contacts and buried contacts.',
  'Difusão':
    'Diffusion',
  'Portas de transistor':
    'Transistor gates',
  'Terminais de fonte/dreno':
    'Source/drain terminals',
  'Controla a porta de':
    'Controls the gate of',
  'Ligado à difusão de':
    'Connected to the diffusion of',
  'Pad de ligação':
    'Bond pad',
  'pino {0}':
    'pin {0}',
  'posição real (máscara)':
    'real position (mask)',
  'Pino do DIP':
    'DIP pin',
  'Rótulo no metal':
    'Label in the metal',
  'Nó':
    'Node',
  // caminho, árvore, busca
  'Pino {0} {1}':
    'Pin {0} {1}',
  'Encapsulamento DIP-16':
    'DIP-16 package',
  'Pastilha ({0} × {1})':
    'Die ({0} × {1})',
  'Pads e pinos':
    'Pads and pins',
  'Nós de alimentação':
    'Power nodes',
  'Pino {0}: {1}':
    'Pin {0}: {1}',
  'Par de registradores P{0}':
    'Register pair P{0}',
  'Pilha: palavra PC{0}':
    'Stack: word PC{0}',
  'Instrução {0}':
    'Instruction {0}',
  'decodificador':
    'decoder',
  'nó de alimentação':
    'power node',
  'Pastilha inteira':
    'Whole die',
  'Buscar: ULA, R7, ACC.0, pino 9, #1234 (dispositivo), nó 56…':
    'Search: ALU, R7, ACC.0, pin 9, #1234 (device), node 56…',
  'Nó {0}':
    'Node {0}',
  'Nada encontrado':
    'Nothing found',
  // rótulos e HUD
  'chaveamento':
    'switching',
  'passagem':
    'pass',
  'chav.':
    'sw.',
  'carga':
    'load',
  'pass.':
    'pass',
  'Blocos funcionais':
    'Functional blocks',
  'Nível: {0}':
    'Level: {0}',
  'Altitude: {0}':
    'Altitude: {0}',
  'Cursor: x {0} µm · y {1} µm':
    'Cursor: x {0} µm · y {1} µm',
  'Sobre: {0}':
    'Over: {0}',
  'Dispositivo #{0}: {1}':
    'Device #{0}: {1}',

  // ------------------------------------------------------------ schematic.js
  'Acionam o nó':
    'Drive the node',
  'Recebem o nó':
    'Receive the node',
  'Acionam as entradas':
    'Drive the inputs',
  'Seleção':
    'Selection',
  'Ligados à saída':
    'Connected to the output',
  'Acionam':
    'Drive',
  'Recebem':
    'Receive',
  '+{0} não mostrados':
    '+{0} not shown',
  'saída:':
    'output:',
  '{0} porta(s) · {1} fonte/dreno':
    '{0} gate(s) · {1} source/drain',
  'Vizinhança de {0}: {1} acionam o nó · {2} recebem o nó. Clique num símbolo para andar pelo circuito; clique num fio para ver o nó.':
    'Neighbourhood of {0}: {1} drive the node · {2} receive the node. Click a symbol to walk through the circuit; click a wire to see the node.',
  'Vizinhança de {0}: {1} acionam as entradas · {2} ligados à saída. Clique num símbolo para andar pelo circuito; clique num fio para ver o nó.':
    'Neighbourhood of {0}: {1} drive the inputs · {2} connected to the output. Click a symbol to walk through the circuit; click a wire to see the node.',
  'Selecione um transistor, uma porta lógica, um nó ou um pad para ver a vizinhança dele.':
    'Select a transistor, a logic gate, a node or a pad to see its neighbourhood.',
};
