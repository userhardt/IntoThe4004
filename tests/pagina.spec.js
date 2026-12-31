// A página num navegador de verdade: carregamento, navegação, busca, esquema elétrico, idiomas, tamanhos de tela e
// celular. Os dados do chip são conferidos à parte, sem navegador, por tools/test.mjs.
import { test, expect, ready, open, link, go, frames, title, selected, hud, picture, changed, colors, collisions, visibleDevice } from './comum.js';

// ---------------------------------------------------------------------
//  Carregamento
// ---------------------------------------------------------------------
test('carrega o chip e mostra os números do README', async ({ page }) => {
  await open(page);
  await expect(page.locator('#loading')).toHaveCount(0);
  await expect(title(page)).toHaveText('DIP cerâmico de 16 pinos (C4004)');
  await page.locator('#tree [data-k="chip"]').click();
  await expect(title(page)).toHaveText('Intel 4004');
  for (const [row, value] of [['Dispositivos (portas sobre difusão)', '2.308'], ['Nós elétricos', '1.081'], ['Instruções', '46']])
    await expect(page.locator('#info tr', { has: page.getByText(row, { exact: true }) })).toContainText(value);
});

test('sem os dados do chip, a página explica o erro e o botão recarrega', async ({ page, errors }) => {
  for (const [lang, message, button] of [['pt', 'Não foi possível carregar as máscaras do 4004', 'Recarregar'], ['en', 'The 4004 masks could not be loaded', 'Reload']]) {
    await page.route('**/data/masks.json*', (r) => r.fulfill({ status: 404, body: '' }));
    // o outro arquivo chega depois do erro: a contagem dele não pode apagar a mensagem
    await page.route('**/data/netlist.json*', async (r) => { await new Promise((ok) => setTimeout(ok, 400)); await r.continue(); });
    const late = page.waitForEvent('requestfinished', (r) => r.url().includes('netlist.json'));
    await page.goto('/?lang=' + lang);
    await ready(page);
    await late;
    await frames(page, 5);
    await expect(page.locator('#loading')).toContainText(message);
    await page.unrouteAll();
    await page.locator('#loading .reload', { hasText: button }).click();
    await page.waitForFunction(() => window.appReady, null, { timeout: 60_000 });
  }
  errors.length = 0;                   // aqui os erros no console são esperados
});

test('sem WebGL, a página diz o que falta', async ({ page, errors }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return /^webgl/.test(t) ? null : get.call(this, t, o); }; });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('#loading')).toContainText('não oferece WebGL');
  errors.length = 0;
});

// O GitHub Pages deixa o navegador guardar cada arquivo por 10 min: um arquivo pedido sem a versão, ou com
// outra, misturaria a página nova com scripts antigos.
test('todos os arquivos do projeto são pedidos com a mesma versão (?v=)', async ({ page }) => {
  const asked = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (/^\/(js|css|data)\/|sources\.en\.html$/.test(u.pathname)) asked.push([u.pathname, u.searchParams.get('v')]); });
  await open(page, '/?lang=en');
  await expect(page.locator('#sources h3').first()).toHaveText('Data sources');
  const names = asked.map(([p]) => p);
  for (const f of ['/css/style.css', '/js/main.js', '/js/en.js', '/js/signals.js', '/data/masks.json', '/data/netlist.json', '/sources.en.html']) expect(names).toContain(f);
  const version = asked[0][1];
  expect(version).toMatch(/^\d+$/);
  expect(asked.filter(([, v]) => v !== version)).toEqual([]);
});

// ---------------------------------------------------------------------
//  Navegação em 3D
// ---------------------------------------------------------------------
test('a roda vai do encapsulamento aos transistores sem atravessar o metal, e R volta', async ({ page }) => {
  await open(page);
  await page.mouse.move(600, 400);
  const levels = [];
  let last = null;
  for (let i = 0; i < 80; i++) {
    await page.mouse.wheel(0, -300);
    await frames(page, 1);
    last = await hud(page);
    expect(last.altitude).toBeGreaterThan(0);
    if (levels.at(-1) !== last.level) levels.push(last.level);
    if (last.level === 'Transistores' && i % 5 === 0 && last.altitude < 40) break;
  }
  expect(levels).toEqual(['Encapsulamento', 'Pastilha inteira', 'Blocos funcionais', 'Portas lógicas', 'Transistores']);
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -600);     // insiste: a câmera para acima do metal
  await frames(page, 6);
  last = await hud(page);
  expect(last.level).toBe('Transistores');
  expect(last.altitude).toBeGreaterThan(0);
  await page.keyboard.press('r');
  await expect.poll(async () => (await hud(page)).level).toBe('Encapsulamento');
  await selected(page, 'package');
});

