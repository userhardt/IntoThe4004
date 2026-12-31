# Into the 4004 — explorador 3D do processador Intel 4004

[English version](README.en.md)

Um explorador com zoom contínuo do primeiro microprocessador comercial, construído sobre as
**máscaras do Intel 4004**: transparências de referência da Intel, digitalizadas e corrigidas pelo
projeto 4004.com, que as publicou com autorização da Intel. A visita começa no encapsulamento
cerâmico DIP-16, desce até a pastilha de cerca de 4 mm × 3 mm, entra nos blocos funcionais e chega a
cada transistor, com as camadas reais de difusão, polissilício, contatos enterrados, contatos e
alumínio em 3D.

**Abrir no navegador:** <https://userhardt.github.io/IntoThe4004/>

A página está em português e em inglês: o botão **English** / **Português** da barra superior troca
de língua mantendo a vista atual, e a escolha fica guardada. `?lang=en` ou `?lang=pt` no endereço
escolhe a língua direto.

## Como executar

Não precisa instalar nada. No Windows, basta dar dois cliques em:

```
iniciar.bat
```

No macOS, dois cliques em:

```
iniciar.command
```

No Linux, no terminal, dentro da pasta do projeto:

```
./iniciar.sh
```

Ou, no PowerShell (Windows):

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1          # abre http://localhost:8004
```

Se a porta 8004 estiver ocupada, o servidor usa a próxima livre (8005, 8006...) e mostra qual escolheu.

Use um navegador com WebGL (Chrome, Edge, Firefox ou Safari). O Three.js (r160) está em `vendor/`
e os dados já extraídos estão em `data/`, então funciona offline. Abrir o `index.html` direto do
disco (`file://`) não funciona, porque os navegadores bloqueiam módulos ES e `fetch` nesse modo.

No macOS, na primeira vez, o sistema pode bloquear o `iniciar.command` por ter vindo da internet:
clique nele com o botão direito, escolha "Abrir" e confirme. Se os scripts perderem a permissão de
execução (por exemplo, ao copiar a pasta), rode `chmod +x iniciar.sh iniciar.command` ou use
`bash iniciar.sh`.

## Como o servidor funciona

O aplicativo é só um conjunto de arquivos estáticos (HTML, JavaScript, CSS e dados). Ele precisa
ser servido por HTTP porque os navegadores bloqueiam módulos ES (`import`) e `fetch` em páginas
abertas direto do disco (`file://`). Os scripts de início sobem um servidor HTTP mínimo, com o que
já vem no sistema.

### Windows: `serve.ps1`

Servidor escrito em PowerShell, sem nada para instalar:

1. **`iniciar.bat`** entra na pasta do projeto e chama `serve.ps1` com `-ExecutionPolicy Bypass`,
   que libera a execução só desse script, sem mudar a configuração do Windows. Se o servidor
   falhar, a janela fica aberta para mostrar o erro.
2. **Porta:** usa a classe `HttpListener` do .NET em `http://localhost:8004/`. Se a porta estiver
   ocupada, tenta as 19 seguintes e avisa qual escolheu.
3. **Só nesta máquina:** o endereço é `localhost`, então nenhum outro computador da rede consegue
   acessar.
4. **Navegador:** abre a página automaticamente (`-NoBrowser` desliga isso).
5. **Atendimento:** para cada pedido, converte o caminho da URL num arquivo dentro da pasta do
   projeto (`/` vira `index.html`) e devolve o conteúdo com o tipo certo: `.html`, `.js`, `.css`,
   `.json`, `.png`, `.svg`, `.ico`, `.md` e `.txt`. Outros tipos vão como binário genérico.
   - Pedidos que tentam sair da pasta (`../`) ou apontam para arquivos inexistentes recebem 404.
   - O cabeçalho `Cache-Control: no-cache` faz o navegador sempre buscar a versão atual dos
     arquivos depois de uma edição, sem precisar limpar o cache.
   - Um erro num pedido (por exemplo, o navegador cancelou o download de `data/masks.json`) não
     derruba o servidor.
6. **Parar:** `Ctrl+C` ou fechar a janela do PowerShell.

