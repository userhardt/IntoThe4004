// =====================================================================
//  Into the 4004: explorador 3D do processador, com zoom contínuo
//  Geometria e netlist extraídas das máscaras do chip (4004.com).
// =====================================================================
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CHIP, PINS, BLOCKS, BLOCK_BY_ID, MARKS, STATES, INSTRUCTIONS, SOURCES, pxToX, pxToZ } from './data4004.js';
import { loadMasks, clipRects } from './masks.js';
import { SIGNALS } from './signals.js';
import { buildPackage, buildBondWires } from './package.js';
import { createSchematic } from './schematic.js';
import { tr, decimal, LOCALE } from './i18n.js';

const loadingEl = document.getElementById('loading');
// window.showLoadError vem do index.html: troca o "Carregando…" pela mensagem e um botão de recarregar.
const NO_WEBGL = tr('Este navegador ou computador não oferece WebGL, necessário para a visualização 3D. Tente um Chrome, Edge, Firefox ou Safari atualizado e verifique se a aceleração por hardware está ligada.');
function fail(msg, err) { window.showLoadError?.(msg); throw err ?? new Error(msg); }

// Confere o WebGL antes de baixar 1,6 MB de dados que não poderiam ser mostrados.
{
  const c = document.createElement('canvas');
  let gl = null;
  try { gl = c.getContext('webgl2') || c.getContext('webgl'); } catch { /* sem WebGL */ }
  if (!gl) fail(NO_WEBGL);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
}

let M;
try {
  // se um dos arquivos falhar, o outro ainda pode estar chegando: a contagem não apaga a mensagem de erro
  M = await loadMasks((bytes) => { if (!window.loadErrorShown) loadingEl.textContent = tr`Carregando as máscaras do 4004… ${decimal((bytes / 1048576).toFixed(1))} MB`; });
} catch (err) {
  fail(tr`Não foi possível carregar as máscaras do 4004 (${err.message}). Verifique a conexão e recarregue a página.`, err);
}
loadingEl.textContent = tr('Montando a cena…');
const { layers: LYR, nets: NETS, devices: DEV, cells: CELLS, pads: PADS } = M;
const HX = CHIP.dieW / 2, HZ = CHIP.dieH / 2;

// Pilha de camadas, em µm, com y = 0 na superfície do silício (a cena aplica exagero vertical). O contorno
// de cada camada vem das máscaras; as alturas e espessuras são adotadas, não medidas: servem para mostrar
// o que passa sobre o quê. A difusão fica dentro do silício. Entre as camadas há óxido, que é transparente
// aqui (a camada "Óxido" o mostra).
const LAYERS = {
  diff:    { name: 'Difusão p+',        y0: -1.0, y1: 0,  color: 0x8f9b3a },
  gate:    { name: 'Canal (porta)',     y0: -1.0, y1: 0,  color: 0x5c6b22 },
  poly:    { name: 'Polissilício',      y0: 1.0, y1: 1.5, color: 0xbf4a2a },
  buried:  { name: 'Contato enterrado', y0: 0,   y1: 1.2, color: 0x4a1208 },
  contact: { name: 'Contato',           y0: 0,   y1: 2.2, color: 0x5d6270 },
  metal:   { name: 'Alumínio',          y0: 2.2, y1: 3.2, color: 0xd5d9e0 },
};
const GATE_OXIDE = 0.1; // óxido fino entre o canal e o polissilício
const METAL_DIP = 0.45; // quanto o metal afunda onde desce por um contato
for (const l of Object.values(LAYERS)) l.name = tr(l.name);

// índice espacial (grade de 200 µm) para portas e dispositivos
const GRID = 200;
const grid = new Map();
const gkey = (i, j) => i * 10007 + j;
function gridAdd(kind, obj, r) {
  for (let i = Math.floor(r[0] / GRID); i <= Math.floor(r[2] / GRID); i++)
    for (let j = Math.floor(r[1] / GRID); j <= Math.floor(r[3] / GRID); j++) {
      const k = gkey(i, j);
      if (!grid.has(k)) grid.set(k, { cells: [], devs: [] });
      grid.get(k)[kind].push(obj);
    }
}
CELLS.forEach((c) => gridAdd('cells', c, c.rect));
DEV.forEach((d) => gridAdd('devs', d, d.rect));
function near(kind, x, z, rad) {
  const out = new Set();
  for (let i = Math.floor((x - rad) / GRID); i <= Math.floor((x + rad) / GRID); i++)
    for (let j = Math.floor((z - rad) / GRID); j <= Math.floor((z + rad) / GRID); j++) {
      const g = grid.get(gkey(i, j));
      if (g) for (const o of g[kind]) out.add(o);
    }
  return [...out];
}
const inRect = (r, x, z, m = 0) => x >= r[0] - m && x <= r[2] + m && z >= r[1] - m && z <= r[3] + m;

// ---------------------------------------------------------------------
//  Renderizador, cena, câmera, controles
// ---------------------------------------------------------------------
const container = document.getElementById('viewport');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, logarithmicDepthBuffer: true });
} catch (err) {
  fail(NO_WEBGL, err);
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2030, 0.55));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-0.6, 1.0, -0.45);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.5, 600000);
const controls = new MapControls(camera, renderer.domElement);
controls.zoomToCursor = true;
controls.enableDamping = true;
controls.dampingFactor = 0.12;
controls.maxDistance = 90000;
controls.maxPolarAngle = 1.42;
controls.zoomSpeed = 1.3;
controls.screenSpacePanning = false;
// A cena 3D só é redesenhada quando algo muda (câmera, voo, cursor, seleção, camadas).
let dirty = true;
const redraw = () => { dirty = true; };
// O OrbitControls do r160 divide e multiplica o alvo pelo próprio comprimento a cada quadro. Em alguns lugares o
// arredondamento move o alvo 2e-13 µm por quadro, para sempre, e cada passo dispara 'change': a cena seria
// redesenhada sem parar e o link da vista, que espera a câmera parar, nunca seria gravado. 'moved' só avisa
// movimentos de verdade.
const seen = { target: new THREE.Vector3(Infinity), position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
controls.addEventListener('change', () => {
  if (seen.target.distanceToSquared(controls.target) < 1e-8 && seen.position.distanceToSquared(camera.position) < 1e-8
    && 1 - Math.abs(seen.quaternion.dot(camera.quaternion)) < 1e-12) return;
  seen.target.copy(controls.target); seen.position.copy(camera.position); seen.quaternion.copy(camera.quaternion);
  controls.dispatchEvent({ type: 'moved' });
});
controls.addEventListener('moved', redraw);
const HOME = { target: new THREE.Vector3(0, 0, 0), dist: 34000, polar: 0.92, azim: 0.42 };
function placeCamera(target, dist, polar, azim) {
  controls.target.copy(target);
  camera.position.copy(target).add(new THREE.Vector3().setFromSphericalCoords(dist, polar, azim));
  camera.lookAt(target);
  controls.update();
}
placeCamera(HOME.target, HOME.dist, HOME.polar, HOME.azim);

// Tela estreita (celular): a barra superior e a folha de informação cobrem parte da cena. A área
// livre entre elas passa a ser o centro da vista (setViewOffset desloca a projeção, e o alvo da
// câmera aparece no meio dessa área); voos e vista inicial são enquadrados nela.
const narrow = window.matchMedia('(max-width: 760px)');
const touch = window.matchMedia('(pointer: coarse)').matches;
function freeArea() {
  const W = window.innerWidth, H = window.innerHeight;
  if (!narrow.matches) return { W, H, top: 0, bottom: H };
  const top = document.getElementById('topbar').getBoundingClientRect().bottom;
  const r = document.getElementById('right').getBoundingClientRect();
  return { W, H, top, bottom: Math.max(top + 120, r.height ? r.top - 6 : H) };
}
function updateViewOffset() {
  const a = freeArea();
  const dy = Math.round(a.H / 2 - (a.top + a.bottom) / 2);
  if (Math.abs(dy) < 1) camera.clearViewOffset();
  else camera.setViewOffset(a.W, a.H, 0, dy, a.W, a.H);
  camera.updateProjectionMatrix();
  dirty = true;
}
// distância da vista inicial: o encapsulamento inteiro (com os pinos) cabe na largura e na área livre
function homeDist() {
  if (!narrow.matches) return HOME.dist;
  const a = freeArea(), k = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  return Math.min(85000, Math.max(HOME.dist, 24000 / (k * camera.aspect), 12000 / (k * (a.bottom - a.top) / a.H)));
}

// ---------------------------------------------------------------------
//  Geometria da pastilha: um InstancedMesh por camada de máscara
// ---------------------------------------------------------------------
let EX = 8; // exagero vertical
const dieGroup = new THREE.Group();
scene.add(dieGroup);
const layerGroup = new THREE.Group();
layerGroup.scale.y = EX;
dieGroup.add(layerGroup);
const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const topY = () => LAYERS.metal.y1 * EX;

const side = new THREE.MeshStandardMaterial({ color: 0x2a2836, roughness: 0.8 });
const substrate = new THREE.Mesh(new THREE.BoxGeometry(CHIP.dieW, CHIP.dieThickness, CHIP.dieH),
  [side, side, new THREE.MeshStandardMaterial({ color: 0x3b3552, roughness: 0.55, metalness: 0.15 }), side, side, side]);
// meio micrômetro abaixo de y = 0: a difusão e o canal aparecem quase no nível do silício, como são
substrate.position.y = -CHIP.dieThickness / 2 - 0.5;
dieGroup.add(substrate);

const MATS = {
  diff: new THREE.MeshStandardMaterial({ color: LAYERS.diff.color, roughness: 0.7, metalness: 0.05 }),
  gate: new THREE.MeshStandardMaterial({ color: LAYERS.gate.color, roughness: 0.7, metalness: 0.05 }),
  poly: new THREE.MeshStandardMaterial({ color: LAYERS.poly.color, roughness: 0.45, metalness: 0.15 }),
  buried: new THREE.MeshStandardMaterial({ color: LAYERS.buried.color, roughness: 0.6 }),
  contact: new THREE.MeshStandardMaterial({ color: LAYERS.contact.color, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: LAYERS.metal.color, roughness: 0.3, metalness: 0.85 }),
  dip: new THREE.MeshStandardMaterial({ color: 0x8b909b, roughness: 0.5, metalness: 0.85 }), // metal no fundo de um contato
};
const _m = new THREE.Matrix4();
const S = CHIP.dieW / M.width; // µm por pixel
function instancedPx(arr, y0, y1, mat) {
  const n = arr.length / 5;
  const mesh = new THREE.InstancedMesh(unitBox, mat, n);
  for (let i = 0, k = 0; i < n; i++, k += 5) {
    const x0 = pxToX(arr[k]), z0 = pxToZ(arr[k + 1]), x1 = pxToX(arr[k + 2]), z1 = pxToZ(arr[k + 3]);
    _m.makeScale(x1 - x0, y1 - y0, z1 - z0);
    _m.setPosition((x0 + x1) / 2, y0, (z0 + z1) / 2);
    mesh.setMatrixAt(i, _m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.userData.arr = arr;
  return mesh;
}
// Peças de cada camada: [camada, retângulos, base, topo, material]. As máscaras dizem onde cada camada
// existe; a altura muda onde ela atravessa outra:
//  - o polissilício passa sobre o óxido grosso, desce até o óxido fino sobre os canais e, na janela de um
//    contato enterrado, desce até a difusão;
//  - o contato desce do metal até o polissilício ou até a difusão, e o metal afunda sobre ele.
const PARTS = (() => {
  const { diff, gate, poly, buried, contact, metal } = LAYERS;
  const polyCut = clipRects(LYR.poly, LYR.buried), metalCut = clipRects(LYR.metal, LYR.contact);
  const onPoly = clipRects(LYR.contact, LYR.poly), onDiff = clipRects(onPoly.out, LYR.diff);
  return [
    ['diff', LYR.diff, diff.y0, diff.y1, MATS.diff],
    ['gate', LYR.gate, gate.y0, gate.y1, MATS.gate],
    ['poly', polyCut.out, poly.y0, poly.y1, MATS.poly],
    ['poly', LYR.gate, GATE_OXIDE, poly.y0, MATS.poly],
    ['buried', polyCut.inn, buried.y0, buried.y1, MATS.buried],
    ['buried', clipRects(LYR.buried, LYR.poly).out, 0, 0.08, MATS.buried], // resto da janela, sem polissilício
    ['contact', onPoly.inn, buried.y1, contact.y1, MATS.contact],
    ['contact', onDiff.inn, 0, contact.y1, MATS.contact],
    ['contact', onDiff.out, poly.y0, contact.y1, MATS.contact], // borda da janela sobre o óxido grosso
    ['metal', metalCut.out, metal.y0, metal.y1, MATS.metal],
    ['metal', metalCut.inn, metal.y0, metal.y1 - METAL_DIP, MATS.dip],
  ].filter((p) => p[1].length);
})();
const layerMeshes = {};
for (const k in LAYERS) layerGroup.add(layerMeshes[k] = new THREE.Group());
for (const [k, arr, y0, y1, mat] of PARTS) layerMeshes[k].add(instancedPx(arr, y0, y1, mat));
const shown = (k) => layerMeshes[k].visible;

// Óxido entre o silício e o metal: um bloco só, desligado de início
const oxide = new THREE.Mesh(new THREE.BoxGeometry(CHIP.dieW, LAYERS.metal.y0, CHIP.dieH).translate(0, LAYERS.metal.y0 / 2, 0),
  new THREE.MeshStandardMaterial({ color: 0xb8cbe6, transparent: true, opacity: 0.28, roughness: 0.2, metalness: 0, depthWrite: false }));
oxide.visible = false;
layerGroup.add(oxide);
// Vidro de passivação, aberto sobre os pads para a solda dos fios. O pacote das máscaras não traz a das
// aberturas: elas são supostas, 6 µm para dentro da borda de cada pad.
const GLASS = 1.2;
const glass = (() => {
  const w = CHIP.dieW / 2 - 15, h = CHIP.dieH / 2 - 15, m = 6;
  const box = (P, x0, y0, x1, y1) => new P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const shape = box(THREE.Shape, -w, -h, w, h);
  for (const p of PADS) shape.holes.push(box(THREE.Path, p.x - p.w / 2 + m, -p.z - p.h / 2 + m, p.x + p.w / 2 - m, -p.z + p.h / 2 - m));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: GLASS, bevelEnabled: false }).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }));
})();
glass.position.y = LAYERS.metal.y1;
glass.visible = false;
layerGroup.add(glass);