test('clique seleciona transistor, pad e bloco; arrastar não seleciona; clique duplo voa', async ({ page }) => {
  await open(page);
  const d = await visibleDevice(page);
  await go(page, link(d.x, d.y, 160, 'chip'));
  await frames(page);
  await page.mouse.click(640, 360);
  await selected(page, 'dev:' + d.id);
  await expect(page.locator('#info .kind')).toHaveText('Dispositivo #' + d.id);
  await expect(page.locator('#crumbs a').last()).toHaveText('Dispositivo #' + d.id);
  // "Subir um nível": transistor → porta lógica → bloco → pastilha → encapsulamento
  const kinds = [];
  for (let i = 0; i < 4; i++) { await page.locator('#info [data-act="up"]').click(); kinds.push((await page.locator('#info .kind').textContent()).split(' · ')[0]); }
  expect(kinds).toEqual(['Porta lógica', 'Bloco funcional', 'Microprocessador', 'Encapsulamento']);

  // os blocos, de longe: um clique escolhe, o duplo voa até lá
  await go(page, link(900, 1500, 6000, 'chip'));
  await frames(page);
  await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.move(560, 330, { steps: 4 }); await page.mouse.up();
  await frames(page, 4);
  await expect(title(page)).toHaveText('Intel 4004');
  await go(page, link(900, 1500, 6000, 'chip'));
  await frames(page);
  await page.mouse.click(640, 360);
  await selected(page, 'block:data');
  const before = (await hud(page)).altitude;
  await page.mouse.dblclick(640, 360);
  await expect.poll(async () => (await hud(page)).altitude).toBeLessThan(before * 0.8);
  await expect(title(page)).toContainText('Unidade de dados');
});

// O arredondamento do OrbitControls já fez a câmera "andar" 2e-13 µm por quadro, sem parar, em alguns lugares.
test('depois do voo a câmera para: o link é gravado e a cena não é mais redesenhada', async ({ page }) => {
  await open(page);
  for (const key of ['cell:10', 'dev:1234', 'pad:9', 'row:regs:3', 'net:56']) {
    await go(page, link(1500, 1500, 400, key));
    await page.locator('#info [data-act="fly"]').click();
    await expect.poll(() => page.url(), key).not.toContain('@1500,1500,');
    await page.waitForTimeout(500);
    const calls = await page.evaluate(() => window.paintCalls);
    expect(calls).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.paintCalls) - calls, key).toBe(0);
  }
});

test('a árvore abre cada parte e a marca', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const bad = [], keys = [...document.querySelectorAll('#tree [data-k]')].map((e) => e.dataset.k);
    for (const k of keys) {
      const e = document.querySelector(`#tree [data-k="${k}"]`);
      e.click();
      const name = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim().replace(/^\d+ · /, '');
      const h2 = document.querySelector('#info h2').textContent.trim();
      const crumb = document.querySelector('#crumbs a:last-child').textContent;
      if (!e.classList.contains('sel')) bad.push(`${k}: não ficou marcada`);
      if (!/^(package|chip)$/.test(k) && !(h2.includes(name) && crumb.includes(name))) bad.push(`${k}: "${name}" abriu "${h2}" (${crumb})`);
    }
    return { bad, n: keys.length };
  });
  expect(r.bad).toEqual([]);
  expect(r.n).toBe(52);                // encapsulamento, pastilha, 15 blocos, 12 linhas de memória, 17 pads, 4 inscrições, VDD e VSS
});

test('um link estragado abre a página assim mesmo', async ({ page }) => {
  for (const [bad, name] of [['#@abc', 'DIP'], ['#@1,2', 'DIP'], ['#s=dev:1', 'DIP'], ['#@2029,1476,20000,0.6,0.4&s=dev:999999', ''], ['#@2029,1476,20000,0.6,0.4&s=row:regs:99', ''], ['#@-9e9,1476,1,9,0.4&s=package', '']]) {
    await page.goto('about:blank');
    await open(page, '/' + bad);
    await expect(title(page), bad).toContainText(name);
    expect((await hud(page)).altitude, bad).toBeGreaterThan(0);
  }
});