Opções: `serve.ps1 -Port 9000` escolhe outra porta inicial; `serve.ps1 -NoBrowser` não abre o
navegador.

### Linux e macOS: `iniciar.sh`

1. **`iniciar.command`** (macOS) só chama o `iniciar.sh`. O Finder abre arquivos `.command` no
   Terminal, por isso basta dar dois cliques.
2. **Porta:** a mesma regra do Windows: começa em 8004 e, se estiver ocupada, tenta as 19 seguintes.
3. **Servidor:** usa o módulo `http.server` do Python 3, que já vem no Linux e no macOS, ajustado
   para se comportar como o `serve.ps1`: só `127.0.0.1`, `Cache-Control: no-cache`, os mesmos tipos
   de arquivo, 404 para pastas e caminhos fora do projeto, e um pedido com erro não derruba o
   servidor.
   - Sem Python 3, tenta, nesta ordem, o Ruby, o PHP e o BusyBox (sem o `no-cache`).
   - No macOS sem as ferramentas de linha de comando da Apple, o `python3` do sistema é só um
     atalho para o instalador. O script percebe isso e passa para o Ruby, que o macOS ainda inclui.
4. **Navegador:** abre a página com `open` (macOS) ou `xdg-open` (Linux).
5. **Parar:** `Ctrl+C` ou fechar o Terminal.

Opções: `./iniciar.sh -p 9000` escolhe outra porta inicial; `./iniciar.sh -n` não abre o
navegador; `./iniciar.sh --ajuda` mostra as opções.

Qualquer outro servidor estático também funciona, por exemplo `python3 -m http.server` ou
`npx serve`, desde que seja aberto na pasta do projeto.

## Níveis de escala

O zoom é um só, contínuo, sem troca de cena: a vista desce do encapsulamento até cada transistor, e
o nível atual aparece no canto inferior esquerdo. Ao lado da vista 3D, o esquema elétrico mostra o
mesmo circuito em 2D. A escala abaixo é a altura aproximada da área visível na tela.

| Nível | Escala | Conteúdo | Base |
|---|---|---|---|
| Encapsulamento | acima de 11 mm | DIP-16 cerâmico com a cavidade aberta, pinos e fios de ligação de 25 µm | Modelo ilustrativo (dimensões padrão do DIP) |
| Pastilha inteira | 11 mm a 2,8 mm | Pastilha de cerca de 4,06 × 2,95 mm (escala estimada), 17 pads com os rótulos gravados no metal, mapa dos 15 blocos funcionais | Máscaras reais; fronteiras dos blocos documentadas, identificadas ou aproximadas |
| Blocos funcionais | 2,8 mm a 0,7 mm | Registradores de índice, pilha de endereços, decodificador de instruções, temporização, unidade de dados (ULA, acumulador), buffers de E/S e controle | Máscaras reais |
| Portas lógicas | 0,7 mm a 0,12 mm | 498 portas reconhecidas na netlist (inversores, NAND, NOR, portas complexas AOI e OAI e drivers de três estados), com saída e entradas | Netlist extraída das máscaras |
| Transistores | 120 µm a 9 µm | 2.308 dispositivos em 3D, com difusão, polissilício, contatos enterrados, contatos e alumínio; ao clicar, os nós elétricos ficam destacados | Máscaras reais |
| Esquema elétrico | vista 2D (tecla `E`) | Circuito inteiro ou vizinhança da seleção, em transistores ou portas lógicas | Netlist extraída das máscaras |

## Controles

