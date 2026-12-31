// O que os testes têm em comum. O aplicativo não tem um modo de teste: tudo é observado pelo que o visitante
// vê (painel, barra de escala, desenho) e pelo link da vista, que guarda a câmera e a seleção
// (#@x,y,distância,…&s=seleção).
//
// As máscaras são mais de 100 mil caixas: sem placa de vídeo, cada quadro delas leva mais de 1 s e ocupa todos os
// núcleos. Só os testes que olham o desenho (projeto "desenho") pintam a cena; nos outros (projeto "pagina")
// roda a mesma lógica, a 60 quadros por segundo, sem pintar.
import { test as base, expect } from '@playwright/test';

export { expect };

export const test = base.extend({
  paint: [false, { option: true }],
  context: async ({ context, paint }, use) => {
    // O Cloudflare Web Analytics recusa os envios vindos do servidor local, o que apareceria como erro no
    // console. Nos testes, o script dele é trocado por um vazio.
    await context.route('https://static.cloudflareinsights.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
    // o desenho 3D fica guardado depois de cada quadro, para os testes poderem lê-lo
    await context.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return get.call(this, type, /^webgl/.test(type) ? { ...options, preserveDrawingBuffer: true, antialias: false } : options);
      };
    });
    if (!paint) await context.addInitScript(() => { for (const f of ['drawElementsInstanced', 'drawElements', 'drawArrays']) WebGL2RenderingContext.prototype[f] = () => { window.paintCalls = (window.paintCalls ?? 0) + 1; }; });
    await use(context);
  },
  // erros de script e mensagens de erro no console reprovam o teste; quem espera um erro esvazia a lista
  errors: [async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await use(errors);
    expect(errors).toEqual([]);
  }, { auto: true }],
});

export const ready = (page) => page.waitForFunction(() => window.appReady || window.loadErrorShown, null, { timeout: 60_000 });
export async function open(page, address = '/') {
  await page.goto(address);
  await ready(page);
  expect(await page.evaluate(() => (window.loadErrorShown ? document.getElementById('loadText')?.textContent ?? document.getElementById('loading').textContent : null))).toBeNull();
  await expect(page.locator('#loading')).toHaveCount(0);                   // enquanto some, ela ainda recebe o cursor e o toque
}
// vista de cima do ponto (x, y) em µm, a "d" µm de distância
export const link = (x, y, d, s, more = '') => `#@${Math.round(x)},${Math.round(y)},${Math.round(d)},0.001,0.000&s=${s}${more}`;
// troca a vista pelo link, sem recarregar a página nem esperar um voo
export const go = (page, hash) => page.evaluate((h) => { history.replaceState(null, '', h); dispatchEvent(new HashChangeEvent('hashchange')); }, hash);
export const frames = (page, n = 2) => page.evaluate((k) => new Promise((ok) => { const f = () => (k-- > 0 ? requestAnimationFrame(f) : ok()); f(); }), n);
export const title = (page) => page.locator('#info h2');
export const selected = (page, key) => expect.poll(() => new URL(page.url()).hash.match(/s=([^&]*)/)?.[1]).toBe(key);
// o que a barra do canto mostra: nível de zoom e altitude em µm
export async function hud(page) {
  const [level, altitude] = (await page.locator('#readout').textContent()).split('\n').map((l) => l.replace(/^[^:]*: /, ''));
  const [n, unit] = altitude.split(' ');
  return { level, altitude: parseFloat(n.replace(',', '.')) * (unit === 'mm' ? 1000 : 1) };
}
// o desenho de um canvas, reduzido a 240 × 135 pixels
export async function picture(page, canvas = '#viewport canvas') {
  await frames(page);
  return page.evaluate((c) => {
    const g = new OffscreenCanvas(240, 135).getContext('2d');
    g.imageSmoothingQuality = 'high';                                      // sem isso, as trilhas finas viram serrilhado
    g.drawImage(document.querySelector(c), 0, 0, 240, 135);
    return [...g.getImageData(0, 0, 240, 135).data];
  }, canvas);
}
// parte dos pixels que muda de um desenho para o outro
export function changed(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
  return n / (a.length / 4);
}
export const colors = (a) => { const s = new Set(); for (let i = 0; i < a.length; i += 4) s.add((a[i] >> 4) << 8 | (a[i + 1] >> 4) << 4 | a[i + 2] >> 4); return s.size; };
// pares de painéis visíveis que se cobrem, e painéis que saem da tela
export const collisions = (page) => page.evaluate(() => {
  const boxes = ['topbar', 'left', 'right', 'hud', 'minimap', 'help', 'credits', 'schbar', 'schlegend'].map((id) => {
    const e = document.getElementById(id), r = e.getBoundingClientRect();
    return { id, r, on: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' };
  }).filter((b) => b.on);
  const bad = boxes.filter(({ r }) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map((b) => `${b.id} fora da tela`);
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 1 && h > 1) bad.push(`${a.id} × ${b.id} (${Math.round(w)} × ${Math.round(h)} px)`);
  }));
  return bad;
});
// um transistor que se vê de cima, sem metal nem contato sobre o meio dele: { id, x, y } em µm
export const visibleDevice = (page) => page.evaluate(async () => {
  const { loadMasks } = await import('/js/masks.js'), { CHIP } = await import('/js/data4004.js');
  const M = await loadMasks(), HX = CHIP.dieW / 2, HZ = CHIP.dieH / 2;
  const mid = (d) => [(d.rect[0] + d.rect[2]) / 2 + HX, (d.rect[1] + d.rect[3]) / 2 + HZ];
  const covered = ([x, y]) => ['metal', 'contact'].some((k) => { const a = M.layers[k], u = x / 1.5, v = y / 1.5; for (let i = 0; i < a.length; i += 5) if (u > a[i] - 2 && u < a[i + 2] + 2 && v > a[i + 1] - 2 && v < a[i + 3] + 2) return true; return false; });
  // num transistor dobrado ou em pente, o meio da caixa pode cair fora do canal
  const inside = (d, [x, y]) => { const a = M.layers.gate; for (let i = 0; i < a.length; i += 5) if (a[i + 4] === d.id && x / 1.5 > a[i] + 1 && x / 1.5 < a[i + 2] - 1 && y / 1.5 > a[i + 1] + 1 && y / 1.5 < a[i + 3] - 1) return true; return false; };
  const d = M.devices.find((q) => q.kind === 'chaveamento' && q.cell >= 0 && inside(q, mid(q)) && !covered(mid(q)));
  return { id: d.id, x: mid(d)[0], y: mid(d)[1] };
});
