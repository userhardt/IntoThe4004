// Encapsulamento cerâmico DIP de 16 pinos (C4004), cavidade aberta, e fios de ligação.
import * as THREE from 'three';
import { CHIP, PINS } from './data4004.js';

const PIN_PITCH = 2540;   // 0,1"
const ROW_SPACING = 7620; // 0,3"

export function buildPackage() {
  const group = new THREE.Group();
  group.name = 'package';
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.65, metalness: 0.0 });
  // Dentro do poço chega menos luz. Sem essa diferença de tom, na vista inclinada só as bordas de trás
  // e da esquerda aparecem (as outras somem no branco do topo), e o poço parece fora do centro.
  const shaded = new THREE.MeshStandardMaterial({ color: 0x8f8878, roughness: 0.8, metalness: 0.0, envMapIntensity: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9aa45, roughness: 0.28, metalness: 1.0 });
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xd2b25a, roughness: 0.3, metalness: 1.0 });

  const box = (mat, x0, y0, z0, x1, y1, z1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
    return m;
  };
  const OX = 10000, OZ = 3300;             // corpo externo
  const SX = 3600, SZ = 2700;              // prateleira de ligação
  const CX = 2500, CZ = 2000;              // cavidade da pastilha
  const FLOOR = -CHIP.dieThickness - 5;    // fundo da cavidade
  const SHELF = 60, TOP = 450, BOTTOM = -2400;

  box(ceramic, -OX, BOTTOM, -OZ, OX, FLOOR, OZ);
  // prateleira
  box(shaded, -SX, FLOOR, -SZ, SX, SHELF, -CZ);
  box(shaded, -SX, FLOOR, CZ, SX, SHELF, SZ);
  box(shaded, -SX, FLOOR, -CZ, -CX, SHELF, CZ);
  box(shaded, CX, FLOOR, -CZ, SX, SHELF, CZ);
  box(shaded, -CX, FLOOR, -CZ, CX, FLOOR + 2, CZ);      // fundo
  // corpo superior
  box(ceramic, -OX, FLOOR, -OZ, -SX, TOP, OZ);
  box(ceramic, SX, FLOOR, -OZ, OX, TOP, OZ);
  box(ceramic, -SX, FLOOR, -OZ, SX, TOP, -SZ);
  box(ceramic, -SX, FLOOR, SZ, SX, TOP, OZ);
  // aro dourado em volta da abertura, onde ficava a tampa (a do C4004 era dourada)
  const RI = 90, RO = 400;                 // da borda da abertura até o lado de dentro e o de fora do aro
  for (const s of [-1, 1]) {
    box(gold, -SX - RO, TOP, Math.min(s * (SZ + RI), s * (SZ + RO)), SX + RO, TOP + 10, Math.max(s * (SZ + RI), s * (SZ + RO)));
    box(gold, Math.min(s * (SX + RI), s * (SX + RO)), TOP, -SZ - RI, Math.max(s * (SX + RI), s * (SX + RO)), TOP + 10, SZ + RI);
  }
  // pad dourado de fixação da pastilha
  box(gold, -2250, FLOOR, -1750, 2250, FLOOR + 5, 1750);

  // marcação do pino 1
  const dot = new THREE.Mesh(new THREE.CylinderGeometry(260, 260, 20, 32), new THREE.MeshStandardMaterial({ color: 0xbdb6a6, roughness: 0.9 }));
  dot.position.set(-8900, TOP + 2, 2300);
  group.add(dot);

  // inscrição no topo
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#e9e3d6'; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#4a4640'; g.textAlign = 'center';
  g.font = 'bold 150px Arial, sans-serif'; g.fillText('C4004', 512, 250);
  g.font = '70px Arial, sans-serif'; g.fillText('MCS-4 · 1971', 512, 380);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(5600, 2800), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  label.rotation.x = -Math.PI / 2;
  label.position.set(6800, TOP + 1, 0);
  group.add(label);

  // dedos dourados na prateleira + pinos
  const fingers = {};
  const pinTips = {};
  for (const p of PINS) {
    const south = p.n <= 8;
    const i = south ? p.n - 1 : p.n - 9;
    const fx = south ? -2800 + i * 800 : 2800 - i * 800;
    const zIn = south ? CZ + 60 : -CZ - 60, zOut = south ? SZ : -SZ;
    box(gold, fx - 150, SHELF, Math.min(zIn, zOut), fx + 150, SHELF + 12, Math.max(zIn, zOut));
    fingers[p.n] = new THREE.Vector3(fx, SHELF + 12, zIn + (south ? 150 : -150));

    const px = south ? -8890 + i * PIN_PITCH : 8890 - i * PIN_PITCH;
    const sz = south ? 1 : -1;
    const zr = sz * ROW_SPACING / 2;
    // ombro horizontal saindo do corpo
    box(pinMat, px - 650, -900, Math.min(sz * OZ, zr + sz * 120), px + 650, -650, Math.max(sz * OZ, zr + sz * 120));
    // parte larga e perna
    box(pinMat, px - 650, -2100, zr - 120, px + 650, -650, zr + 120);
    box(pinMat, px - 230, -5600, zr - 120, px + 230, -2100, zr + 120);
    pinTips[p.n] = new THREE.Vector3(px, -5600, zr);
  }

  return { group, fingers, pinTips, top: TOP };
}

// Fios de ligação de alumínio (Ø 25 µm) do pad até o dedo do encapsulamento
export function buildBondWires(pads, fingers, padTopY) {
  const group = new THREE.Group();
  group.name = 'bondwires';
  const mat = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 1.0, roughness: 0.25 });
  for (const pad of pads) {
    const a = new THREE.Vector3(pad.x, padTopY, pad.z);
    const b = fingers[pad.pin.n];
    const m1 = a.clone().lerp(b, 0.18); m1.y = padTopY + 420;
    const m2 = a.clone().lerp(b, 0.65); m2.y = b.y + 380;
    const curve = new THREE.CatmullRomCurve3([a, m1, m2, b]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 12.5, 8, false), mat);
    tube.userData.pin = pad.pin.n;
    group.add(tube);
    // "pé" da solda (wedge bond) sobre o pad
    const foot = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 60), mat);
    foot.position.set(pad.x, padTopY + 5, pad.z);
    foot.lookAt(b.x, padTopY + 5, b.z);
    group.add(foot);
  }
  return group;
}