// ---------------------------------------------------------------------
//  Plano visível: o topo da camada ligada mais alta. A régua, a altitude e as coordenadas do cursor
//  valem nele, e a câmera nunca desce abaixo dele (nem do vidro e do óxido, quando ligados).
// ---------------------------------------------------------------------
const MIN_VIEW = 12; // menor distância até o plano, no eixo da vista: cerca de 9 µm de altura na tela
const surfaceY = () => EX * Math.max(0, ...Object.keys(LAYERS).filter(shown).map((k) => LAYERS[k].y1));
const floorY = () => (glass.visible ? (glass.position.y + GLASS) * EX : Math.max(surfaceY(), oxide.visible ? LAYERS.metal.y0 * EX : 0));
const minDist = (polar) => floorY() / Math.cos(polar) + MIN_VIEW;
// distância da câmera ao plano visível, no eixo da vista (o alvo fica no substrato, em y = 0)
const viewDist = () => camDist() * (1 - surfaceY() / camera.position.y);
// Ao aproximar, inclinar, religar uma camada ou aumentar o exagero, a câmera recua no eixo da vista
// até ficar acima do plano.
function keepAbove() {
  const off = camera.position.clone().sub(controls.target), d = off.length(), min = minDist(Math.acos(off.y / d));
  controls.minDistance = min;
  if (d > min - 1e-6) return;
  camera.position.copy(controls.target).addScaledVector(off, min / d);
  camera.updateMatrixWorld();
  redraw();
}
// O alvo não sai da região do encapsulamento. A câmera anda junto com ele: mover só o alvo mudaria o
// giro e a inclinação da vista.
function keepInside() {
  const t = controls.target;
  const dx = THREE.MathUtils.clamp(t.x, -12000, 12000) - t.x, dz = THREE.MathUtils.clamp(t.z, -7000, 7000) - t.z;
  if (!dx && !dz) return;
  t.x += dx; t.z += dz;
  camera.position.x += dx; camera.position.z += dz;
  camera.updateMatrixWorld();
  redraw();
}

// mapa de blocos
const overlay = new THREE.Group();
layerGroup.add(overlay);
const overlayMats = [];
for (const b of BLOCKS) {
  const mat = new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: 0.4, depthWrite: false, depthTest: false });
  const lmat = new THREE.LineBasicMaterial({ color: b.color, transparent: true, opacity: 0.9, depthTest: false });
  for (const [x0, z0, x1, z1] of b.rects) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set((x0 + x1) / 2, LAYERS.metal.y1 + 0.4, (z0 + z1) / 2);
    plane.renderOrder = 2;
    overlay.add(plane);
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]].map(([x, z]) => new THREE.Vector3(x, LAYERS.metal.y1 + 0.5, z));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lmat);
    line.renderOrder = 3;
    overlay.add(line);
  }
  overlayMats.push({ fill: mat, line: lmat, block: b });
}

// ---------------------------------------------------------------------
//  Destaques (seleção, nós, hover)
// ---------------------------------------------------------------------
const hlGroup = new THREE.Group();
layerGroup.add(hlGroup);
const HL = {
  sel: new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.75, depthTest: false }),
  gateNet: new THREE.MeshBasicMaterial({ color: 0xff6a3d, transparent: true, opacity: 0.45, depthTest: false }),
  termNet: new THREE.MeshBasicMaterial({ color: 0x3dd6ff, transparent: true, opacity: 0.45, depthTest: false }),
  net: new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.55, depthTest: false }),
};
const hovMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthTest: false });
const hoverBox = new THREE.Mesh(unitBox, hovMat);
hoverBox.visible = false; hoverBox.renderOrder = 9;
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)),
  new THREE.LineBasicMaterial({ color: 0xffd34d, depthTest: false, transparent: true }));
outline.visible = false; outline.renderOrder = 11;
layerGroup.add(hoverBox, outline);
function boxTo(obj, r, y0, y1) {
  obj.position.set((r[0] + r[2]) / 2, y0, (r[1] + r[3]) / 2);
  obj.scale.set(Math.max(0.5, r[2] - r[0]), y1 - y0, Math.max(0.5, r[3] - r[1]));
}
function clearHighlights() {
  for (const c of [...hlGroup.children]) { hlGroup.remove(c); c.dispose?.(); }
}
// destaca todos os retângulos cujo dono pertence ao conjunto, nas camadas pedidas
function highlight(layerKeys, owners, mat, order) {
  const rects = [];
  for (const k of layerKeys) {
    const a = LYR[k];
    const ly = k === 'gate' ? { y0: 0, y1: LAYERS.poly.y1 } : LAYERS[k]; // o transistor: do canal ao topo da porta
    for (let i = 0; i < a.length; i += 5) if (owners.has(a[i + 4])) rects.push([a[i], a[i + 1], a[i + 2], a[i + 3], ly.y0, ly.y1 + 0.05]);
  }
  if (!rects.length) return;
  const mesh = new THREE.InstancedMesh(unitBox, mat, rects.length);
  rects.forEach(([u0, v0, u1, v1, y0, y1], i) => {
    const x0 = pxToX(u0), z0 = pxToZ(v0), x1 = pxToX(u1), z1 = pxToZ(v1);
    _m.makeScale(x1 - x0 + 0.6, y1 - y0, z1 - z0 + 0.6);
    _m.setPosition((x0 + x1) / 2, y0, (z0 + z1) / 2);
    mesh.setMatrixAt(i, _m);
  });
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  hlGroup.add(mesh);
}
const NET_LAYERS = ['metal', 'poly', 'diff', 'contact', 'buried'];
const isPower = (n) => n === M.VDD || n === M.VSS;

// ---------------------------------------------------------------------
//  Encapsulamento e fios de ligação
// ---------------------------------------------------------------------
const pkg = buildPackage();
scene.add(pkg.group);
const bondPads = PADS.filter((p) => !p.extra);
let wires = buildBondWires(bondPads, pkg.fingers, topY());
scene.add(wires);
function setExaggeration(v) {
  EX = v;
  layerGroup.scale.y = v;
  const vis = wires.visible;
  scene.remove(wires);
  wires.traverse((o) => o.geometry && o.geometry.dispose());
  wires = buildBondWires(bondPads, pkg.fingers, topY());
  wires.visible = vis;
  scene.add(wires);
}

// ---------------------------------------------------------------------
//  Voo animado (sobe e desce entre alvos distantes)
// ---------------------------------------------------------------------
let flight = null;
const fovK = () => 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
function distForRect(r) {
  const w = r[2] - r[0], h = r[3] - r[1];
  const a = freeArea(), free = (a.bottom - a.top) / a.H;
  const vw = fovK() * camera.aspect * (narrow.matches ? 0.9 : 0.62), vh = fovK() * (narrow.matches ? free * 0.85 : 0.78);
  return Math.max(MIN_VIEW * 1.5, w / vw, h / vh);
}
// dist: da câmera ao plano visível no fim do voo, no eixo da vista
function flyTo(target, dist, polar) {
  const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const p1 = polar ?? Math.min(sph.phi, dist < 400 ? 0.8 : 0.6);
  flight = {
    t0: performance.now(), dur: 1500, from: controls.target.clone(), to: target.clone(),
    d0: sph.radius, d1: THREE.MathUtils.clamp(dist + surfaceY() / Math.cos(p1), minDist(p1), controls.maxDistance),
    p0: sph.phi, p1, a0: sph.theta,
  };
  flight.hop = Math.max(0, Math.log(flight.from.distanceTo(flight.to) * 1.1 + 1) - Math.max(Math.log(flight.d0), Math.log(flight.d1)));
  controls.enabled = false;
}
function flyToRect(r, polar) { flyTo(new THREE.Vector3((r[0] + r[2]) / 2, 0, (r[1] + r[3]) / 2), distForRect(r), polar); }
function updateFlight(now) {
  if (!flight) return;
  dirty = true;
  const f = flight;
  const u = Math.min(1, (now - f.t0) / f.dur);
  const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  const tgt = f.from.clone().lerp(f.to, e);
  const ld = THREE.MathUtils.lerp(Math.log(f.d0), Math.log(f.d1), e) + f.hop * Math.sin(Math.PI * e);
  const polar = THREE.MathUtils.lerp(f.p0, f.p1, e);
  controls.target.copy(tgt);
  camera.position.copy(tgt).add(new THREE.Vector3().setFromSphericalCoords(Math.max(Math.exp(ld), minDist(polar)), polar, f.a0));
  camera.lookAt(tgt);
  if (u >= 1) { flight = null; controls.enabled = true; controls.update(); }
}

