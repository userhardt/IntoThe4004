// Testes de navegador do Into the 4004. Sobem um servidor estático na pasta do projeto e abrem o
// aplicativo num Chromium sem janela, com WebGL por software (SwiftShader), como no GitHub Actions.
// Rodar: cd tests && npm install && npx playwright install chromium && npx playwright test
import { defineConfig } from '@playwright/test';

const PORT = 8097, CI = !!process.env.CI;

export default defineConfig({
  testDir: '.',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: CI ? 2 : 3,
  fullyParallel: true,                 // cada teste abre a página do zero; nenhum depende de outro
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    browserName: 'chromium',
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1280, height: 720 },
    actionTimeout: 20_000,
    // o esquema 2D é desenhado pela CPU: na placa de vídeo emulada, cada quadro levava mais de 1 s
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] },
  },
  projects: [
    { name: 'pagina', testMatch: 'pagina.spec.js' },
    // pintar as máscaras ocupa todos os núcleos: um teste por vez e, fora do GitHub (que usa uma máquina para
    // cada projeto), só depois dos outros
    { name: 'desenho', testMatch: 'desenho.spec.js', use: { paint: true }, workers: 1, dependencies: CI ? [] : ['pagina'] },
  ],
  webServer: {
    command: `node servidor.mjs ${PORT}`,               // servidor em Node (tests/servidor.mjs): não precisa de Python
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: !CI,
    timeout: 30_000,
  },
});
