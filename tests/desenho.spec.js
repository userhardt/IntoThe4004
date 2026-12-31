// A cena 3D pintada de verdade: cada camada aparece e some, e o link reabre a mesma imagem.
import { test, expect, open, link, go, title, picture, changed, colors } from './comum.js';

const FAR = '#@2029,1476,22000,0.700,0.400&s=package', MID = link(2029, 1476, 4200, 'chip'), NEAR = link(1500, 1500, 420, 'chip');
// cada passo troca uma camada e tem de mudar o desenho; no fim de cada vista, tudo volta ao que era
for (const [name, view, covers, layers] of [
  ['encapsulamento, fios e mapa de blocos', null, [], [['Fios de ligação', FAR], ['Encapsulamento', FAR], ['Mapa de blocos', MID]]],
  ['metal, vidro e óxido', NEAR, [], [['Vidro de passivação'], ['Óxido (isolante)'], ['Metal translúcido (raio-X)'], ['Alumínio (metal)']]],
  ['contatos, polissilício e difusão', NEAR, ['Alumínio (metal)'], [['Contatos'], ['Difusão p+'], ['Polissilício']]],
  ['contatos enterrados e canais', NEAR, ['Alumínio (metal)', 'Polissilício'], [['Contatos enterrados'], ['Canais dos transistores']]],
]) test('camadas: ' + name, async ({ page }) => {
  await open(page, '/' + (view ?? layers[0][1]));
  const box = (n) => page.locator('#layers label').filter({ hasText: new RegExp('^' + n.replace(/[()+]/g, '\\$&') + '$') }).locator('input');
  for (const c of covers) await box(c).uncheck();
  let shown = view ?? layers[0][1], first = await picture(page), now = first;
  expect(colors(first)).toBeGreaterThan(20);
  for (const [layer, from = view] of layers) {
    if (from !== shown) { await go(page, from); shown = from; now = first = await picture(page); }
    await box(layer).click();
    const next = await picture(page);
    expect(changed(now, next), layer).toBeGreaterThan(0.001);        // os fios de ligação são finos
    now = next;
  }
  for (const [layer, from = view] of layers) if (from === shown) await box(layer).click();
  expect(changed(first, await picture(page)), 'de volta ao começo').toBeLessThan(0.0005);
});

test('o link reabre a mesma vista', async ({ page, context }) => {
  await open(page, '/#@2000,1000,9000,0.300,0.200&s=block:data');
  await expect(title(page)).toContainText('Unidade de dados');
  await page.locator('#info [data-act="fly"]').click();
  await expect.poll(() => page.url()).toContain('#@758,1568,');         // o voo chega ao meio do bloco, e o link o acompanha
  const url = page.url(), first = await picture(page);
  const other = await context.newPage();
  await open(other, url);
  await expect(title(other)).toContainText('Unidade de dados');
  expect(changed(first, await picture(other))).toBeLessThan(0.02);
  await other.waitForTimeout(800);                                       // o endereço é reescrito 0,4 s depois
  expect(other.url()).toBe(url);
  await other.close();
});