// ---------------------------------------------------------------------
//  Textos e utilidades
// ---------------------------------------------------------------------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtLen = (um) => (um >= 1000 ? `${decimal((um / 1000).toFixed(um >= 10000 ? 1 : 2))} mm` : `${um >= 10 ? Math.round(um) : decimal(um.toFixed(1))} µm`);
const fmtNum = (n) => n.toLocaleString(LOCALE);
const coord = (x, z) => `(${Math.round(x + HX)}, ${Math.round(z + HZ)}) µm`;
const PLACE = {
  documentada: `<span class="badge doc" title="${tr('Posição dada por fonte publicada')}">${tr('posição documentada')}</span>`,
  identificada: `<span class="badge doc" title="${tr('Estrutura regular inequívoca nas máscaras, confirmada pelo esquemático')}">${tr('identificada nas máscaras')}</span>`,
  aproximada: `<span class="badge aprox" title="${tr('A geometria é real; a fronteira do bloco foi inferida')}">${tr('fronteira aproximada')}</span>`,
};
const KIND = {
  chaveamento: ['Transistor de chaveamento', 'Liga um nó a VSS quando a porta é ativada (lógica pMOS: VSS é o potencial alto; o nível lógico ativo é o negativo, próximo de VDD).'],
  carga: ['Carga (resistor de pull-up)', 'Transistor com a porta ligada a VDD, usado como resistor de carga. No esquemático aparece como resistor; Kintli conta 427 destes.'],
  bootstrap: ['Carga com bootstrap', 'Transistor ligado a VDD cuja porta é carregada por uma carga pequena e empurrada, por um capacitor, para além de VDD quando a saída sobe em direção a VDD. Assim a saída chega ao nível de VDD sem perder a tensão de limiar.'],
  'pull-up': ['Pull-up acionado', 'Transistor ligado a VDD cuja porta é comandada por um sinal: estágio de saída de um driver ou pré-carga por um clock.'],
  passagem: ['Transistor de passagem', 'Chave entre dois nós de sinal (nenhum terminal é alimentação): transferência para latches dinâmicos, células de memória e multiplexadores.'],
  capacitor: ['Capacitor de bootstrap', 'Polissilício sobre difusão com um único nó de difusão: forma um capacitor que leva a tensão de porta de uma carga além de VDD (mais negativa que VDD), acelerando a transição.'],
  esd: ['Proteção ESD', 'Transistor com porta em VSS ligado a um pad de entrada, que descarrega surtos eletrostáticos.'],
};
for (const k in KIND) KIND[k] = KIND[k].map((t) => tr(t));
// Nós que, na simulação, seguem um sinal conhecido (signals.js): nó -> { name, inv }
const SIGNAL_OF = new Map();
for (const [name, nodes] of Object.entries(SIGNALS)) for (const s of nodes.split(' ')) SIGNAL_OF.set(+s.replace('~', ''), { name, inv: s[0] === '~' });
const signalName = ({ name, inv }) => (inv ? `¬${name.includes('+') ? `(${name})` : name}` : name);
const SIGNAL_TEXT = [
  [/^([AMX]\d)2$/, (s) => tr`estado ${s} do contador de ciclo`],
  [/^D(\d) int\.$/, (b) => tr`barramento interno de dados, bit ${b}`],
  [/^(OP[RA])\.(\d)$/, (r, b) => tr`registrador de instrução ${r}, bit ${b}`],
  [/^ACC\.(\d)$/, (b) => tr`acumulador, bit ${b}`],
  [/^(CY)$/, () => tr('vai-um (carry)')],
  [/^TMP\.(\d)$/, (b) => tr`registrador temporário, bit ${b}`],
  [/^DCL\.(\d)$/, (b) => tr`registrador DCL, bit ${b}`],
  [/^PTR\.(\d)$/, (b) => tr`ponteiro da pilha, bit ${b}`],
  [/^SEL\.(PC\d)$/, (w) => tr`seleção da palavra ${w} da pilha`],
  [/^(PC\d)\.(\d+)$/, (w, b) => tr`célula da palavra ${w} da pilha, bit ${b}`],
  [/^(R\d+)\.(\d)$/, (r, b) => tr`célula do registrador ${r}, bit ${b}`],
  [/^(IOW)$/, () => tr('linha do decodificador: instruções de escrita, WRM a WR3')],
  [/^(IOR)$/, () => tr('linha do decodificador: instruções de leitura, SBM a RD3')],
  [/^(.+)$/, (i) => tr`linha do decodificador: ${i.replaceAll('+', ', ')}`],
];
const signalText = (name) => { for (const [re, fn] of SIGNAL_TEXT) { const m = re.exec(name); if (m) return fn(...m.slice(1)); } return ''; };
// nome curto (rótulos no desenho) e completo (painel, busca, dicas)
const netShort = (n) => (n < 0 ? tr('nenhum') : NETS[n].name ? `${NETS[n].name}` : SIGNAL_OF.has(n) ? signalName(SIGNAL_OF.get(n)) : tr`nó ${n}`);
const netName = (n) => (n >= 0 && !NETS[n].name && SIGNAL_OF.has(n) ? `${netShort(n)} (${tr`nó ${n}`})` : netShort(n));
const netLink = (n) => (n < 0 ? tr('nenhum') : `<a href="#" data-net="${n}"><code>${esc(netName(n))}</code></a>`);
function blockOfPoint(x, z) { return BLOCKS.find((b) => b.rects.some((r) => inRect(r, x, z))); }

// ---------------------------------------------------------------------
//  Esquema elétrico (vista 2D) e alternância de vistas
// ---------------------------------------------------------------------
const sch = createSchematic(M, {
  onSelect: (s, fly) => select(s, fly),
  netName,
  netShort,
  kindName: (k) => KIND[k][0],
  onLevel: () => { renderInfo(); writeHash(); },
  onScope: () => { renderInfo(); writeHash(); },
});
let view = '3d';
const viewBtns = document.querySelectorAll('#viewsw button');
function setView(v, { fly = true } = {}) {
  if (v === view) return;
  view = v;
  document.body.classList.toggle('sch', v === 'sch');
  viewBtns.forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  sch.setVisible(v === 'sch');
  if (v === '3d') {
    hoverBox.visible = false;
    redraw();
    if (fly && ['device', 'cell', 'net', 'pad', 'block', 'row', 'mark'].includes(sel.type)) flyToRect(rectOf(sel));
    else if (fly && sel.type === 'package') flyTo(HOME.target, homeDist(), HOME.polar);
  }
  renderInfo();
  writeHash();
}
viewBtns.forEach((b) => b.addEventListener('click', () => setView(b.dataset.v)));

// ---------------------------------------------------------------------
//  Seleção
// ---------------------------------------------------------------------
const info = document.getElementById('info');
let sel = { type: 'package' };
function rectOf(s) {
  switch (s.type) {
    case 'chip': return [-HX, -HZ, HX, HZ];
    case 'package': return [-10000, -4200, 10000, 4200];
    case 'block': return s.obj.rect;
    case 'row': return s.rect;
    case 'cell': { const r = s.obj.rect, m = 12; return [r[0] - m, r[1] - m, r[2] + m, r[3] + m]; }
    // margem larga: o voo para ~130 µm de altitude, com as ligações em volta visíveis
    case 'device': { const r = s.obj.rect, m = 55; return [r[0] - m, r[1] - m, r[2] + m, r[3] + m]; }
    case 'net': { const b = NETS[s.id].box; return [pxToX(b[0]) - 10, pxToZ(b[1]) - 10, pxToX(b[2]) + 10, pxToZ(b[3]) + 10]; }
    case 'mark': { const r = s.rect, m = 40; return [r[0] - m, r[1] - m, r[2] + m, r[3] + m]; }
    case 'pad': return [s.obj.x - 170, s.obj.z - 170, s.obj.x + 170, s.obj.z + 170];
    default: return [-HX, -HZ, HX, HZ];
  }
}
function select(s, fly = false) {
  sel = s;
  clearHighlights();
  outline.visible = false;
  const show = (r, y1 = LAYERS.metal.y1 + 0.4) => { boxTo(outline, r, 0, y1); outline.visible = true; };
  if (s.type === 'device') {
    const d = s.obj;
    if (d.gate >= 0 && !isPower(d.gate)) highlight(NET_LAYERS, new Set([d.gate]), HL.gateNet, 6);
    const tn = new Set(d.terms.map((t) => t.net).filter((n) => !isPower(n)));
    if (tn.size) highlight(NET_LAYERS, tn, HL.termNet, 7);
    highlight(['gate'], new Set([d.id]), HL.sel, 10);
    const r = d.rect, m = 3;
    show([r[0] - m, r[1] - m, r[2] + m, r[3] + m]);
  } else if (s.type === 'cell') {
    highlight(['gate'], new Set(s.obj.devices), HL.sel, 10);
    highlight(NET_LAYERS, new Set([s.obj.out]), HL.termNet, 7);
    show(s.obj.rect);
  } else if (s.type === 'net') {
    highlight(NET_LAYERS, new Set([s.id]), HL.net, 8);
  } else if (s.type === 'block' || s.type === 'row' || s.type === 'mark') {
    show(s.type === 'mark' ? s.rect : rectOf(s), LAYERS.metal.y1 + 0.8);
  } else if (s.type === 'pad') {
    if (s.obj.net >= 0 && !isPower(s.obj.net)) highlight(NET_LAYERS, new Set([s.obj.net]), HL.net, 8);
    show([s.obj.x - s.obj.w / 2, s.obj.z - s.obj.h / 2, s.obj.x + s.obj.w / 2, s.obj.z + s.obj.h / 2], LAYERS.metal.y1 + 0.8);
  }
  sch.setSelection(s);
  // Tela estreita: no 3D, uma nova seleção reabre a folha de informação. No esquema, a folha
  // recolhida continua recolhida, para o desenho não encolher a cada toque; a faixa recolhida
  // ainda mostra o tipo e o nome da seleção, e a seta a abre.
  if (view !== 'sch') document.body.classList.remove('infomin');
  redraw();
  renderInfo();
  renderCrumbs();
  markTree();
  writeHash();
  if (fly) {
    if (view === 'sch') sch.centerOn(s);
    else flyToRect(rectOf(s));
  }
}

function kindsTable(k) {
  return Object.entries(k).sort((a, b) => b[1] - a[1]).map(([kk, n]) => `<tr><td>${KIND[kk][0]}</td><td>${fmtNum(n)}</td></tr>`).join('');
}
const KIND_WORD = { chaveamento: tr('chaveamento'), passagem: tr('passagem'), carga: tr('carga'), bootstrap: 'bootstrap', 'pull-up': 'pull-up', capacitor: 'capacitor', esd: 'ESD' };
function devChips(ids, max = 48) {
  const shown = ids.slice(0, max).map((id) => `<span style="cursor:pointer" data-dev="${id}">#${id} ${KIND_WORD[DEV[id].kind]}</span>`).join('');
  return `<div class="chips">${shown}${ids.length > max ? `<span>+${ids.length - max}</span>` : ''}</div>`;
}