- Navegar como num mapa: arrastar move, botão direito gira e inclina, a roda dá zoom no cursor. Duplo clique voa até o objeto.
- **Clicar num transistor** mostra o tipo, W/L estimado, o bloco, a porta lógica a que pertence e os nós de porta, fonte e dreno. Os nós ficam destacados na pastilha: a porta em laranja, fonte e dreno em ciano.
- **Clicar num fio** (metal, poly ou difusão) destaca o nó elétrico inteiro, em todas as camadas. O painel lista os transistores que ele controla e os que estão ligados a ele e, quando o nó segue um sinal conhecido, mostra o nome dele, como `ACC.0` ou `¬ACC.0`.
- **Portas lógicas** são reconhecidas na netlist: carga + transistores que levam a saída a VSS (inversor, NAND-n, NOR-n e as portas complexas: AOI, soma de produtos invertida, e OAI, produto de somas invertido). Nove delas são drivers de três estados: os pinos D0–D3, as quatro linhas do barramento interno e um nó pré-carregado. Elas não têm expressão lógica, porque outro circuito também aciona a saída; o painel mostra o que a leva a VDD e a VSS.
- Camadas liga/desliga (com uma dica sobre cada uma), metal translúcido (raio-X), óxido e vidro de passivação, exagero vertical de 1× a 25×, mapa de blocos.
- **Esquema elétrico** (botão `3D | Esquema` ou tecla `E`): o circuito inteiro desenhado como um esquema de eletrônica, em 2D.
  - *Nível de transistores*: cada um dos 2.308 dispositivos vira um símbolo: pMOS (com bolha na porta), carga como resistor, capacitor de bootstrap e proteção ESD. VDD aparece como barra e VSS como terra, sem fio.
  - *Nível lógico* (tecla `L`): as 498 portas reconhecidas viram NOT, NAND, NOR, AOI, OAI ou TRI (drivers de três estados). A função aparece como expressão, por exemplo `¬(A·B + C)`. Os transistores de passagem, as memórias dinâmicas e os capacitores continuam como transistores.
  - Cada símbolo fica na posição física dele na pastilha. Um passo de relaxação só afasta os que se sobrepõem (deslocamento mediano de ~4 µm), então os blocos continuam onde estão no chip. Os fios seguem a netlist: árvore geradora mínima de cada nó, com traçado ortogonal e pontos de junção. Os sinais com mais de 28 ligações (clocks, temporização) aparecem como rótulos, como num esquema real; "Todos os fios" desenha também esses fios.
  - *Vizinhança* (botão "Circuito inteiro | Vizinhança", tecla `V`, ou "Esquema da vizinhança" no painel): um esquema limpo só da seleção, desenhado da esquerda para a direita. À esquerda ficam quem aciona as entradas, no meio a seleção e à direita o que está ligado à saída. Para um nó: quem o aciona → quem o recebe. Os fios correm em trilhas verticais com o nome do nó. Ligações que saem da vizinhança viram rótulos. Cada coluna mostra no máximo 32 itens; o excedente é indicado. Clicar num símbolo leva a vizinhança até ele, o que permite andar pelo circuito porta a porta, nos dois níveis.
  - A seleção é a mesma do 3D: o símbolo escolhido aparece em amarelo, o nó da porta em laranja e os de fonte/dreno em ciano. "Foco na seleção" apaga o resto. Passe o mouse para ver o nome dos nós e clique num fio para seguir o sinal. Há também fundo de papel ou escuro.
- **Dados e fontes** (barra superior): origem de cada dado, licenças e créditos e bibliografia, como nas seções abaixo.
- **English / Português** (barra superior): a outra língua, na mesma vista. Em telas estreitas o botão mostra só `EN` ou `PT`.
- **Celular e telas estreitas** (até 760 px): o botão ☰ abre a navegação e as camadas, o painel de informação vira uma folha na parte de baixo (a seta a recolhe) e o minimapa e a ajuda saem da tela. A cena e o esquema ficam centrados na área livre entre a barra superior e a folha, e a vista inicial é enquadrada para a tela em pé. No 3D, um dedo move e dois dedos dão zoom e giram; no esquema, um dedo move e dois dedos dão zoom (pinça). Dois toques rápidos fazem o papel do duplo clique. No esquema, a folha recolhida continua recolhida ao selecionar outro símbolo (a faixa mostra o nome da seleção); no 3D, uma nova seleção a reabre.
- **Janelas baixas** (notebook pequeno, celular deitado): até 700 px de altura, a legenda do esquema fica compacta; até 610 px, ela sai da tela; até 560 px, sai também o minimapa. Assim nada cobre o painel de informação.
- Árvore de navegação, busca (`ULA`, `R7`, `ACC.0`, `pino 9`, `VDD`, `#1234`, `nó 56`; em inglês, `ALU`, `pin 9`, `node 56`), minimapa com a imagem real das máscaras, escala e altitude (medidas no topo da camada visível mais alta, no centro da tela) e link compartilhável (`#@x,y,dist,incl,azim&s=dev:700`, mais `?lang=en` para o inglês).