test('rótulos e exagero vertical', async ({ page }) => {
  await open(page);
  await go(page, link(2029, 1476, 4200, 'chip'));
  await expect(page.locator('#labels .lbl.block:visible').first()).toBeVisible();
  await page.locator('#layers label', { hasText: 'Rótulos' }).locator('input').uncheck();
  await expect(page.locator('#labels .lbl:visible')).toHaveCount(0);
  await page.locator('#exag').fill('20');
  await expect(page.locator('#exVal')).toHaveText('20×');
});

// ---------------------------------------------------------------------
//  Busca
// ---------------------------------------------------------------------
test('a busca acha blocos, registradores, pinos, sinais, dispositivos e nós', async ({ page }) => {
  await open(page);
  const search = page.locator('#search');
  for (const [text, kind, name] of [
    ['ula', 'Bloco funcional', 'Unidade de dados'], ['CONDICAO', 'Bloco funcional', 'Controle de registradores e condição'], ['XCH', 'Bloco funcional', 'Decodificador de instruções'],
    ['R7', 'Linha de memória', 'R6'], ['pc2', 'Linha de memória', 'PC2'], ['pino 9', 'Pad de ligação', 'RESET'], ['federico', 'Inscrição no metal', 'F.F.'],
    ['ACC.0', 'Nó elétrico', 'ACC.0'], ['#1234', 'Dispositivo #1234', ''], ['nó 56', 'Nó elétrico #56', ''], ['no 56', 'Nó elétrico #56', ''], ['vdd', 'Pad de ligação', 'VDD'], ['ground', 'Nó elétrico', 'VSS'],
  ]) {
    await search.fill(text);
    await search.press('Enter');
    await expect(page.locator('#info .kind'), text).toContainText(kind);
    await expect(title(page), text).toContainText(name);
    await expect(page.locator('#results')).toBeHidden();
  }
  // setas, Esc, clique num resultado e busca sem resultado. A lista some 0,15 s depois de uma escolha: ninguém
  // digita de novo antes disso, mas o teste digitaria
  const type = async (text) => { await page.waitForTimeout(250); await search.fill(text); };
  await type('registradores');
  const second = await page.locator('#results li').nth(1).evaluate((e) => e.firstChild.textContent);
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(title(page)).toContainText(second);
  await type('pino 1');
  await page.locator('#results li', { hasText: 'Pino 1:' }).click();
  await expect(page.locator('#info .kind')).toHaveText('Pad de ligação · pino 1');
  await type('xyzzy');
  await expect(page.locator('#results')).toHaveText('Nada encontrado');
  await search.press('Enter');
  await search.press('Escape');
  await expect(page.locator('#results')).toBeHidden();
  await expect(page.locator('#info .kind')).toHaveText('Pad de ligação · pino 1');
  // e a câmera chega ao que foi escolhido
  await search.fill('#1234');
  await search.press('Enter');
  await selected(page, 'dev:1234');
  await expect.poll(async () => (await hud(page)).altitude).toBeLessThan(400);
  await expect(page.locator('#labels .selbadge')).toContainText('#1234');
});

// ---------------------------------------------------------------------
//  Esquema elétrico
// ---------------------------------------------------------------------
test('esquema: abre com E, muda com cada opção e seleciona no clique', async ({ page }) => {
  await open(page);
  const d = await visibleDevice(page), sheet = '#schcanvas';
  await go(page, link(d.x, d.y, 400, 'dev:' + d.id));
  await page.keyboard.press('e');
  await expect(page.locator('#schematic')).toBeVisible();
  await page.waitForTimeout(900);                                          // o enquadramento leva 0,65 s
  const settled = async () => { let a = await picture(page, sheet); for (;;) { await page.waitForTimeout(150); const b = await picture(page, sheet); if (!changed(a, b)) return b; a = b; } };
  let now = await settled();
  expect(colors(now)).toBeGreaterThan(5);
  // o transistor escolhido está no meio da área livre: o cursor o descreve e o clique o seleciona de novo
  const mid = await page.evaluate(() => {
    const r = (id) => document.getElementById(id).getBoundingClientRect();
    return [(r('left').right + 8 + r('right').left - 8) / 2, (r('schbar').bottom + 10 + innerHeight - 12) / 2];
  });
  await page.mouse.move(...mid);
  await expect(page.locator('#schtip')).toContainText('#' + d.id);
  await go(page, link(d.x, d.y, 400, 'chip', '&v=sch'));
  await expect(title(page)).toHaveText('Intel 4004');
  await page.mouse.click(...mid);
  await expect(page.locator('#info .kind')).toHaveText('Dispositivo #' + d.id);
  await page.mouse.move(mid[0], 5);
  now = await settled();
  for (const [name, act] of [
    ['Portas lógicas', () => page.locator('#schLevel [data-l="logic"]').click()], ['Transistores (tecla L)', () => page.keyboard.press('l')],
    ['zoom (tecla −)', () => page.keyboard.press('-')], ['Ajustar', () => page.locator('#schFit').click()],
    ['Todos os fios', () => page.locator('#schAll').click()], ['Papel', () => page.locator('#schPaper').click()], ['Foco na seleção', () => page.locator('#schFocus').click()],
  ]) {
    await act();
    await page.waitForTimeout(100);
    const next = await settled();
    expect(changed(now, next), name).toBeGreaterThan(0.0005);
    now = next;
  }
  await page.locator('#schScope [data-s="nb"]').click();
  await expect(page.locator('#schhint')).toContainText('Vizinhança de');
  expect(changed(now, await settled())).toBeGreaterThan(0.01);
  await expect.poll(() => page.url()).toContain(`s=dev:${d.id}&v=sch&nb`);
  await page.keyboard.press('e');
  await expect(page.locator('#schematic')).toBeHidden();
  await expect(page.locator('#info .kind')).toHaveText('Dispositivo #' + d.id);
});