const LOOSE = NETS.filter((n) => !n.gates.length && !n.terms.length).length; // desenhos no metal, sem dispositivo
function renderInfo() {
  const s = sel;
  let h = '';
  const btns = `<div class="btns"><button data-act="fly">${view === 'sch' ? tr('Centralizar') : tr('Voar até aqui')}</button>` + (s.type !== 'package' ? `<button data-act="up">${tr('Subir um nível')}</button>` : '')
    + `<button data-act="view">${view === 'sch' ? tr('Ver em 3D') : tr('Ver no esquema')}</button>`
    + (['device', 'cell', 'net', 'pad'].includes(s.type) && !(view === 'sch' && sch.neighborhood) ? `<button data-act="nb">${tr('Esquema da vizinhança')}</button>` : '')
    + '</div>';
  const c = M.counts;
  if (s.type === 'chip') {
    h = `<div class="kind">${tr`Microprocessador · ${CHIP.year}`}</div><h2>Intel 4004</h2>
      <p>${tr('Primeiro microprocessador comercial em um único chip: CPU de 4 bits do conjunto MCS-4 (4001 ROM, 4002 RAM, 4003 registrador de deslocamento).')}</p>
      <table>
        <tr><td>${tr('Projeto')}</td><td>${CHIP.designers}</td></tr>
        <tr><td>${tr('Processo')}</td><td>${CHIP.process}</td></tr>
        <tr><td>${tr('Pastilha')}</td><td>${fmtLen(CHIP.dieW)} × ${fmtLen(CHIP.dieH)} (${decimal((CHIP.dieW * CHIP.dieH / 1e6).toFixed(1))} mm²) <small>(${tr('escala estimada')})</small></td></tr>
        <tr><td>Clock</td><td>${CHIP.clock}</td></tr>
        <tr><td>${tr('Ciclo de instrução')}</td><td>${CHIP.cycle}</td></tr>
        <tr><td>${tr('Alimentação')}</td><td>${CHIP.supply}</td></tr>
        <tr><td>${tr('Registradores')}</td><td>${tr('acumulador + 16 × 4 bits de índice + PC e pilha de 3 níveis (12 bits)')}</td></tr>
        <tr><td>${tr('Instruções')}</td><td>${CHIP.instructions}</td></tr>
      </table>
      <p><b>${tr('Extraído das máscaras')}</b></p>
      <table>
        <tr><td>${tr('Dispositivos (portas sobre difusão)')}</td><td>${fmtNum(DEV.length)} <small>(Kintli: ${fmtNum(CHIP.ref.total)})</small></td></tr>
        ${kindsTable(c)}
        <tr><td>${tr('Nós elétricos')}</td><td>${fmtNum(NETS.length - LOOSE)} <small>(${tr`+ ${LOOSE} peças de metal soltas: as inscrições`})</small></td></tr>
        <tr><td>${tr('Portas lógicas reconhecidas')}</td><td>${fmtNum(CELLS.length)}</td></tr>
        <tr><td>${tr('Retângulos de máscara')}</td><td>${fmtNum(Object.entries(LYR).reduce((a, [k, l]) => a + (k === 'gate' ? 0 : l.length / 5), 0))}</td></tr>
      </table>
      <p class="note">${tr`Referência da netlist de Kintli: ${fmtNum(CHIP.ref.transistors)} transistores + ${CHIP.ref.resistors} resistores de carga + ${CHIP.ref.capacitors} capacitores + ${CHIP.ref.esd} ESD = ${fmtNum(CHIP.ref.total)}. A classificação acima é feita pela conectividade de cada dispositivo (porta e terminais): chaveamento, passagem, bootstrap e pull-up somam os transistores.`}</p>
      <p class="note">${tr`A Intel fala em 2.300 transistores e outras fontes, em 2.250. Aqui conta cada porta sobre difusão, inclusive as que servem de resistor, capacitor ou proteção; sem os ${CHIP.ref.capacitors} capacitores são ${fmtNum(DEV.length - CHIP.ref.capacitors)}.`}</p>
      <p class="note">${tr('Fontes:')} ${SOURCES.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</p>` + btns;
  } else if (s.type === 'package') {
    h = `<div class="kind">${tr('Encapsulamento')}</div><h2>${tr('DIP cerâmico de 16 pinos (C4004)')}</h2>
      <p>${tr('Corpo cerâmico com a cavidade aberta (tampa removida; o aro dourado marca o lugar dela). A pastilha fica sobre o pad dourado e é ligada aos dedos do encapsulamento por fios de alumínio de 25 µm.')}</p>
      <p>${touch ? tr('Afaste dois dedos sobre a pastilha, ou toque duas vezes nela, para entrar nas máscaras do chip.') : tr('Aproxime com a roda do mouse sobre a pastilha, ou dê duplo clique nela, para entrar nas máscaras do chip.')}</p>
      <table><tr><td>${tr('Passo dos pinos')}</td><td>${decimal('2.54')} mm (${decimal('0.1')}")</td></tr><tr><td>${tr('Espaçamento entre fileiras')}</td><td>${decimal('7.62')} mm (${decimal('0.3')}")</td></tr></table>
      <div class="chips">${PINS.map((p) => `<span>${p.n} ${esc(p.name)}</span>`).join('')}</div>` + btns;
  } else if (s.type === 'block') {
    const b = s.obj;
    const [x0, z0, x1, z1] = b.rect;
    h = `<div class="kind">${tr('Bloco funcional')} · ${esc(b.group)}</div><h2><span class="sw" style="display:inline-block;background:${b.color}"></span> ${esc(b.name)}</h2>
      ${PLACE[b.placement]}
      <p>${esc(b.desc)}</p>
      <table>
        <tr><td>${tr('Dispositivos')}</td><td>${fmtNum(b.devCount)}</td></tr>
        ${kindsTable(b.kinds)}
        <tr><td>${tr('Portas lógicas reconhecidas')}</td><td>${b.cellCount}</td></tr>
        <tr><td>${tr('Extensão')}</td><td>${fmtLen(x1 - x0)} × ${fmtLen(z1 - z0)}</td></tr>
      </table>`;
    if (b.id === 'timing') h += `<p><b>${tr('Estados do ciclo de máquina')}</b></p><table>${STATES.map(([a, d]) => `<tr><td><code>${a}</code></td><td>${d}</td></tr>`).join('')}</table>`;
    if (b.id === 'decoder') h += `<p><b>${tr('Os 46 mnemônicos')}</b></p><div class="chips">${INSTRUCTIONS.map((i) => `<span>${i}</span>`).join('')}</div>`;
    if (b.rowNames) h += `<p>${tr('<b>Linhas</b> (clique para voar)')}</p><div class="chips">${b.rowNames.map((n, r) => `<span style="cursor:pointer" data-row="${r}">${esc(n)}</span>`).join('')}</div>`;
    h += btns;
  } else if (s.type === 'row') {
    const b = s.block;
    h = `<div class="kind">${tr('Linha de memória')} · ${esc(b.name)}</div><h2>${esc(b.rowNames[s.r])}</h2>
      ${b.id === 'regs' ? `<p>${tr`Linha do par <code>P${s.r}</code>, formado por <code>R${2 * s.r}</code> e <code>R${2 * s.r + 1}</code>: 8 bits de RAM dinâmica. FIM, SRC, FIN e JIN acessam o par inteiro.`}</p>` : ''}
      ${b.id === 'stack' ? `<p>${tr`Palavra <code>${esc(b.rowNames[s.r])}</code> de 12 bits. O ponteiro de pilha decide se ela é o PC ativo ou um endereço de retorno guardado. Depois do RESET a ordem de uso é PC0, PC2, PC1, PC3.`}</p>` : ''}
      <p class="note">${tr('Faixa medida nas máscaras: vai do primeiro ao último transistor das células desta linha.')}</p>` + btns;
  } else if (s.type === 'cell') {
    const cl = s.obj, b = BLOCK_BY_ID[cl.block];
    const lg = sch.describeCell(cl);
    h = `<div class="kind">${tr('Porta lógica')} · ${esc(b ? b.name : tr('pastilha'))}</div><h2>${esc(cl.type)}</h2>
      <p>${cl.form === 'TRI'
        ? tr`Driver reconhecido na netlist: ${cl.loads} transistor(es) levam a saída a VDD e ${cl.devices.length - cl.loads} a levam a VSS, com comandos separados. Com os dois lados desligados a saída fica solta e outro circuito define o nó; por isso ela não é função só destas entradas.`
        : tr`Porta reconhecida na netlist: ${cl.loads} carga(s) ligada(s) a VDD e ${cl.devices.length - cl.loads} transistor(es) que descem a saída até VSS. A saída vai a VSS quando um caminho inteiro conduz: transistores em paralelo formam NOR, em série formam NAND.`}</p>
      ${cl.form === 'AOI' ? `<p class="note">${tr('AOI (AND-OR-INVERT): cada ramo é uma pilha de transistores em série (E), os ramos em paralelo se somam (OU) e a saída sai invertida. Um ramo pode se dividir em outros.')}</p>` : ''}
      ${cl.form === 'OAI' ? `<p class="note">${tr('OAI (OR-AND-INVERT): grupos de transistores em paralelo (OU) empilhados em série (E), com a saída invertida.')}</p>` : ''}
      <table>
        <tr><td>${tr('Função lógica')}</td><td><code>${esc(lg.name)}</code> &nbsp;<code>${cl.form === 'TRI' ? '' : 'Y = '}${esc(lg.expr)}</code></td></tr>
        <tr><td>${tr('Nó de saída (Y)')}</td><td>${netLink(cl.out)}</td></tr>
        <tr><td>${tr('Entradas')}</td><td>${lg.inputs.map((n, i) => `<code>${sch.letter(i)}</code> = ${netLink(n)}`).join('<br>')}</td></tr>
        ${lg.pu.length ? `<tr><td>${tr('Porta do pull-up')}</td><td>${lg.pu.map((n, i) => (lg.puLetters[i] ? `<code>${lg.puLetters[i]}</code> = ` : '') + netLink(n)).join(' ')} <small>(${tr('bootstrap / driver')})</small></td></tr>` : ''}
        <tr><td>${tr('Saída alimenta')}</td><td>${tr`${NETS[cl.out].gates.length} porta(s) de transistor`}</td></tr>
        <tr><td>${tr('Extensão')}</td><td>${fmtLen(cl.rect[2] - cl.rect[0])} × ${fmtLen(cl.rect[3] - cl.rect[1])}</td></tr>
      </table>
      <p><b>${tr('Dispositivos')}</b></p>${devChips(cl.devices)}` + btns;
  } else if (s.type === 'device') {
    const d = s.obj, b = BLOCK_BY_ID[d.block], size = M.channelSize(d);
    const cl = d.cell >= 0 ? CELLS[d.cell] : null;
    const [kName, kDesc] = KIND[d.kind];
    h = `<div class="kind">${tr`Dispositivo #${d.id}`}</div><h2>${kName}</h2>
      <span class="badge doc">${tr('geometria e conexões reais')}</span>
      <p>${kDesc}</p>
      <table>
        <tr><td>${tr('Tipo')}</td><td>${tr('pMOS de enriquecimento, porta de silício')}</td></tr>
        ${d.kind === 'capacitor' ? `<tr><td>${tr('Área poly/difusão')}</td><td>${fmtNum(Math.round(d.area))} µm²</td></tr>` : `<tr><td>${tr('W / L (estimado)')}</td><td>${fmtLen(size.W)} / ${fmtLen(size.L)} (W/L ≈ ${decimal(size.ratio.toFixed(size.ratio < 1 ? 2 : 1))})</td></tr>`}
        <tr><td>${tr('Bloco')}</td><td>${b ? esc(b.name) : tr('fora dos blocos')}</td></tr>
        ${cl ? `<tr><td>${tr('Porta lógica')}</td><td><a href="#" data-cell="${cl.id}">${esc(cl.type)}</a></td></tr>` : ''}
        <tr><td><span style="color:#ff8a5d">●</span> ${tr('Porta (G)')}</td><td>${netLink(d.gate)}</td></tr>
        ${d.terms.map((t, i) => `<tr><td><span style="color:#5ee0ff">●</span> ${d.terms.length === 2 ? (i ? tr('Dreno/fonte') : tr('Fonte/dreno')) : tr`Difusão ${i + 1}`}</td><td>${netLink(t.net)}</td></tr>`).join('')}
        <tr><td>${tr('Posição')}</td><td>${coord((d.rect[0] + d.rect[2]) / 2, (d.rect[1] + d.rect[3]) / 2)}</td></tr>
      </table>
      <p class="note">${tr('O canal fica sob o <b style="color:#e0704f">polissilício</b> que cruza a <b style="color:#b9c45a">difusão p+</b>. Em laranja, o nó da porta; em ciano, os nós ligados à fonte e ao dreno (alimentação não é destacada). Clique num nó para segui-lo pela pastilha.')}</p>` + btns;
  } else if (s.type === 'net') {
    const n = NETS[s.id];
    const b = n.box;
    const termsDev = [...new Set(n.terms)], sg = n.name ? null : SIGNAL_OF.get(n.id);
    h = `<div class="kind">${tr`Nó elétrico #${n.id}`}</div><h2>${esc(netName(n.id))}</h2>
      <span class="badge doc">${tr('extraído das máscaras')}</span>
      <p>${tr('Conjunto de metal, polissilício e difusão eletricamente ligados por contatos e contatos enterrados.')}</p>
      <table>
        ${sg ? `<tr><td>${tr('Sinal')}</td><td><code>${esc(signalName(sg))}</code> ${esc(signalText(sg.name))}</td></tr>` : ''}
        <tr><td>${tr('Alumínio')}</td><td>${fmtNum(Math.round(n.metalPx * S * S))} µm²</td></tr>
        <tr><td>${tr('Polissilício')}</td><td>${fmtNum(Math.round(n.polyPx * S * S))} µm²</td></tr>
        <tr><td>${tr('Difusão')}</td><td>${fmtNum(Math.round(n.diffPx * S * S))} µm²</td></tr>
        <tr><td>${tr('Portas de transistor')}</td><td>${fmtNum(n.gates.length)}</td></tr>
        <tr><td>${tr('Terminais de fonte/dreno')}</td><td>${fmtNum(termsDev.length)}</td></tr>
        <tr><td>${tr('Extensão')}</td><td>${fmtLen((b[2] - b[0]) * S)} × ${fmtLen((b[3] - b[1]) * S)}</td></tr>
      </table>
      ${sg ? `<p class="note">${tr('O nome do sinal vem da simulação da netlist: o nó tem o mesmo valor que ele (ou o contrário, com ¬) em todos os programas testados.')}</p>` : ''}
      ${n.gates.length && n.gates.length < 400 ? `<p><b>${tr('Controla a porta de')}</b></p>${devChips(n.gates)}` : ''}
      ${termsDev.length && termsDev.length < 400 ? `<p><b>${tr('Ligado à difusão de')}</b></p>${devChips(termsDev)}` : ''}` + btns;
  } else if (s.type === 'mark') {
    const [x0, z0, x1, z1] = s.rect;
    h = `<div class="kind">${tr('Inscrição no metal')}</div><h2>${esc(s.obj.name)}</h2>
      <span class="badge doc">${tr('posição real (máscara)')}</span>
      <p>${esc(s.obj.desc)}</p>
      <p>${tr('Desenhada na máscara do alumínio, sem ligação com o circuito.')}</p>
      <table><tr><td>${tr('Extensão')}</td><td>${fmtLen(x1 - x0)} × ${fmtLen(z1 - z0)}</td></tr></table>` + btns;
  } else if (s.type === 'pad') {
    const p = s.obj.pin;
    h = `<div class="kind">${tr('Pad de ligação')}${p.n ? ` · ${tr`pino ${p.n}`}` : ''}</div><h2>${esc(p.name)}</h2>
      <span class="badge doc">${tr('posição real (máscara)')}</span>
      <p>${esc(p.desc)}</p>
      <table>
        ${p.n ? `<tr><td>${tr('Pino do DIP')}</td><td>${p.n}</td></tr>` : ''}
        <tr><td>${tr('Rótulo no metal')}</td><td><code>${esc(p.label)}</code></td></tr>
        <tr><td>${tr('Tipo')}</td><td>${esc(p.kind)}</td></tr>
        <tr><td>Pad</td><td>${fmtLen(s.obj.w)} × ${fmtLen(s.obj.h)}</td></tr>
        <tr><td>${tr('Nó')}</td><td>${netLink(s.obj.net)}</td></tr>
      </table>` + btns;
  }
  info.innerHTML = h;
}
info.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act],[data-row],[data-dev],[data-net],[data-cell]');
  if (!a) return;
  e.preventDefault();
  if (a.dataset.act === 'fly') { if (view === 'sch') sch.centerOn(sel); else flyToRect(rectOf(sel)); }
  else if (a.dataset.act === 'view') { setView(view === 'sch' ? '3d' : 'sch'); if (view === 'sch') sch.centerOn(sel); }
  else if (a.dataset.act === 'nb') { setView('sch', { fly: false }); sch.setNeighborhood(true); }
  else if (a.dataset.act === 'up') goUp();
  else if (a.dataset.row !== undefined) selectRow(sel.obj, +a.dataset.row, true);
  else if (a.dataset.dev !== undefined) select({ type: 'device', obj: DEV[+a.dataset.dev] }, true);
  else if (a.dataset.net !== undefined) select({ type: 'net', id: +a.dataset.net }, false);
  else if (a.dataset.cell !== undefined) select({ type: 'cell', obj: CELLS[+a.dataset.cell] }, true);
});
function rowRect(b, r) {
  const [v0, v1] = b.rowPx[r];
  return [b.rect[0], pxToZ(v0), b.rect[2], pxToZ(v1)];
}
function selectRow(b, r, fly) { select({ type: 'row', block: b, r, rect: rowRect(b, r) }, fly); }
function parentOf(s) {
  if (s.type === 'device') return s.obj.cell >= 0 ? { type: 'cell', obj: CELLS[s.obj.cell] } : s.obj.block ? { type: 'block', obj: BLOCK_BY_ID[s.obj.block] } : { type: 'chip' };
  if (s.type === 'cell') return s.obj.block ? { type: 'block', obj: BLOCK_BY_ID[s.obj.block] } : { type: 'chip' };
  if (s.type === 'row') return { type: 'block', obj: s.block };
  if (s.type === 'block' || s.type === 'pad' || s.type === 'net' || s.type === 'mark') return { type: 'chip' };
  return { type: 'package' };
}
function goUp() { select(parentOf(sel), true); }

// ---------------------------------------------------------------------
//  Breadcrumbs
// ---------------------------------------------------------------------
const crumbs = document.getElementById('crumbs');
function renderCrumbs() {
  const chain = [];
  let s = sel;
  for (let i = 0; i < 6 && s; i++) { chain.unshift(s); if (s.type === 'package') break; s = parentOf(s); }
  const name = (x) => {
    switch (x.type) {
      case 'package': return tr('Encapsulamento');
      case 'chip': return tr('Pastilha');
      case 'block': return x.obj.name;
      case 'row': return x.block.rowNames[x.r];
      case 'cell': return x.obj.type;
      case 'device': return tr`Dispositivo #${x.obj.id}`;
      case 'net': return netName(x.id);
      case 'mark': return x.obj.name;
      case 'pad': return x.obj.pin.n ? tr`Pino ${x.obj.pin.n} ${x.obj.pin.name}` : x.obj.pin.name;
      default: return '';
    }
  };
  crumbs.innerHTML = chain.map((c, i) => `<a data-i="${i}" title="${esc(name(c))}">${esc(name(c))}</a>`).join('<span class="sep">›</span>');
  crumbs.onclick = (e) => { const a = e.target.closest('a'); if (a) select(chain[+a.dataset.i], true); };
}