## Dados: máscaras e netlist extraída

`tools/import-masks.ps1` baixa de www.4004.com o pacote do analisador de Lajos Kintli
(`i400x_analyzer_20210324.zip`) e lê as cinco camadas do 4004 (`i4004-diffusion/poly/metal/vias/contacts.bmp`,
1968 × 2706 pixels). O arquivo `vias` traz os contatos entre o metal e as camadas de baixo, e o
`contacts`, os contatos enterrados. O pacote não informa a escala; o projeto adota 1,5 µm por pixel. Em seguida extrai a netlist com o código C# de
`tools/MaskImporter.cs`, que o próprio PowerShell compila sem dependências:

- **porta (canal)** = poly ∧ difusão ∧ ¬contato enterrado
- **difusão condutora** = difusão ∧ ¬porta
- **nós** = componentes conexos de metal, poly e difusão, unidos pelos contatos (metal↔poly/difusão) e pelos contatos enterrados (poly↔difusão)
- **dispositivos** = componentes conexos de porta; os terminais são os nós de difusão vizinhos

A imagem é girada 90° no sentido horário. Assim o aviso "©intel 71" e os registradores de índice
ficam no canto inferior direito e a ordem dos pads coincide com a dos pinos do DIP visto de cima.

O pacote usado é o de 24/03/2021. O 4004.com anunciou um relançamento em 15/11/2022, mas na consulta feita
por este projeto o link da página ainda levava ao de 2021.

Saídas: `data/masks.json` (cerca de 113 mil retângulos em binário compacto codificado em base64, cada um marcado com o nó ou dispositivo a
que pertence) e `data/netlist.json`.

```
powershell -ExecutionPolicy Bypass -File tools\import-masks.ps1
```

### Validação

A extração reproduz **exatamente** a contagem da netlist publicada por Kintli a partir do layout:

| Categoria | Extraído | Kintli (layout) |
|---|---:|---:|
| Transistores (chaveamento + passagem + carga com bootstrap + pull-up acionado) | 1.033 + 604 + 66 + 104 = **1.807** | 1.807 |
| Resistores de carga (porta em VDD) | **427** | 427 |
| Capacitores de bootstrap | **66** | 66 |
| Proteção ESD | **8** | 8 |
| **Total** | **2.308** | 2.308 |