test('os atalhos valem depois de marcar uma caixa ou mexer no exagero, mas não enquanto se digita na busca', async ({ page }) => {
  await open(page);
  const sheet = page.locator('#schematic');
  await page.locator('#layers label', { hasText: 'Rótulos' }).click();
  await page.keyboard.press('e');
  await expect(sheet).toBeVisible();
  await page.locator('#schPaper').click();
  await page.keyboard.press('l');
  await expect(page.locator('#schLevel .on')).toHaveText('Portas lógicas');
  await page.keyboard.press('e');
  await expect(sheet).toBeHidden();
  await go(page, link(1500, 1500, 900, 'block:data'));
  await page.locator('#exag').click();
  await page.keyboard.press('r');
  await selected(page, 'package');
  // na busca, as mesmas letras são texto
  await page.locator('#search').click();
  await page.keyboard.type('ertl+-');
  await expect(page.locator('#search')).toHaveValue('ertl+-');
  await expect(sheet).toBeHidden();
  await selected(page, 'package');
});

test('o link do esquema guarda o nível e a vizinhança', async ({ page }) => {
  await open(page, '/#@1500,1500,400,0.600,0.400&s=cell:10&v=logic&nb');
  await expect(page.locator('#schematic')).toBeVisible();
  await expect(page.locator('#schLevel .on')).toHaveText('Portas lógicas');
  await expect(page.locator('#schScope .on')).toHaveText('Vizinhança');
  await expect(page.locator('#schhint')).toContainText('Vizinhança de');
  await expect(page.locator('#info .kind')).toContainText('Porta lógica');
  await page.locator('#viewsw [data-v="3d"]').click();
  await expect(page.locator('#schematic')).toBeHidden();
  await expect.poll(() => page.url()).not.toContain('v=logic');
});

// ---------------------------------------------------------------------
//  Textos
// ---------------------------------------------------------------------
test('janela "Dados e fontes": abre, segura as teclas e fecha', async ({ page }) => {
  await open(page);
  const box = page.locator('#sources');
  for (const close of [() => page.keyboard.press('Escape'), () => page.locator('.sclose').click(), () => page.mouse.click(6, 400)]) {
    await page.locator('#srcBtn').click();
    await expect(box).toBeVisible();
    await page.keyboard.press('e');                                        // com ela aberta, E não abre o esquema
    await expect(page.locator('#schematic')).toBeHidden();
    await close();
    await expect(box).toBeHidden();
  }
  expect(await box.locator('tbody tr').count()).toBeGreaterThan(8);
});