// ---------------------------------------------------------------------
//  Árvore de navegação
// ---------------------------------------------------------------------
const tree = document.getElementById('tree');
function buildTree() {
  const groups = {};
  for (const b of BLOCKS) (groups[b.group] ||= []).push(b);
  let h = `<div class="leaf" data-k="package">📦 ${tr('Encapsulamento DIP-16')}</div>`;
  h += `<details open><summary data-k="chip">🔲 ${tr`Pastilha (${fmtLen(CHIP.dieW)} × ${fmtLen(CHIP.dieH)})`}</summary><div class="kids">`;
  for (const [g, list] of Object.entries(groups)) {
    h += `<details open><summary>${esc(g)}</summary><div class="kids">`;
    for (const b of list) {
      if (b.rowNames) {
        h += `<details><summary data-k="block:${b.id}"><span class="sw" style="background:${b.color}"></span>${esc(b.name)}<span class="num">${b.devCount}</span></summary><div class="kids">`;
        b.rowNames.forEach((n, r) => { h += `<div class="leaf" data-k="row:${b.id}:${r}">${esc(n)}</div>`; });
        h += '</div></details>';
      } else {
        h += `<div class="leaf" data-k="block:${b.id}"><span class="sw" style="background:${b.color}"></span>${esc(b.name)}<span class="num">${b.devCount}</span></div>`;
      }
    }
    h += '</div></details>';
  }
  h += `<details><summary>${tr('Pads e pinos')}</summary><div class="kids">`;
  for (const p of PADS) h += `<div class="leaf" data-k="pad:${p.pin.n}">${p.pin.n ? `${p.pin.n} · ` : ''}${esc(p.pin.name)}</div>`;
  h += '</div></details>';
  h += `<details><summary>${tr('Inscrições no metal')}</summary><div class="kids">`;
  for (const m of MARKS) h += `<div class="leaf" data-k="mark:${m.id}">${esc(m.name)}</div>`;
  h += '</div></details>';
  h += `<details><summary>${tr('Nós de alimentação')}</summary><div class="kids"><div class="leaf" data-k="net:${M.VDD}">VDD</div><div class="leaf" data-k="net:${M.VSS}">VSS</div></div></details>`;
  h += '</div></details>';
  tree.innerHTML = h;
  tree.addEventListener('click', (e) => {
    const el = e.target.closest('[data-k]');
    if (!el) return;
    if (el.tagName === 'SUMMARY') e.preventDefault();
    selectKey(el.dataset.k, true);
  });
}
function selectKey(k, fly) {
  const [t, a, b] = k.split(':');
  if (t === 'package') select({ type: 'package' }, fly);
  else if (t === 'chip') select({ type: 'chip' }, fly);
  else if (t === 'block' && BLOCK_BY_ID[a]) select({ type: 'block', obj: BLOCK_BY_ID[a] }, fly);
  else if (t === 'row' && BLOCK_BY_ID[a]?.rowPx?.[+b]) selectRow(BLOCK_BY_ID[a], +b, fly);
  else if (t === 'pad') { const p = PADS.find((q) => q.pin.n === +a); if (p) select({ type: 'pad', obj: p }, fly); }
  else if (t === 'mark') { const m = MARKS.find((q) => q.id === a); if (m) select({ type: 'mark', obj: m, rect: m.rect }, fly); }
  else if (t === 'dev' && DEV[+a]) select({ type: 'device', obj: DEV[+a] }, fly);
  else if (t === 'cell' && CELLS[+a]) select({ type: 'cell', obj: CELLS[+a] }, fly);
  else if (t === 'net' && NETS[+a]) select({ type: 'net', id: +a }, fly);
}
function selKey() {
  switch (sel.type) {
    case 'block': return `block:${sel.obj.id}`;
    case 'row': return `row:${sel.block.id}:${sel.r}`;
    case 'pad': return `pad:${sel.obj.pin.n}`;
    case 'device': return `dev:${sel.obj.id}`;
    case 'cell': return `cell:${sel.obj.id}`;
    case 'net': return `net:${sel.id}`;
    case 'mark': return `mark:${sel.obj.id}`;
    default: return sel.type;
  }
}
function markTree() {
  tree.querySelectorAll('.sel').forEach((e) => e.classList.remove('sel'));
  const el = tree.querySelector(`[data-k="${selKey()}"]`);
  if (el) el.classList.add('sel');
}
buildTree();

