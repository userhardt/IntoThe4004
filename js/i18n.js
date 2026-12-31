// O idioma da página. Os textos são escritos em português no código; com ?lang=en (ou depois do
// botão "English") cada um é procurado em en.js. As entradas são frases ou parágrafos, com {0}, {1}…
// onde entram os valores. O que não tem entrada fica em português e é listado em
// window.__untranslated (com ?lang=en, a lista deve ficar vazia).
import { EN } from './en.js';

const asked = new URLSearchParams(location.search).get('lang');
let kept = null;
try { if (asked) localStorage.setItem('into4004.lang', asked === 'en' ? 'en' : 'pt'); kept = localStorage.getItem('into4004.lang'); } catch { /* sem armazenamento: vale o endereço */ }
export const LANG = (asked || kept) === 'en' ? 'en' : 'pt';
const en = LANG === 'en', missing = new Set();
if (en) window.__untranslated = missing;

const SPLIT = /(<\/?(?:p|h2|h3|ul|ol|li|div|label|br|button|span|input|table|tr|td|th)\b[^>]*>)/;
function segment(s) {
  const key = s.trim().replace(/\s+/g, ' ');
  if (!key) return s;
  const hit = EN[key];
  if (hit === undefined) { if (/[a-zà-ú]{4,}/.test(key.replace(/<[^>]*>/g, ''))) missing.add(key); return s; }
  return s.match(/^\s*/)[0] + hit + s.match(/\s*$/)[0];
}
const translate = (s) => s.split(SPLIT).map((x, i) => (i % 2 ? x : segment(x))).join('');
// tr('texto') ou tr`texto com ${valores}`
export function tr(s, ...v) {
  if (typeof s === 'string') return en ? translate(s) : s;
  if (!en) return s.reduce((a, x, i) => a + v[i - 1] + x);
  return translate(s.reduce((a, x, i) => a + `{${i - 1}}` + x)).replace(/\{(\d+)\}/g, (_, i) => v[i]);
}
// troca, nos objetos da lista, os campos de texto pedidos
export function trFields(list, ...fields) {
  if (en) for (const o of list) for (const f of fields) if (typeof o[f] === 'string') o[f] = translate(o[f]);
  return list;
}
// separador decimal e números com milhar
export const decimal = (s) => (en ? s : s.replace('.', ','));
export const LOCALE = en ? 'en-US' : 'pt-BR';

// os textos do index.html
if (en) {
  document.documentElement.lang = 'en';
  const btn = document.getElementById('langBtn');
  btn.lang = 'pt-BR';
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('script, #langBtn, #sources .sbox > :not(h2)') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  while (walk.nextNode()) walk.currentNode.nodeValue = segment(walk.currentNode.nodeValue);
  for (const a of ['title', 'aria-label', 'placeholder']) for (const e of document.querySelectorAll(`body [${a}]:not(#langBtn)`)) e.setAttribute(a, segment(e.getAttribute(a)));
  btn.innerHTML = '<span class="long">Português</span><span class="short">PT</span>';
  btn.title = 'Esta página em português';
  // "Dados e fontes" é uma página de texto à parte, traduzida em sources.en.html
  fetch(`sources.en.html${new URL(import.meta.url).search}`).then((r) => (r.ok ? r.text() : Promise.reject(r.status))).then((html) => {
    const box = document.querySelector('#sources .sbox');
    while (box.lastElementChild.tagName !== 'H2') box.lastElementChild.remove();
    box.insertAdjacentHTML('beforeend', html);
    // nome da coluna em cada célula (a tabela vira cartões em tela estreita), como faz o index.html
    for (const table of box.querySelectorAll('table')) {
      const names = [...table.querySelectorAll('thead th')].map((th) => th.textContent);
      for (const row of table.querySelectorAll('tbody tr')) [...row.children].forEach((td, i) => { if (names[i]) td.dataset.label = names[i]; });
    }
  }).catch((e) => console.warn('sources.en.html', e));
}

// o outro idioma: a mesma vista (o endereço guarda a vista no #), carregada de novo
document.getElementById('langBtn').addEventListener('click', () => {
  const u = new URL(location.href);
  u.searchParams.set('lang', en ? 'pt' : 'en');
  location.href = u.href;
});