test('em inglês não sobra texto em português, e trocar de idioma mantém a vista', async ({ page }) => {
  await open(page, '/?lang=en');
  await expect(page.locator('#sources h3').first()).toHaveText('Data sources');
  // cada tipo de seleção, nas duas vistas: tudo da árvore, todos os sinais, uma porta de cada forma e um dispositivo de cada tipo
  const r = await page.evaluate(async () => {
    const { loadMasks } = await import('/js/masks.js'), { SIGNALS } = await import('/js/signals.js'), M = await loadMasks();
    const firsts = (list, by) => [...new Map(list.map((x) => [x[by], x])).values()];
    const keys = [...[...document.querySelectorAll('#tree [data-k]')].map((e) => e.dataset.k), ...firsts(M.cells, 'form').map((c) => 'cell:' + c.id), ...firsts(M.devices, 'kind').map((d) => 'dev:' + d.id),
      ...Object.values(SIGNALS).map((n) => 'net:' + n.split(' ')[0].replace('~', ''))];
    const PT = /[ãõçáéíóúâêôà]|\b(da|das|dos|para|uma|sem|porta|portas|carga|pino|linha|bloco|pastilha|sinal|nenhum)\b/i, found = new Set();
    const look = (k) => {
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('script, style, #langBtn, #credits .author') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
      while (walk.nextNode()) if (PT.test(walk.currentNode.nodeValue)) found.add(`${k}: ${walk.currentNode.nodeValue.trim().slice(0, 90)}`);
      for (const e of document.querySelectorAll('body [title]:not(#langBtn), body [placeholder], body [aria-label]')) for (const a of ['title', 'placeholder', 'aria-label']) if (PT.test(e.getAttribute(a) ?? '')) found.add(`${k} (${a}): ${e.getAttribute(a)}`);
    };
    const show = (h) => { history.replaceState(null, '', h); dispatchEvent(new HashChangeEvent('hashchange')); };
    for (const k of keys) { show(`#@1500,1500,900,0.500,0.400&s=${k}`); look(k); }
    for (const k of keys.filter((q) => !q.startsWith('net:') || q === `net:${M.VDD}`)) for (const v of ['sch', 'logic&nb']) { show(`#@1500,1500,900,0.500,0.400&s=${k}&v=${v}`); look(`${k} ${v}`); }
    return { n: keys.length, found: [...found], untranslated: [...window.__untranslated] };
  });
  expect(r.untranslated).toEqual([]);
  expect(r.found).toEqual([]);
  expect(r.n).toBeGreaterThan(250);

  // rótulos da cena e barra do canto, em cada distância
  for (const [d, level] of [[22000, 'Package'], [6000, 'Whole die'], [2000, 'Functional blocks'], [420, 'Logic gates'], [150, 'Transistors']]) {
    await go(page, link(1500, 1500, d, 'chip'));
    await expect.poll(async () => (await hud(page)).level).toBe(level);
    expect((await page.locator('#labels').innerText()).match(/[^\n]*[ãõçáéíóúâêô][^\n]*/g)).toBeNull();
  }
  // a busca aceita os dois idiomas
  for (const [text, name] of [['accumulator', 'Data unit'], ['acumulador', 'Data unit'], ['node 56', 'node 56'], ['stack pointer', 'stack']]) {
    await page.locator('#search').fill(text);
    await page.locator('#search').press('Enter');
    await expect(page.locator('#info'), text).toContainText(name);
  }

  await go(page, '#@758,1568,3228,0.600,0.420&s=block:data');
  await page.locator('#langBtn').click();
  await page.waitForURL(/lang=pt/);
  await ready(page);
  await expect(title(page)).toContainText('Unidade de dados');
  expect(page.url()).toContain('@758,1568,3228,0.600,0.420&s=block:data');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('pt-BR');
  await open(page, '/');                                                    // a escolha fica guardada
  await expect(page.locator('#srcBtn')).toHaveText('Dados e fontes');
});

// ---------------------------------------------------------------------
//  Tamanhos de tela
// ---------------------------------------------------------------------
test('em janelas de vários tamanhos, nenhum painel cobre outro', async ({ page }) => {
  await open(page);
  const bad = [];
  // a fonte muda com o sistema (Segoe UI só existe no Windows): com uma mais larga, tudo também tem de caber
  for (const font of ['', 'Verdana, "DejaVu Sans", sans-serif']) for (const [w, h] of [[1920, 1080], [1600, 850], [1366, 768], [1280, 720], [1280, 700], [1280, 650], [1280, 625], [1280, 610], [1280, 560], [1280, 480], [1101, 700], [1041, 700], [1024, 768], [901, 700]]) {
    await page.evaluate((f) => (f ? document.documentElement.style.setProperty('--font', f) : 0), font);
    await page.setViewportSize({ width: w, height: h });
    // com o cursor sobre o bloco de nome mais comprido, a barra de escala fica na maior largura
    await go(page, link(758, 1568, 2500, 'chip'));
    await frames(page);
    await page.mouse.move(w / 2 - 1, h / 2 - 1); await page.mouse.move(w / 2, h / 2);
    await expect(page.locator('#readout')).toContainText('Sobre: Unidade de dados');
    for (const c of await collisions(page)) bad.push(`${w} × ${h} com o cursor${font && ', fonte larga'}: ${c}`);
    for (const v of ['', '&v=sch', '&v=sch&nb']) {
      await go(page, link(1500, 1500, 900, 'block:timing', v));             // o painel mais comprido
      await frames(page);
      for (const c of await collisions(page)) bad.push(`${w} × ${h}${v}${font && ', fonte larga'}: ${c}`);
    }
  }
  expect(bad).toEqual([]);
});