// ---------------------------------------------------------------------
//  Camadas
// ---------------------------------------------------------------------
const layersDiv = document.getElementById('layers');
let labelsOn = true;
const LAYER_UI = [
  ['Encapsulamento', '#e9e3d6', true, (v) => { pkg.group.visible = v; }],
  ['Fios de ligação', '#dfe3ea', true, (v) => { wires.visible = v; }],
  ['Vidro de passivação', '#9fc4ff', false, (v) => { glass.visible = v; }, 'Camada isolante que cobre o chip. As aberturas sobre os pads são supostas: as máscaras usadas não as trazem.'],
  ['Alumínio (metal)', '#d5d9e0', true, (v) => { layerMeshes.metal.visible = v; }, 'Trilhas de cima. As depressões escuras são os pontos em que o metal desce por um contato.'],
  ['Metal translúcido (raio-X)', '#8090a8', false, (v) => { for (const m of [MATS.metal, MATS.dip]) { m.transparent = v; m.opacity = v ? 0.25 : 1; m.depthWrite = !v; m.needsUpdate = true; } }],
  ['Óxido (isolante)', '#b8cbe6', false, (v) => { oxide.visible = v; }, 'Dióxido de silício que separa o silício, o polissilício e o metal. Mostrado como um bloco translúcido.'],
  ['Contatos', '#3a3a48', true, (v) => { layerMeshes.contact.visible = v; }, 'Janelas no óxido em que o metal desce até o polissilício ou a difusão. O arquivo desta máscara chama-se "vias".'],
  ['Polissilício', '#bf4a2a', true, (v) => { layerMeshes.poly.visible = v; }, 'Trilhas de baixo e portas dos transistores: onde ele cruza a difusão, desce até o óxido fino sobre o canal.'],
  ['Contatos enterrados', '#4a1208', true, (v) => { layerMeshes.buried.visible = v; }, 'Janelas em que o polissilício toca a difusão direto, sem passar pelo metal.'],
  ['Difusão p+', '#8f9b3a', true, (v) => { layerMeshes.diff.visible = v; }, 'Regiões condutoras dentro do silício: fontes, drenos e ligações curtas.'],
  ['Canais dos transistores', '#5c6b22', true, (v) => { layerMeshes.gate.visible = v; }, 'Não é uma máscara: é calculada, onde o polissilício cruza a difusão fora dos contatos enterrados.'],
  ['Mapa de blocos', '#ff7f50', true, (v) => { overlay.visible = v; }],
  ['Rótulos', '#ffffff', true, (v) => { labelsOn = v; }],
];
LAYER_UI.forEach(([name, color, on, fn, tip], i) => {
  const l = document.createElement('label');
  if (tip) l.title = tr(tip);
  l.innerHTML = `<input type="checkbox" ${on ? 'checked' : ''} data-i="${i}"><span class="sw" style="background:${color}"></span>${tr(name)}`;
  layersDiv.appendChild(l);
  fn(on);
});
layersDiv.addEventListener('change', (e) => { const i = +e.target.dataset.i; LAYER_UI[i][3](e.target.checked); redraw(); });
const exag = document.getElementById('exag'), exVal = document.getElementById('exVal');
exag.addEventListener('input', () => { exVal.textContent = `${exag.value}×`; setExaggeration(+exag.value); redraw(); });

// ---------------------------------------------------------------------
//  Busca
// ---------------------------------------------------------------------
// palavras em português e em inglês, para a busca funcionar nas duas línguas
const ALIASES = {
  regs: 'registradores índice scratchpad scratch-pad R0 R15 pares index registers pairs', stack: 'pilha PC contador de programa stack endereço program counter address',
  stackp: 'refresh ponteiro seleção palavra stack pointer word select', pcinc: 'incrementador PC endereço A1 A2 A3 incrementer program counter address', regp: 'endereçamento refresh registradores addressing registers', ioctl: 'CM-ROM SYNC RESET TEST E/S I/O',
  clk: 'clock φ1 φ2 fase phase', ctrlA: 'controle ciclo SC INH JMS BBL control cycle', ctrlB: 'condição JCN ISZ controle condition control', decoder: 'decodificador decoder opcode',
  ir: 'instrução OPR OPA IR instruction register', timing: 'temporização estados A1 M1 X1 SYNC timing contador states counter', cmram: 'CM-RAM DCL banco bank',
  data: 'ULA ALU somador acumulador ACC temporário TMP carry CY DAA KBP adder accumulator temporary', iobuf: 'barramento dados D0 D1 D2 D3 I/O buffers data bus',
};
const searchIdx = [];
for (const b of BLOCKS) searchIdx.push({ label: b.name, sub: b.group, key: `block:${b.id}`, hay: `${b.name} ${ALIASES[b.id] || ''}` });
for (const p of PADS) searchIdx.push({ label: p.pin.n ? tr`Pino ${p.pin.n}: ${p.pin.name}` : p.pin.name, sub: p.pin.kind, key: `pad:${p.pin.n}`, hay: `pino pin pad ${p.pin.n} ${p.pin.name} ${p.pin.label}` });
for (let r = 0; r < 8; r++) searchIdx.push({ label: tr`Par de registradores P${r}`, sub: `R${2 * r}, R${2 * r + 1}`, key: `row:regs:${r}`, hay: `P${r} par R${2 * r} R${2 * r + 1} registrador register pair` });
for (let r = 0; r < 4; r++) searchIdx.push({ label: tr`Pilha: palavra PC${r}`, sub: '12 bits', key: `row:stack:${r}`, hay: `PC${r} pilha palavra stack word` });
for (const i of INSTRUCTIONS) searchIdx.push({ label: tr`Instrução ${i}`, sub: tr('decodificador'), key: 'block:decoder', hay: `${i} instrução instruction` });
searchIdx.push({ label: 'VDD', sub: tr('nó de alimentação'), key: `net:${M.VDD}`, hay: 'vdd alimentação power supply' });
searchIdx.push({ label: 'VSS', sub: tr('nó de alimentação'), key: `net:${M.VSS}`, hay: 'vss terra ground alimentação power supply' });
for (const m of MARKS) searchIdx.push({ label: m.name, sub: tr('inscrição no metal'), key: `mark:${m.id}`, hay: `${m.name} inscrição inscription ${m.words}` });
searchIdx.push({ label: tr('Encapsulamento DIP-16'), sub: '', key: 'package', hay: 'encapsulamento package dip cerâmico ceramic' });
searchIdx.push({ label: tr('Pastilha inteira'), sub: '', key: 'chip', hay: 'pastilha die chip 4004 whole' });
// sinais, por último: as linhas de memória, os pinos e os blocos vêm antes deles na lista
for (const [name, nodes] of Object.entries(SIGNALS)) searchIdx.push({ label: name, sub: signalText(name), key: `net:${nodes.split(' ').sort((a, b) => (a[0] === '~') - (b[0] === '~'))[0].replace('~', '')}`, hay: `sinal signal ${name} ${signalText(name)}` });
const search = document.getElementById('search'), results = document.getElementById('results');
search.placeholder = tr('Buscar: ULA, R7, ACC.0, pino 9, #1234 (dispositivo), nó 56…');
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let resList = [], resSel = 0;
search.addEventListener('input', () => {
  const q = norm(search.value.trim());
  if (!q) { results.style.display = 'none'; return; }
  const words = q.split(/\s+/);
  resList = searchIdx.filter((e) => { const h = norm(e.hay + ' ' + e.label); return words.every((w) => h.includes(w)); }).slice(0, 12);
  const mDev = /^#?(\d+)$/.exec(q), mNet = /^(?:no|node)\s*(\d+)$/.exec(q);
  if (mDev && DEV[+mDev[1]]) resList.unshift({ label: tr`Dispositivo #${mDev[1]}`, sub: KIND[DEV[+mDev[1]].kind][0], key: `dev:${mDev[1]}` });
  if (mNet && NETS[+mNet[1]]) resList.unshift({ label: tr`Nó ${mNet[1]}`, sub: netName(+mNet[1]), key: `net:${mNet[1]}` });
  resSel = 0;
  results.innerHTML = resList.map((r, i) => `<li data-i="${i}" class="${i === 0 ? 'on' : ''}">${esc(r.label)}<small>${esc(r.sub)}</small></li>`).join('') || `<li>${tr('Nada encontrado')}</li>`;
  results.style.display = 'block';
});
// pointerdown (mouse e toque) antes do blur do campo, que esconde a lista
results.addEventListener('pointerdown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
search.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    resSel = (resSel + (e.key === 'ArrowDown' ? 1 : -1) + resList.length) % Math.max(1, resList.length);
    [...results.children].forEach((li, i) => li.classList.toggle('on', i === resSel));
    e.preventDefault();
  } else if (e.key === 'Enter' && resList.length) pick(resSel);
  else if (e.key === 'Escape') { results.style.display = 'none'; search.blur(); }
});
search.addEventListener('blur', () => setTimeout(() => { results.style.display = 'none'; }, 150));
function pick(i) { selectKey(resList[i].key, true); results.style.display = 'none'; search.blur(); }