Outras contagens: a Intel e a Wikipedia falam em 2.300 transistores e a
[WikiChip](https://en.wikichip.org/wiki/4004), em 2.250. As 2.308 daqui são todas as portas sobre difusão,
inclusive as que servem de resistor de carga, capacitor ou proteção ESD; sem os 66 capacitores são 2.242.

Os pads foram identificados pelos rótulos gravados no próprio metal (T, C, S, G, φ1, φ2, D0–D3,
R0–R3, RM, V), e a posição de cada um coincide com a foto da pastilha que traz os nomes dos pinos no
manual do MCS-4 da Intel (1974). Os dois pads "G" caem no mesmo nó, VSS.

Das 778 janelas de contato enterrado, 7 não têm polissilício e difusão sobrepostos: 6 são pixels isolados
e uma mede 13 × 11 pixels. Elas não ligam nada e ficaram como estão na máscara.

### Testes

```
node tools/test.mjs
```

Precisa só do Node 22.7 ou mais novo e leva alguns segundos. Confere as contagens acima, as linhas de
memória, os pads e os blocos e simula a netlist, transistor a transistor: o chip simulado executa as 46
instruções em programas ao acaso e é comparado, ciclo a ciclo, com um emulador escrito pelo manual do
MCS-4 (endereços, SRC, escritas, CM-ROM, CM-RAM e SYNC). Na mesma simulação, cada expressão lógica
mostrada na tela e cada nome de sinal são conferidos. A simulação é lógica, sem tempos nem tensões.

A página tem os seus próprios testes, na pasta `tests/` ([Playwright](https://playwright.dev/), num Chromium sem
janela e com WebGL por software). Eles conferem o carregamento e as mensagens de erro, a versão dos arquivos
(`?v=`), o zoom do encapsulamento ao transistor, o clique, a árvore, a busca, o link da vista, o esquema elétrico,
a versão em inglês (nenhum texto sem tradução), os painéis em vários tamanhos de janela e no celular, os gestos de
toque e o desenho de cada camada. Qualquer erro de script ou mensagem de erro no console reprova o teste.

```
cd tests
npm install
npx playwright install chromium
npx playwright test
```

O GitHub Actions roda os dois conjuntos a cada envio e pull request (`.github/workflows/testes.yml`).

## Precisão

**Real (das máscaras):** toda a geometria, todos os 2.308 dispositivos, os 1.081 nós ligados a eles
e a conectividade, a posição dos pads, o logotipo e o texto "4004". A netlist tem ainda 19 peças de
metal soltas, sem dispositivo, que formam quatro inscrições: "F.F." (as iniciais de Federico Faggin),
"4004", "© intel TM 71" e uma marca redonda, cuja função as fontes usadas não dizem.

**Interpretado:**
- *Escala.* As máscaras não trazem medidas em µm. Com 1,5 µm por pixel, a pastilha fica com 4,06 × 2,95 mm (12,0 mm²), de acordo com os 12 mm² publicados pelo [Computer History Museum](https://www.computerhistory.org/revolution/artifact/285/1528). Todas as medidas em µm do aplicativo dependem desse valor.
- *Fronteiras dos blocos funcionais.* Os registradores de índice (posição documentada) e a pilha de endereços (matriz regular, confirmada pelo esquemático: PC0–PC3 × 12 bits) são inequívocos. Os demais blocos foram delimitados pela posição relativa no esquemático e pela estrutura visível, conferidos pela simulação da netlist, e a interface os marca como "fronteira aproximada".
- *Nomes de sinais.* Além dos nós ligados a pads (D0–D3, VDD, VSS, φ1…), 192 sinais internos têm nome, em 336 nós: estados do ciclo, barramento interno, OPR/OPA, acumulador, carry, TMP, DCL, ponteiro e palavras da pilha, registradores e linhas do decodificador. Foram achados pela simulação: o nó teve sempre o valor do sinal, ou sempre o contrário (`¬`). Isso não garante que seja o mesmo ponto que leva esse nome no esquemático de Kintli. Os outros aparecem como `nó N`.
- *W/L* é estimado calculando a condução no desenho do canal (equação de Laplace, 1 pixel = 1 quadrado), o que vale também para canais dobrados e em pente. W e L são os lados do retângulo com a mesma área e o mesmo W/L. A difusão lateral não entra na conta.
- *Alturas das camadas.* As cinco máscaras dão o contorno de cada camada, e o canal dos transistores é calculado delas. As alturas e espessuras são adotadas, não medidas; mostram o que passa sobre o quê e têm exagero vertical ajustável. As aberturas do vidro de passivação sobre os pads são supostas, porque o pacote não traz essa máscara.

## Estrutura

```
index.html              página, import map e aba "Dados e fontes"; número de versão (?v=) dos
                        arquivos: aumente-o ao publicar uma mudança em css/, js/, data/ ou sources.en.html
sources.en.html         a aba "Dados e fontes" em inglês (tradução da que está no index.html)
favicon.svg             ícone da aba do navegador
og-image.png            imagem da pré-visualização do link (1200 × 630), feita por tools/og-card.html
css/style.css           interface
js/i18n.js              língua da página (?lang=en, botão "English"): tr() procura cada texto em en.js
js/en.js                os textos da página em inglês, pela chave do texto em português
js/data4004.js          arquitetura: pinos/pads, blocos, estados, instruções, fontes
js/masks.js             leitura de masks.json/netlist.json, pads, classificação, portas lógicas
js/signals.js           nomes dos sinais internos por nó (gerado por tools/test.mjs --sinais)
js/package.js           encapsulamento cerâmico e fios de ligação
js/schematic.js         esquema elétrico 2D: símbolos, portas lógicas, roteamento dos nós
js/main.js              cena 3D, câmera de mapa, voo, seleção de transistor/nó, busca, rótulos, minimapa
data/                   masks.json, netlist.json, LICENSE-masks.txt (gerados pelo importador)
tools/                  import-masks.ps1 + MaskImporter.cs; og-card.html, o cartão de pré-visualização
                        do link (fotografado num navegador sem janela); test.mjs + sim.mjs, os testes
                        e a simulação da netlist (Node)
vendor/three/           Three.js r160 (MIT)
serve.ps1, iniciar.bat  servidor local (Windows)
iniciar.sh              servidor local (Linux e macOS)
iniciar.command         atalho de dois cliques para o macOS
tests/                  testes da página num navegador (Playwright); não fazem parte do aplicativo
.github/workflows/      roda os testes no GitHub Actions a cada envio
LICENSE.txt             licença MIT do código
```

Os textos são escritos em português no código e passam por `tr()`; um texto sem entrada em
`js/en.js` fica em português e é listado em `window.__untranslated` (com `?lang=en` a lista deve
ficar vazia).

## Origem dos dados

| Dado | Origem | Como entrou no projeto | Onde é usado |
|---|---|---|---|
| Máscaras: 5 camadas (difusão, polissilício, alumínio, contatos, contatos enterrados), 1968 × 2706 px, escala estimada em 1,5 µm/px | Transparências de referência da Intel, digitalizadas e corrigidas pelo projeto 4004.com (correções: Tim McNerney e Fred Huettig), no pacote `i400x_analyzer_20210324.zip` do analisador de Lajos Kintli. Máscaras © Intel Corporation | `tools/import-masks.ps1` baixa o pacote e lê os BMPs; `tools/MaskImporter.cs` converte em retângulos → `data/masks.json` | Geometria 3D da pastilha, minimapa, seleção |
| Netlist (2.308 dispositivos, 1.081 nós ligados a eles) | Extraída por este projeto das mesmas máscaras | `tools/MaskImporter.cs` → `data/netlist.json` | Conectividade, portas lógicas, esquema elétrico |
| Contagem de referência: 1.807 transistores + 427 cargas + 66 capacitores + 8 ESD = 2.308 | Netlist de Lajos Kintli, 4004.com | Escrita à mão em `js/data4004.js` | Só para validar a netlist extraída (`tools/test.mjs`) |
| Rótulos dos pads (T, C, S, G, φ1, φ2, D0–D3, R0–R3, RM, V) | Gravados no próprio metal das máscaras | Lidos nas máscaras | Identificação dos pads e dos nós de alimentação |
| Pinagem do DIP-16, sinais, estados A1…X3, 46 instruções, clock, alimentação, processo, projetistas | Manual do MCS-4 da Intel (1974), Wikipedia ("Intel 4004") e materiais de 4004.com | Escritos à mão em `js/data4004.js` | Painel de informações, busca, rótulos |
| Posição dos registradores de índice | The Chip Letter ("The Strangeness of the Intel 4004") | `js/data4004.js` (posição documentada) | Mapa de blocos |
| Pilha de endereços (PC0–PC3 × 12 bits) | Estrutura regular nas máscaras, confirmada pelo esquemático de 4004.com | `js/data4004.js` (identificada) | Mapa de blocos |
| Demais blocos funcionais | Inferidos pela posição relativa no esquemático de 4004.com e pela estrutura visível nas máscaras, conferidos pela simulação da netlist | `js/data4004.js` (fronteira aproximada) | Mapa de blocos |
| Encapsulamento DIP cerâmico e fios de ligação | Modelo ilustrativo com as dimensões padrão do DIP-16 (passo 2,54 mm, fileiras a 7,62 mm) | `js/package.js` | Cena 3D do encapsulamento |
| Textos em português e em inglês | Escritos para este projeto | `js/main.js`, `js/data4004.js`, `js/en.js`, `sources.en.html` | A interface inteira |

**Interpretações deste projeto, sem fonte externa:** a classificação dos dispositivos pela conectividade
(chaveamento, passagem, carga, carga com bootstrap, pull-up, capacitor, ESD), o reconhecimento das portas
lógicas e das suas expressões (NOT, NAND, NOR, AOI, OAI), os nomes dos sinais internos, a escala de 1,5 µm
por pixel, o W/L estimado, as alturas das camadas e o desenho do esquema elétrico.

**Software:** Three.js r160 (MIT), incluído em `vendor/three/`.

## Privacidade

A página conta as visitas com o Cloudflare Web Analytics, um script carregado de
`static.cloudflareinsights.com` (última linha do `index.html`). Segundo a
[Cloudflare](https://blog.cloudflare.com/free-privacy-first-analytics-for-a-better-web/), ele não usa
cookies nem armazenamento local para isso. Bloqueá-lo, ou usar a página sem internet, não muda nada no
aplicativo. O projeto só guarda, no próprio navegador, a língua escolhida.

## Bibliografia

- McNerney, T.; Kintli, L. *Complete artwork, schematics and simulator for the Intel MCS-4
  (4004 family)*. *The Intel 4004 Microprocessor*, 4004.com. <https://www.4004.com/research/mcs4/>
  (licença CC BY-NC-SA 3.0, <https://creativecommons.org/licenses/by-nc-sa/3.0/>).
- Intel Corporation. *License of Intel Corporation's 4004 microprocessor historical material*
  (licença Creative Commons de uso não comercial). Mesmo texto, convertido para UTF-8, em
  `data/LICENSE-masks.txt`.
- Intel Corporation. *MCS-4* (manual do usuário do conjunto MCS-4). 1974. Pinagem na figura 3, foto
  da pastilha com os nomes dos pinos, ciclo de instrução e linhas de comando nas seções II e III.
  <https://deramp.com/downloads/mfe_archive/011-Other%20Computers%20and%20Boards/Intel/MCS-4/MCS-4_Manual.pdf>
- Wikipedia. *Intel 4004*. <https://en.wikipedia.org/wiki/Intel_4004>
- The Chip Letter. *The Strangeness of the Intel 4004*.
  <https://thechipletter.substack.com/p/the-strangeness-of-the-intel-4004>

## Licença

Desenvolvido por Daniel Hardt Lima • Coautoria: Claude Opus 5.6  
<https://github.com/userhardt>

O código e os textos originais deste projeto estão sob a **licença MIT** (`LICENSE.txt`). Ela não
cobre os dados descritos abaixo nem o Three.js (`vendor/three/LICENSE`, MIT).

### Licença dos dados

As máscaras do 4004 são © Intel Corporation. O pacote do analisador diz que a Intel
autorizou a publicação não comercial em novembro de 2009 e traz o texto da licença, de tipo Creative
Commons de **uso não comercial**, num arquivo datado de 23/12/2008 (*License of Intel Corporation's 4004
microprocessor historical material*; o mesmo texto, convertido para UTF-8, está em
`data/LICENSE-masks.txt`), e o site 4004.com publica seus trabalhos sob
**CC BY-NC-SA 3.0** (<https://creativecommons.org/licenses/by-nc-sa/3.0/>). Este projeto segue a
mais restritiva das duas: atribuição, uso não comercial e compartilhamento pela mesma licença.
As imagens das máscaras e o analisador são de Tim McNerney e Lajos Kintli (4004.com).
`data/masks.json` e `data/netlist.json` são obras derivadas e são distribuídos sob a mesma licença,
CC BY-NC-SA 3.0.
Por isso o projeto deve continuar **sem fins comerciais**: sem anúncios, cobrança ou venda.
Este projeto é independente, não é afiliado nem endossado pela Intel, e "Intel" é marca da Intel
Corporation. O mesmo aviso aparece no rodapé, no canto inferior direito do aplicativo, e em "Dados e fontes" → "Licenças e créditos" (em telas com menos de 900 px o rodapé não cabe e o aviso fica só ali). A origem de cada dado está em "Origem dos dados", acima, e na aba "Dados e fontes" do aplicativo.