test.describe('no celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

  test('nada se cobre, em pé e deitado, e os painéis abrem e recolhem', async ({ page }) => {
    await open(page);
    // o encapsulamento inteiro cabe entre a barra de cima e a folha de informação
    await expect(page.locator('#labels .lbl.pkg:visible').first()).toBeVisible();
    const out = await page.evaluate(() => {
      const top = document.getElementById('topbar').getBoundingClientRect().bottom, end = document.getElementById('right').getBoundingClientRect().top;
      return [...document.querySelectorAll('.lbl.pkg')].filter((e) => e.style.display !== 'none').map((e) => [e.textContent, e.getBoundingClientRect()]).filter(([, r]) => r.top < top || r.bottom > end || r.left < 0 || r.right > innerWidth).map(([t]) => t);
    });
    expect(out).toEqual([]);
    const bad = [];
    for (const [w, h] of [[390, 844], [360, 640], [320, 568], [760, 900], [844, 390], [740, 360]]) {
      await page.setViewportSize({ width: w, height: h });
      for (const v of ['', '&v=sch']) {
        await go(page, link(1500, 1500, 900, 'block:timing', v));
        await frames(page);
        for (const c of await collisions(page)) bad.push(`${w} × ${h}${v}: ${c}`);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (wide > 0) bad.push(`${w} × ${h}${v}: a página rola ${wide} px para o lado`);
      }
    }
    expect(bad).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    await go(page, link(1500, 1500, 900, 'chip'));
    await expect(page.locator('#left')).toBeHidden();
    await page.locator('#navBtn').tap();
    await expect(page.locator('#left')).toBeVisible();
    await page.locator('#tree [data-k="block:decoder"]').tap();
    await expect(page.locator('#left')).toBeHidden();                       // escolher uma parte fecha a navegação
    await expect(title(page)).toContainText('Decodificador de instruções');
    const height = () => page.locator('#right').evaluate((e) => e.offsetHeight);
    const full = await height();
    await page.locator('#infoBtn').tap();
    await expect.poll(height).toBeLessThan(60);
    await page.locator('#infoBtn').tap();
    await expect.poll(height).toBe(full);
    await page.locator('#srcBtn').tap();
    await expect(page.locator('#sources')).toBeVisible();
    expect(await page.locator('#sources .sbox').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('dois dedos aproximam sem selecionar; dois toques voam', async ({ page }) => {
    await open(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    await go(page, link(900, 1500, 9000, 'chip'));
    await frames(page);
    const start = (await hud(page)).altitude;
    await touch('touchStart', [[175, 280], [215, 280]]);                  // encostar e soltar dois dedos não é um clique
    await touch('touchEnd', []);
    await frames(page);
    await expect(title(page)).toHaveText('Intel 4004');
    await touch('touchStart', [[175, 280], [215, 280]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[175 - i * 8, 280], [215 + i * 8, 280]]); await frames(page, 1); }
    await touch('touchEnd', []);
    await expect.poll(async () => (await hud(page)).altitude).toBeLessThan(start * 0.6);
    await expect(title(page)).toHaveText('Intel 4004');

    await go(page, link(900, 1500, 9000, 'chip'));
    await frames(page);
    const y = await page.evaluate(() => (document.getElementById('topbar').getBoundingClientRect().bottom + document.getElementById('right').getBoundingClientRect().top) / 2);
    await expect(async () => {                                              // num quadro lento, os dois toques podem demorar mais que os 0,35 s
      for (let i = 0; i < 2; i++) { await touch('touchStart', [[195, y]]); await touch('touchEnd', []); }
      await page.waitForTimeout(1200);
      expect((await hud(page)).altitude).toBeLessThan(start * 0.8);
    }).toPass();
    await expect(title(page)).toContainText('Unidade de dados');
  });
});