// ---------------------------------------------------------------------
//  Mouse
// ---------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let cursorPt = null, hover = null, downAt = null;
function setNdc(e) {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}
function planeHit(y) {
  plane.constant = -y;
  const p = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, p) ? p : null;
}
const camDist = () => camera.position.distanceTo(controls.target);
// Seleção sob o cursor sem o raycast do Three.js, que testaria uma a uma todas as caixas.
// Uma grade (CSR) guarda, para cada célula de 16 px da máscara, os retângulos que a tocam; o raio
// percorre só as células que atravessa (DDA), da mais próxima para a mais distante, e para assim
// que nenhuma caixa à frente pode estar mais perto que o acerto encontrado.
const PICK_CELL = 16;
// O transistor vai do canal ao topo do polissilício, ou só até o canal com o polissilício desligado. O resto
// são as mesmas peças desenhadas.
const PICK_LAYERS = [
  { key: 'device', y0: LAYERS.gate.y0, y1: 0, arr: LYR.gate },
  ...PARTS.filter((p) => p[1] !== LYR.gate).map(([key, arr, y0, y1]) => ({ key, arr, y0, y1 })),
];
for (const L of PICK_LAYERS) L.stamp = new Uint32Array(L.arr.length / 5);
const PCOLS = Math.ceil(M.width / PICK_CELL) + 1, PROWS = Math.ceil(M.height / PICK_CELL) + 1;
const pickGrid = (() => {
  const N = PCOLS * PROWS, start = new Uint32Array(N + 1);
  const each = (fn) => PICK_LAYERS.forEach((L, li) => {
    const a = L.arr;
    for (let i = 0, r = 0; i < a.length; i += 5, r++) {
      const i0 = Math.floor(a[i] / PICK_CELL), i1 = Math.min(PCOLS - 1, Math.floor(a[i + 2] / PICK_CELL));
      const j0 = Math.floor(a[i + 1] / PICK_CELL), j1 = Math.min(PROWS - 1, Math.floor(a[i + 3] / PICK_CELL));
      for (let cj = j0; cj <= j1; cj++) for (let ci = i0; ci <= i1; ci++) fn(cj * PCOLS + ci, (li << 20) | r);
    }
  });
  each((c) => { start[c + 1]++; });
  for (let c = 0; c < N; c++) start[c + 1] += start[c];
  const fill = start.slice(0, N), items = new Uint32Array(start[N]);
  each((c, v) => { items[fill[c]++] = v; });
  return { start, items };
})();
let pickMark = 0;
// distância do raio até uma caixa alinhada aos eixos (método das placas); Infinity se não acerta.
// Com a câmera dentro da caixa só a face de trás está à frente: ela não é desenhada e é ignorada,
// como no raycast do Three.js (material FrontSide).
function rayBox(o, d, x0, y0, z0, x1, y1, z1) {
  let t0 = -Infinity, t1 = Infinity;
  for (const [ov, dv, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(dv) < 1e-12) { if (ov < a || ov > b) return Infinity; continue; }
    let ta = (a - ov) / dv, tb = (b - ov) / dv;
    if (ta > tb) [ta, tb] = [tb, ta];
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return Infinity;
  }
  return t0 >= 0 ? t0 : Infinity;
}
// devolve {type:'device', obj} ou {type:'net', id} sob o cursor
function pickObject() {
  if (camDist() > 3200) return null;
  const o = raycaster.ray.origin, d = raycaster.ray.direction;
  PICK_LAYERS[0].y1 = shown('poly') ? LAYERS.poly.y1 + 0.08 : LAYERS.gate.y1;
  const active = PICK_LAYERS.map((L) => (L.key === 'device' ? shown('poly') || shown('gate') : shown(L.key) && !(L.key === 'metal' && MATS.metal.transparent)));
  // trecho do raio dentro da faixa das camadas (0 ≤ y ≤ topo), em px da máscara. Com a câmera rente
  // à pastilha ela pode estar dentro dessa faixa, e o raio pode até subir.
  const yTop = LAYERS.metal.y1 * EX;
  let tA, tB;
  if (o.y > yTop) {
    if (d.y > -1e-9) return null; // acima de tudo e sem descer
    tA = (yTop - o.y) / d.y; tB = -o.y / d.y;
  } else {
    tA = 0;
    tB = d.y < -1e-9 ? -o.y / d.y : d.y > 1e-9 ? (yTop - o.y) / d.y : Infinity;
  }
  tB = Math.min(tB, tA + 8000); // raio quase horizontal: até 8 mm bastam
  const u0 = (o.x + d.x * tA + HX) / S, v0 = (o.z + d.z * tA + HZ) / S;
  const du = d.x * (tB - tA) / S, dv = d.z * (tB - tA) / S;
  const tAt = (s) => tA + s * (tB - tA);
  pickMark++;
  let best = Infinity, hit = -1, hitLayer = -1;
  const { start, items } = pickGrid;
  let ci = Math.floor(u0 / PICK_CELL), cj = Math.floor(v0 / PICK_CELL);
  const ce = Math.floor((u0 + du) / PICK_CELL), cje = Math.floor((v0 + dv) / PICK_CELL);
  const su = Math.sign(du), sv = Math.sign(dv);
  const tdu = su ? PICK_CELL / Math.abs(du) : Infinity, tdv = sv ? PICK_CELL / Math.abs(dv) : Infinity;
  let tmu = su ? (su > 0 ? (ci + 1) * PICK_CELL - u0 : u0 - ci * PICK_CELL) / Math.abs(du) : Infinity;
  let tmv = sv ? (sv > 0 ? (cj + 1) * PICK_CELL - v0 : v0 - cj * PICK_CELL) / Math.abs(dv) : Infinity;
  for (let steps = 0; steps < 4096; steps++) {
    if (ci >= 0 && cj >= 0 && ci < PCOLS && cj < PROWS) {
      const c = cj * PCOLS + ci;
      for (let k = start[c]; k < start[c + 1]; k++) {
        const e = items[k], li = e >>> 20, r = e & 0xfffff;
        if (!active[li]) continue;
        const L = PICK_LAYERS[li];
        if (L.stamp[r] === pickMark) continue;
        L.stamp[r] = pickMark;
        const a = L.arr, i = r * 5;
        const t = rayBox(o, d, pxToX(a[i]), L.y0 * EX, pxToZ(a[i + 1]), pxToX(a[i + 2]), L.y1 * EX, pxToZ(a[i + 3]));
        if (t < best) { best = t; hit = a[i + 4]; hitLayer = li; }
      }
    }
    if (ci === ce && cj === cje) break;
    let s;
    if (tmu < tmv) { s = tmu; tmu += tdu; ci += su; } else { s = tmv; tmv += tdv; cj += sv; }
    if (s > 1 || best <= tAt(s)) break; // a próxima célula começa depois do acerto
  }
  if (hitLayer < 0) return null;
  const L = PICK_LAYERS[hitLayer];
  if (L.key === 'device') return { type: 'device', obj: DEV[hit] };
  if (hit === 0xffff || !NETS[hit]) return null;
  return { type: 'net', id: hit, layer: L.key };
}
let moveQueued = null;
renderer.domElement.addEventListener('pointermove', (e) => { moveQueued = e; });
function processMove() {
  if (!moveQueued) return;
  const e = moveQueued; moveQueued = null;
  setNdc(e);
  cursorPt = planeHit(surfaceY());
  hover = flight ? null : pickObject();
  if (hover && hover.type === 'device') {
    boxTo(hoverBox, hover.obj.rect, 0, LAYERS.metal.y1 + 0.25); hoverBox.visible = true;
  } else hoverBox.visible = false;
  renderer.domElement.style.cursor = hover ? 'pointer' : '';
}
// Toque: um gesto com dois dedos (zoom/giro) não vira clique ao soltar, e dois toques rápidos no
// mesmo lugar fazem o papel do duplo clique (voar até o objeto).
const touchPtrs = new Set();
let multiTouch = false, lastTap = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  downAt = [e.clientX, e.clientY];
  if (e.pointerType === 'touch') { touchPtrs.add(e.pointerId); if (touchPtrs.size > 1) multiTouch = true; }
});
// Clicar, arrastar ou girar a roda interrompe o voo. No elemento de fora e na fase de captura: os controles
// já estão religados quando recebem o mesmo evento, e o gesto que interrompe também vale.
for (const type of ['pointerdown', 'wheel']) container.addEventListener(type, () => { if (flight) { flight = null; controls.enabled = true; } }, { capture: true, passive: true });
const endTouch = (e) => { touchPtrs.delete(e.pointerId); const was = multiTouch; if (!touchPtrs.size) multiTouch = false; return was; };
renderer.domElement.addEventListener('pointercancel', endTouch);
renderer.domElement.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'touch' && endTouch(e)) return;
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > (e.pointerType === 'touch' ? 10 : 5) || e.button !== 0) return;
  setNdc(e);
  let dbl = false;
  if (e.pointerType === 'touch') {
    const now = performance.now();
    dbl = !!lastTap && now - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
    lastTap = dbl ? null : { t: now, x: e.clientX, y: e.clientY };
  }
  handleClick(dbl);
});
renderer.domElement.addEventListener('dblclick', (e) => { setNdc(e); handleClick(true); });
function handleClick(fly) {
  const p = planeHit(surfaceY());
  const onDie = p && Math.abs(p.x) <= HX && Math.abs(p.z) <= HZ;
  if (onDie) {
    const pad = PADS.find((q) => Math.abs(q.x - p.x) < q.w / 2 && Math.abs(q.z - p.z) < q.h / 2);
    if (pad && camDist() > 250) { select({ type: 'pad', obj: pad }, fly); return; }
  }
  const o = pickObject();
  const mark = onDie && MARKS.find((m) => inRect(m.rect, p.x, p.z));
  if (mark && (!o || (o.type === 'net' && !NETS[o.id].gates.length && !NETS[o.id].terms.length))) { select({ type: 'mark', obj: mark, rect: mark.rect }, fly); return; }
  if (o) {
    if (o.type === 'device') { select(o, fly); return; }
    // em zoom médio, um clique no meio de uma porta lógica seleciona a porta
    if (camDist() > 500 && onDie) {
      const c = near('cells', p.x, p.z, 1).find((cc) => inRect(cc.rect, p.x, p.z));
      if (c && camDist() < 1500) { select({ type: 'cell', obj: c }, fly); return; }
    }
    if (camDist() < 1500) { select({ type: 'net', id: o.id }, fly); return; }
  }
  if (!p) return;
  if (onDie) {
    const b = blockOfPoint(p.x, p.z);
    select(b ? { type: 'block', obj: b } : { type: 'chip' }, fly);
  } else {
    const q = planeHit(0);
    if (q && Math.abs(q.x) < 10500 && Math.abs(q.z) < 4200) select({ type: 'package' }, fly);
  }
}
window.addEventListener('keydown', (e) => {
  // só a busca fica com as teclas: numa caixa ou no controle do exagero, que guardam o foco depois do clique, os atalhos valem
  if (e.target.tagName === 'INPUT' && !['checkbox', 'range'].includes(e.target.type)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+R, Ctrl+E, Ctrl+± ficam com o navegador
  if (e.key === 'e' || e.key === 'E') { setView(view === 'sch' ? '3d' : 'sch'); return; }
  if (view === 'sch') {
    if (e.key === '+' || e.key === '=') sch.zoom(1.8);
    else if (e.key === '-' || e.key === '_') sch.zoom(1 / 1.8);
    else if (e.key === 'r' || e.key === 'R') sch.fit();
    else if (e.key === 'l' || e.key === 'L') sch.setLevel(sch.level === 'trans' ? 'logic' : 'trans');
    else if (e.key === 'v' || e.key === 'V') sch.setNeighborhood(!sch.neighborhood);
    else if (e.key === 'Escape' || e.key === 'Backspace') goUp();
    return;
  }
  const d = viewDist(), polar = controls.getPolarAngle(); // o zoom mantém a inclinação
  if (e.key === '+' || e.key === '=') flyTo(controls.target.clone(), d / 2.2, polar);
  else if (e.key === '-' || e.key === '_') flyTo(controls.target.clone(), d * 2.2, polar);
  else if (e.key === 'r' || e.key === 'R') { select({ type: 'package' }); flyTo(HOME.target, homeDist(), HOME.polar); }
  else if (e.key === 't' || e.key === 'T') flyTo(controls.target.clone(), d, 0.0001);
  else if (e.key === 'Escape' || e.key === 'Backspace') goUp();
});

// ---------------------------------------------------------------------
//  Rótulos HTML com nível de detalhe
// ---------------------------------------------------------------------
const labelLayer = document.getElementById('labels');
const pool = [];
let used = 0;
const placed = [];
const _v = new THREE.Vector3();
function label(text, cls, x, y, z, color, force) {
  _v.set(x, y, z).project(camera);
  if (_v.z > 1 || _v.x < -1.05 || _v.x > 1.05 || _v.y < -1.05 || _v.y > 1.05) return;
  const big = cls === 'block' || cls === 'selbadge';
  const sx = (_v.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-_v.y * 0.5 + 0.5) * window.innerHeight - (cls === 'selbadge' ? 30 : 0); // acima do dispositivo, sem cobri-lo
  const w = text.length * (big ? 7.4 : 6.2) + 16, h = big ? 22 : 16;
  if (!force) for (const p of placed) if (Math.abs(p[0] - sx) * 2 < p[2] + w && Math.abs(p[1] - sy) * 2 < p[3] + h) return;
  placed.push([sx, sy, w, h]);
  let el = pool[used];
  if (!el) { el = document.createElement('div'); labelLayer.appendChild(el); pool.push(el); }
  used++;
  if (el._t !== text) { el.textContent = text; el._t = text; }
  const c = `lbl ${cls}`;
  if (el.className !== c) el.className = c;
  if (color) el.style.setProperty('--c', color);
  el.style.display = '';
  el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%)`;
}
const SHORT = { chaveamento: tr('chav.'), carga: tr('carga'), bootstrap: 'bootstrap', 'pull-up': 'pull-up', passagem: tr('pass.'), capacitor: 'cap.', esd: 'ESD' };
const ROW_LABELS = [];
for (const b of BLOCKS) if (b.rowNames) b.rowNames.forEach((n, r) => { const rr = rowRect(b, r); ROW_LABELS.push({ text: n, x: rr[0] - 8, z: (rr[1] + rr[3]) / 2 }); });
function updateLabels() {
  used = 0; placed.length = 0;
  if (labelsOn) {
    const d = camDist(), v = viewDist(); // v escolhe o nível de detalhe, como no HUD
    const y = topY() + 2;
    const tx = controls.target.x, tz = controls.target.z;
    if (sel.type === 'device' && v < 900) {
      const t = sel.obj;
      label(`#${t.id} · ${KIND[t.kind][0]}`, 'selbadge', (t.rect[0] + t.rect[2]) / 2, y, (t.rect[1] + t.rect[3]) / 2, null, true);
    }
    if (v < 170) for (const t of near('devs', tx, tz, d * 1.1).slice(0, 70)) label(SHORT[t.kind], 'mini', (t.rect[0] + t.rect[2]) / 2, y, (t.rect[1] + t.rect[3]) / 2);
    if (v < 520 && v >= 70) for (const c of near('cells', tx, tz, d * 1.3).slice(0, 80)) label(c.type, 'cell', (c.rect[0] + c.rect[2]) / 2, y, (c.rect[1] + c.rect[3]) / 2);
    if (v < 2200 && v > 120) for (const l of ROW_LABELS) if (Math.abs(l.x - tx) < d * 1.6 && Math.abs(l.z - tz) < d * 1.6) label(l.text, 'cell', l.x, y, l.z);
    if (v < 2200 && v > 120) for (const m of MARKS) label(m.name, 'cell', (m.rect[0] + m.rect[2]) / 2, y, m.rect[3] + 8);
    if (v < 5000 && v > 220) for (const p of PADS) label(p.pin.n ? `${p.pin.n} ${p.pin.name}` : p.pin.name, 'pad', p.x, y, p.z);
    if (v < 16000 && v > 900) {
      // o bloco selecionado vem primeiro e sempre aparece; os vizinhos desviam dele
      const selB = sel.type === 'block' ? sel.obj : null;
      for (const b of selB ? [selB, ...BLOCKS.filter((x) => x !== selB)] : BLOCKS) {
        const r = b.rects[0];
        label(b.name, 'block', (r[0] + r[2]) / 2, y, (r[1] + r[3]) / 2, b.color, b === selB);
      }
    }
    if (v > 9000) for (const p of PINS) { const tip = pkg.pinTips[p.n]; label(`${p.n} ${p.name}`, 'pkg', tip.x, -900, tip.z + Math.sign(tip.z) * 900); }
  }
  for (let i = used; i < pool.length; i++) if (pool[i].style.display !== 'none') pool[i].style.display = 'none';
}

// ---------------------------------------------------------------------
//  HUD: escala, altitude, coordenadas, minimapa
// ---------------------------------------------------------------------
const scaleBar = document.querySelector('#scalebar .bar'), scaleTxt = document.querySelector('#scalebar span');
const readout = document.getElementById('readout');
function zoomLevel(d) {
  if (d > 15000) return tr('Encapsulamento');
  if (d > 3800) return tr('Pastilha inteira');
  if (d > 900) return tr('Blocos funcionais');
  if (d > 170) return tr('Portas lógicas');
  return tr('Transistores');
}
function updateHud() {
  const d = viewDist();
  const umPerPx = (fovK() * d) / window.innerHeight;
  const target = umPerPx * 110;
  const pow = Math.pow(10, Math.floor(Math.log10(target)));
  const nice = [1, 2, 5, 10].map((k) => k * pow).filter((v) => v <= target).pop() || pow;
  scaleBar.style.width = `${nice / umPerPx}px`;
  scaleTxt.textContent = fmtLen(nice);
  const lines = [tr`Nível: ${zoomLevel(d)}`, tr`Altitude: ${fmtLen(Math.max(0, camera.position.y - surfaceY()))}`];
  if (cursorPt && Math.abs(cursorPt.x) <= HX && Math.abs(cursorPt.z) <= HZ) {
    lines.push(tr`Cursor: x ${Math.round(cursorPt.x + HX)} µm · y ${Math.round(cursorPt.z + HZ)} µm`);
    const b = blockOfPoint(cursorPt.x, cursorPt.z);
    if (b) lines.push(tr`Sobre: ${b.name}`);
  }
  if (hover) lines.push(hover.type === 'device' ? tr`Dispositivo #${hover.obj.id}: ${KIND[hover.obj.kind][0]}` : `${netName(hover.id)} (${LAYERS[hover.layer].name})`);
  const txt = lines.join('\n');
  if (readout._t !== txt) { readout.textContent = txt; readout._t = txt; }
}

const mini = document.getElementById('minimap');
const mctx = mini.getContext('2d');
const MW = mini.width, MH = mini.height, MS = Math.min(MW / (CHIP.dieW + 300), MH / (CHIP.dieH + 300));
const mx = (x) => MW / 2 + x * MS, mz = (z) => MH / 2 + z * MS;
const miniBg = document.createElement('canvas');
miniBg.width = MW; miniBg.height = MH;
(() => {
  const g = miniBg.getContext('2d');
  g.fillStyle = '#0d1018'; g.fillRect(0, 0, MW, MH);
  g.fillStyle = '#2c2840'; g.fillRect(mx(-HX), mz(-HZ), CHIP.dieW * MS, CHIP.dieH * MS);
  const draw = (k, color, alpha) => {
    g.fillStyle = color; g.globalAlpha = alpha;
    const a = LYR[k];
    for (let i = 0; i < a.length; i += 5) g.fillRect(mx(pxToX(a[i])), mz(pxToZ(a[i + 1])), Math.max(0.4, (a[i + 2] - a[i]) * S * MS), Math.max(0.4, (a[i + 3] - a[i + 1]) * S * MS));
  };
  draw('diff', '#8f9b3a', 0.8); draw('poly', '#c0502c', 0.7); draw('metal', '#aab4cc', 0.45);
  g.globalAlpha = 1;
})();
const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
function updateMinimap() {
  mctx.drawImage(miniBg, 0, 0);
  const pts = [];
  for (const [cx, cy] of corners) {
    raycaster.setFromCamera(new THREE.Vector2(cx, cy), camera);
    let p = planeHit(0);
    if (!p) { const dir = raycaster.ray.direction.clone(); dir.y = 0; dir.normalize(); p = controls.target.clone().addScaledVector(dir, 60000); }
    pts.push(p);
  }
  mctx.strokeStyle = '#ffd34d'; mctx.lineWidth = 1.5; mctx.fillStyle = 'rgba(255,211,77,0.12)';
  mctx.beginPath();
  pts.forEach((p, i) => { const X = THREE.MathUtils.clamp(mx(p.x), -500, 800), Y = THREE.MathUtils.clamp(mz(p.z), -500, 800); i ? mctx.lineTo(X, Y) : mctx.moveTo(X, Y); });
  mctx.closePath(); mctx.fill(); mctx.stroke();
  mctx.fillStyle = '#ffd34d';
  mctx.beginPath(); mctx.arc(mx(controls.target.x), mz(controls.target.z), 2.5, 0, 7); mctx.fill();
}
mini.addEventListener('click', (e) => {
  const r = mini.getBoundingClientRect();
  const x = ((e.clientX - r.left) * (MW / r.width) - MW / 2) / MS, z = ((e.clientY - r.top) * (MH / r.height) - MH / 2) / MS;
  flyTo(new THREE.Vector3(x, 0, z), Math.min(viewDist(), 2500));
});

// ---------------------------------------------------------------------
//  Link da vista: #@x,y,distância,inclinação,azimute&s=seleção
// ---------------------------------------------------------------------
function readHash() {
  const m = /^#@(-?[\d.]+),(-?[\d.]+),([\d.]+),([\d.]+),(-?[\d.]+)/.exec(location.hash);
  if (!m) return false;
  const [x, z, d, p, a] = m.slice(1).map(Number);
  placeCamera(new THREE.Vector3(x - HX, 0, z - HZ), d, p, a);
  const sm = /[&;]s=([\w:.-]+)/.exec(location.hash);
  if (sm) selectKey(sm[1], false);
  const vm = /[&;]v=(sch|logic)/.exec(location.hash);
  if (vm) {
    sch.setLevel(vm[1] === 'logic' ? 'logic' : 'trans');
    setView('sch', { fly: false });
    sch.setNeighborhood(/[&;]nb\b/.test(location.hash));
  }
  else setView('3d', { fly: false });
  return true;
}
let hashTimer = 0;
function writeHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    if (flight) return;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const h = `#@${Math.round(controls.target.x + HX)},${Math.round(controls.target.z + HZ)},${Math.round(s.radius)},${s.phi.toFixed(3)},${s.theta.toFixed(3)}&s=${selKey()}${view === 'sch' ? `&v=${sch.level === 'logic' ? 'logic' : 'sch'}${sch.neighborhood ? '&nb' : ''}` : ''}`;
    try { history.replaceState(null, '', h); } catch { /* frame sem histórico */ }
  }, 400);
}
controls.addEventListener('moved', writeHash);
window.addEventListener('hashchange', readHash);

// ---------------------------------------------------------------------
//  Tela estreita (celular): painel de navegação sob demanda e painel de
//  informação como folha recolhível na parte de baixo
// ---------------------------------------------------------------------
const topbar = document.getElementById('topbar');
// a área livre mudou (barra superior, folha aberta/recolhida, conteúdo do painel): a cena 3D
// recentra na área livre e o esquema reenquadra a vizinhança
const layoutChanged = () => { updateViewOffset(); sch.insetsChanged(); };
const setTop = () => { document.documentElement.style.setProperty('--top', `${topbar.offsetHeight + 12}px`); layoutChanged(); };
new ResizeObserver(setTop).observe(topbar);
// o tamanho do rodapé e o da legenda dependem da fonte de cada sistema: a barra de escala para antes do rodapé,
// e o painel de informação, antes da legenda (0 quando estão escondidos)
for (const [id, name, size] of [['credits', '--credits-w', 'offsetWidth'], ['schlegend', '--legend-h', 'offsetHeight']]) {
  const el = document.getElementById(id);
  new ResizeObserver(() => { document.documentElement.style.setProperty(name, `${el[size]}px`); }).observe(el);
}
new ResizeObserver(layoutChanged).observe(document.getElementById('right'));
const setNav = (open) => { document.body.classList.toggle('navopen', open); };
document.getElementById('navBtn').addEventListener('click', () => setNav(!document.body.classList.contains('navopen')));
tree.addEventListener('click', (e) => { if (narrow.matches && e.target.closest('[data-k]')) setNav(false); });
for (const el of [renderer.domElement, document.getElementById('schcanvas')])
  el.addEventListener('pointerdown', () => { if (document.body.classList.contains('navopen')) setNav(false); });
document.getElementById('infoBtn').addEventListener('click', () => { document.body.classList.toggle('infomin'); });
narrow.addEventListener('change', () => { document.body.classList.remove('navopen', 'infomin'); layoutChanged(); });

// ---------------------------------------------------------------------
//  Laço principal
// ---------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateViewOffset(); // também atualiza a matriz de projeção
});
function frame(now) {
  requestAnimationFrame(frame);
  updateFlight(now);
  if (!flight) {
    controls.update(); // com amortecimento, dispara 'change' (redraw) enquanto a câmera se move
    keepInside();
    keepAbove();
  }
  if (view === 'sch') return; // o esquema desenha a si mesmo; a cena 3D fica parada
  if (moveQueued) { processMove(); dirty = true; }
  if (!dirty) return; // nada mudou: não redesenha
  dirty = false;
  const d = camDist();
  const fill = THREE.MathUtils.smoothstep(d, 900, 3600) * 0.42;
  const lineA = THREE.MathUtils.smoothstep(d, 300, 1100) * 0.9;
  for (const o of overlayMats) {
    const isSel = sel.type === 'block' && sel.obj === o.block;
    const focus = sel.type === 'net' || sel.type === 'device' || sel.type === 'cell' || sel.type === 'pad';
    o.fill.opacity = isSel ? Math.max(fill, 0.12) : focus ? Math.min(fill, 0.06) : fill;
    o.line.opacity = lineA;
  }
  renderer.render(scene, camera);
  updateLabels();
  updateHud();
  updateMinimap();
}
select({ type: 'package' });
updateViewOffset();
if (readHash()) {
  if (sel.type === 'package') {
    const b = blockOfPoint(controls.target.x, controls.target.z);
    if (b) select({ type: 'block', obj: b });
  }
} else placeCamera(HOME.target, homeDist(), HOME.polar, HOME.azim); // enquadrada na tela (retrato no celular)
requestAnimationFrame((t) => {
  frame(t);
  window.appReady = true;
  loadingEl.style.opacity = '0';
  setTimeout(() => loadingEl.remove(), 600);
});
console.info('[4004] dispositivos', DEV.length, JSON.stringify(M.counts), 'nós', NETS.length, 'portas', CELLS.length, 'VDD', M.VDD, 'VSS', M.VSS,
  'pads', PADS.map((p) => `${p.pin.label}:${p.net}`).join(' '), 'blocos', BLOCKS.map((b) => `${b.id}:${b.devCount}`).join(' '));
