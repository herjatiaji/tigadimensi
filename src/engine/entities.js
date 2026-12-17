import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { patchMaterialForPS1 } from './ps1Shaders.js';
import { clamp, createRng, lerp } from './easing.js';
import {
  buildBallisticsRange,
  buildDeepOcean,
  buildElectronicsLab,
  buildLabRoom as buildUpgradedLabRoom,
  buildUrbanStreet,
  buildWoodlandDiorama,
} from './environments.js';

function makeCanvasTexture(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function makeTileTexture(base = '#243047', line = '#334463', cells = 4) {
  return makeCanvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const step = w / cells;
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(w, i * step);
      ctx.stroke();
    }
  }, 4, 4);
}

function makeConcreteTexture() {
  const rng = createRng(1946);
  return makeCanvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#4a4e4a';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const n = Math.floor((rng() - 0.5) * 26);
        const r = clamp(74 + n, 30, 120);
        const g = clamp(78 + n, 32, 124);
        const b = clamp(73 + n, 30, 118);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.fillStyle = 'rgba(20,22,20,0.4)';
    for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 1);
    for (let x = 0; x < w; x += 32) ctx.fillRect(x, 0, 1, h);
  }, 3, 2);
}

function makeRadiationSignTexture() {
  return makeCanvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#e8c424';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#141414';
    ctx.fillRect(4, 4, w - 8, 13);
    ctx.fillStyle = '#f3d43a';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DANGER', w / 2, 13);

    const cx = w / 2;
    const cy = 38;
    ctx.fillStyle = '#141414';
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * ((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 16, a - 0.45, a + 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8c424';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function makeOscilloscopeTexture() {
  return makeCanvasTexture(64, 48, (ctx, w, h) => {
    ctx.fillStyle = '#092316';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#134d2e';
    ctx.lineWidth = 1;
    for (let x = 8; x < w; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 8; y < h; y += 8) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = '#44ff88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const y = h / 2 + Math.sin(x * 0.35) * 10 * Math.sin(x * 0.08);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
}

/**
 * CG Boost "Cubic Worlds" core primitive: slightly beveled rectangular block
 * that catches warm specular edge highlights without smooth organic rounding.
 */
function bevelBox(w, h, d, radius = null) {
  const minDim = Math.min(w, h, d);
  const r = clamp(radius ?? minDim * 0.11, 0.008, minDim * 0.28);
  return new RoundedBoxGeometry(w, h, d, 2, r);
}

function jitterColor(hex, rng, amount = 0.06) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  hsl.l = clamp(hsl.l + (rng() - 0.5) * amount * 2, 0.06, 0.94);
  hsl.s = clamp(hsl.s + (rng() - 0.5) * amount, 0.02, 1.0);
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return c;
}

export function createMaterialFactory(ps1Uniforms) {
  return function makeMat(color, opts = {}) {
    const mat = new THREE.MeshStandardMaterial({
      color: color instanceof THREE.Color ? color : new THREE.Color(color),
      roughness: opts.roughness ?? 0.62,
      metalness: opts.metalness ?? 0.06,
      flatShading: opts.flatShading ?? false,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      map: opts.map ?? null,
      side: opts.side ?? THREE.FrontSide,
    });
    const patched = patchMaterialForPS1(mat, ps1Uniforms);
    patched.flatShading = opts.flatShading ?? false;
    return patched;
  };
}

function addShadows(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return obj;
}

// ============================================================
// 0. CUBIC WORLDS MINIATURE TREE (Beveled Leaf Clusters)
// ============================================================
function buildCubicTree(props, makeMat) {
  const group = new THREE.Group();
  const rng = createRng(props.seed || 2021);
  const height = props.height ?? 2.2;
  const trunkMat = makeMat(jitterColor('#6b4b36', rng, 0.05), { roughness: 0.8 });
  const trunk = new THREE.Mesh(bevelBox(0.18, height * 0.65, 0.18, 0.025), trunkMat);
  trunk.position.y = height * 0.32;
  group.add(trunk);

  const leafPalettes = ['#4a7840', '#5d8f47', '#386335', '#749c4b'];
  const layers = 14;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const s = lerp(0.56, 0.24, t) * (0.85 + rng() * 0.3);
    const angle = i * 2.399;
    const rad = lerp(0.45, 0.08, t) * (0.7 + rng() * 0.5);
    const leaf = new THREE.Mesh(
      bevelBox(s, s * (0.8 + rng() * 0.35), s, s * 0.14),
      makeMat(jitterColor(leafPalettes[i % leafPalettes.length], rng, 0.06), { roughness: 0.72 })
    );
    leaf.position.set(
      Math.cos(angle) * rad,
      height * 0.42 + t * height * 0.58,
      Math.sin(angle) * rad
    );
    leaf.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI, (rng() - 0.5) * 0.5);
    group.add(leaf);
  }
  return { group: addShadows(group, true, true) };
}

// ============================================================
// 1. CUBIC WORLDS MINIATURE DIORAMA STAGE (Beveled Planks + Pebbles + Warm/Cool Accents)
// ============================================================
function buildDioramaStage(props, makeMat) {
  const group = new THREE.Group();
  const rng = createRng(props.seed || 707);
  const w = props.width ?? 7.6;
  const d = props.depth ?? 5.4;
  const h = props.height ?? 0.55;

  // Solid base plinth with micro-beveled edge
  const baseMat = makeMat(props.sideColor || '#1e293b', { roughness: 0.72, metalness: 0.12 });
  const base = new THREE.Mesh(bevelBox(w, h, d, 0.08), baseMat);
  base.position.y = -h / 2 - 0.04;
  group.add(base);

  // Handcrafted individual staggered beveled deck tiles with subtle per-piece tone jitter (CG Boost Cubic Worlds signature!)
  const cols = 10;
  const rows = 7;
  const pad = 0.04;
  const tileW = (w - 0.3) / cols;
  const tileD = (d - 0.3) / rows;
  const topBase = props.topColor || '#334663';

  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const tileH = 0.085 + (rng() - 0.5) * 0.018;
      const mat = makeMat(jitterColor(topBase, rng, 0.045), { roughness: 0.65, metalness: 0.06 });
      const tile = new THREE.Mesh(bevelBox(tileW - pad, tileH, tileD - pad, 0.02), mat);
      tile.position.set(
        -w / 2 + 0.15 + (ix + 0.5) * tileW,
        -tileH / 2 + 0.01,
        -d / 2 + 0.15 + (iz + 0.5) * tileD
      );
      group.add(tile);
    }
  }

  // Warm/Cyan Practical Emissive Edge String Bulbs (inspired by Cubic Worlds eaves bulbs!)
  const accent = props.accentColor || '#38bdf8';
  const bulbMat = makeMat(accent, { emissive: accent, emissiveIntensity: 2.2, roughness: 0.25 });
  const bulbCountX = 11;
  for (let i = 0; i < bulbCountX; i++) {
    const x = lerp(-w / 2 + 0.25, w / 2 - 0.25, i / (bulbCountX - 1));
    const bFront = new THREE.Mesh(bevelBox(0.11, 0.09, 0.09, 0.02), bulbMat);
    bFront.position.set(x, -0.05, d / 2 + 0.03);
    group.add(bFront);
  }
  const bulbCountZ = 8;
  for (let i = 0; i < bulbCountZ; i++) {
    const z = lerp(-d / 2 + 0.25, d / 2 - 0.25, i / (bulbCountZ - 1));
    const bSide = new THREE.Mesh(bevelBox(0.09, 0.09, 0.11, 0.02), bulbMat);
    bSide.position.set(w / 2 + 0.03, -0.05, z);
    group.add(bSide);
  }

  // Scattered low-poly beveled corner props (tactical barricades, measurement blocks, miniature pebbles)
  const rockPal = ['#475569', '#64748b', '#334155'];
  for (let i = 0; i < 14; i++) {
    const sideZ = i % 2 === 0 ? -d / 2 + 0.35 + rng() * 0.5 : d / 2 - 0.35 - rng() * 0.5;
    const posX = lerp(-w / 2 + 0.45, w / 2 - 0.45, rng());
    const s = 0.09 + rng() * 0.13;
    const pebble = new THREE.Mesh(
      bevelBox(s * 1.25, s * 0.8, s, s * 0.18),
      makeMat(jitterColor(rockPal[i % rockPal.length], rng, 0.06), { roughness: 0.78 })
    );
    pebble.position.set(posX, s * 0.35, sideZ);
    pebble.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI, (rng() - 0.5) * 0.35);
    group.add(pebble);
  }

  // Optional subtle tactical wood-and-steel range backdrop bollards at back edge
  const postMat = makeMat('#475569', { roughness: 0.5, metalness: 0.35 });
  const warnMat = makeMat('#f59e0b', { emissive: '#f59e0b', emissiveIntensity: 0.4, roughness: 0.55 });
  for (const px of [-w / 2 + 0.55, 0, w / 2 - 0.55]) {
    const bollard = new THREE.Mesh(bevelBox(0.18, 0.65, 0.18, 0.03), postMat);
    bollard.position.set(px, 0.32, -d / 2 + 0.32);
    const cap = new THREE.Mesh(bevelBox(0.2, 0.1, 0.2, 0.025), warnMat);
    cap.position.set(px, 0.66, -d / 2 + 0.32);
    group.add(bollard, cap);
  }

  return { group: addShadows(group, true, true) };
}

// ============================================================
// 2. 1946 LOS ALAMOS LAB ROOM (PS1 VHS & Diorama Compatible)
// ============================================================
function buildLabRoom(props, makeMat) {
  const group = new THREE.Group();
  const concreteTex = makeConcreteTexture();
  const floorTex = makeTileTexture('#333834', '#222623', 4);
  const signTex = makeRadiationSignTexture();
  const scopeTex = makeOscilloscopeTexture();

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.4, 8.0),
    makeMat('#ffffff', { map: floorTex, roughness: 0.92, flatShading: true })
  );
  floor.position.y = -0.2;
  group.add(floor);

  const wallMat = makeMat('#9da39a', { map: concreteTex, roughness: 0.95, flatShading: true });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 5.2, 0.35), wallMat);
  backWall.position.set(0, 2.4, -3.6);
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, 8.0), wallMat);
  leftWall.position.set(-4.6, 2.4, 0.2);
  group.add(leftWall);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.22, 0.08), makeMat('#58543d', { flatShading: true }));
  trim.position.set(0, 0.12, -3.4);
  group.add(trim);

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.05, 0.05),
    makeMat('#ffffff', { map: signTex, roughness: 0.7, flatShading: true })
  );
  sign.position.set(1.9, 2.55, -3.39);
  group.add(sign);

  // Heavy Lab Workbench Table (beveled edges look great in BOTH styles!)
  const tableGroup = new THREE.Group();
  const tableTop = new THREE.Mesh(
    bevelBox(3.2, 0.16, 1.8, 0.025),
    makeMat('#4b524f', { roughness: 0.65, metalness: 0.35 })
  );
  tableTop.position.set(0, 1.05, 0);
  tableGroup.add(tableTop);

  const legMat = makeMat('#2d3130', { metalness: 0.45 });
  for (const [lx, lz] of [[-1.4, -0.75], [1.4, -0.75], [-1.4, 0.75], [1.4, 0.75]]) {
    const leg = new THREE.Mesh(bevelBox(0.14, 1.05, 0.14, 0.02), legMat);
    leg.position.set(lx, 0.525, lz);
    tableGroup.add(leg);
  }
  group.add(tableGroup);

  const rack = new THREE.Mesh(bevelBox(1.5, 1.9, 0.9, 0.03), makeMat('#3a403a', { roughness: 0.85 }));
  rack.position.set(-3.1, 0.95, -2.7);
  group.add(rack);

  const scopeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.62),
    makeMat('#ffffff', { map: scopeTex, emissive: '#22aa55', emissiveIntensity: 0.9, flatShading: true })
  );
  scopeScreen.position.set(-3.1, 1.42, -2.24);
  group.add(scopeScreen);

  const ledMat = makeMat('#ff4422', { emissive: '#ff2200', emissiveIntensity: 1.8 });
  const led = new THREE.Mesh(bevelBox(0.1, 0.1, 0.06, 0.015), ledMat);
  led.position.set(-2.6, 0.95, -2.24);
  group.add(led);

  const boardFrame = new THREE.Mesh(bevelBox(2.4, 1.35, 0.08, 0.02), makeMat('#4e3824'));
  boardFrame.position.set(-1.1, 2.55, -3.39);
  group.add(boardFrame);
  const boardSurface = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.18, 0.09), makeMat('#1f2e24', { roughness: 0.95 }));
  boardSurface.position.set(-1.1, 2.55, -3.37);
  group.add(boardSurface);

  // Swinging overhead industrial lamp
  const lampPivot = new THREE.Group();
  lampPivot.position.set(0, 4.7, 0);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), makeMat('#181a18', { flatShading: true }));
  cord.position.y = -0.575;
  lampPivot.add(cord);

  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.32, 7, 1, false), makeMat('#2d3a2f', { metalness: 0.4, flatShading: true }));
  shade.position.y = -1.18;
  lampPivot.add(shade);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 6, 5),
    makeMat('#fff3c4', { emissive: '#ffdf85', emissiveIntensity: 2.5, flatShading: true })
  );
  bulb.position.y = -1.32;
  lampPivot.add(bulb);
  group.add(lampPivot);

  addShadows(group, true, true);
  floor.castShadow = false;

  return {
    group,
    update(t) {
      lampPivot.rotation.z = Math.sin(t * 1.15) * 0.05;
      lampPivot.rotation.x = Math.cos(t * 0.85) * 0.03;
    },
  };
}

// ============================================================
// 3. CUBIC WORLDS SLENDER ARTICULATED FIGURINE HUMAN (~5.5 Heads Tall!)
//    - Beveled cubes with subtle per-piece tone contrast
//    - Faceless cubic head + tiny protruding blocky nose + sculpted layered hair/cap
//    - Articulated upper/lower limbs with elbow & knee joints
// ============================================================
function buildBlockyHuman(props, makeMat) {
  const group = new THREE.Group();
  const rng = createRng((props.shirt || 'a').charCodeAt(1) * 97);
  const skin = props.skin || '#f0bf99';
  const shirt = props.shirt || '#3b82f6';
  const pants = props.pants || '#232e42';
  const hairColor = props.hair || '#30231a';
  const hasVest = Boolean(props.vest);
  const hasLabCoat = Boolean(props.labCoat);

  const root = new THREE.Group();
  group.add(root);

  const skinMat = makeMat(skin, { roughness: 0.68 });
  const shirtMat = makeMat(hasLabCoat ? '#e3e6df' : shirt, { roughness: 0.62 });
  const shirtAccentMat = makeMat(jitterColor(hasLabCoat ? '#d1d6cc' : shirt, rng, 0.08), { roughness: 0.65 });
  const pantsMat = makeMat(pants, { roughness: 0.72 });
  const shoeMat = makeMat('#181e29', { roughness: 0.55 });

  // Slender articulated legs (upper thigh + lower shin + beveled shoe)
  const makeLeg = (xSign) => {
    const hip = new THREE.Group();
    hip.position.set(xSign * 0.115, 0.84, 0);

    const thigh = new THREE.Mesh(bevelBox(0.175, 0.42, 0.19, 0.03), pantsMat);
    thigh.position.y = -0.2;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    const shin = new THREE.Mesh(bevelBox(0.155, 0.4, 0.17, 0.028), pantsMat);
    shin.position.y = -0.19;
    const shoe = new THREE.Mesh(bevelBox(0.165, 0.11, 0.27, 0.025), shoeMat);
    shoe.position.set(0, -0.39, 0.05);
    knee.add(shin, shoe);
    hip.add(knee);

    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Pelvis / Belt block
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.84, 0);

  const belt = new THREE.Mesh(bevelBox(0.45, 0.11, 0.25, 0.022), makeMat('#1e2530', { roughness: 0.5 }));
  belt.position.y = 0.04;
  torsoPivot.add(belt);

  // Slender sculpted Cubic Worlds torso
  const torsoMesh = new THREE.Mesh(bevelBox(0.46, 0.64, 0.25, 0.042), shirtMat);
  torsoMesh.position.y = 0.38;
  torsoPivot.add(torsoMesh);

  // Collar / neck block
  const neck = new THREE.Mesh(bevelBox(0.14, 0.12, 0.14, 0.025), skinMat);
  neck.position.y = 0.72;
  torsoPivot.add(neck);

  if (hasLabCoat) {
    const coatLeft = new THREE.Mesh(bevelBox(0.22, 0.36, 0.27, 0.025), shirtAccentMat);
    coatLeft.position.set(-0.13, 0.02, 0);
    const coatRight = coatLeft.clone();
    coatRight.position.x = 0.13;
    const lapelL = new THREE.Mesh(bevelBox(0.08, 0.26, 0.05, 0.014), shirtAccentMat);
    lapelL.position.set(-0.1, 0.56, 0.13);
    lapelL.rotation.z = -0.22;
    const lapelR = lapelL.clone();
    lapelR.position.x = 0.1;
    lapelR.rotation.z = 0.22;
    const tie = new THREE.Mesh(bevelBox(0.065, 0.36, 0.04, 0.01), makeMat('#8b2626', { roughness: 0.55 }));
    tie.position.set(0, 0.45, 0.135);
    torsoPivot.add(coatLeft, coatRight, lapelL, lapelR, tie);
  }

  let vestMesh = null;
  if (hasVest) {
    // Layered beveled tactical plate carrier (pure solid PBR blocks, zero pixel noise!)
    const vestCol = props.vestColor || '#263344';
    const vestMat = makeMat(vestCol, { roughness: 0.58, metalness: 0.12 });
    const plateMat = makeMat('#1c2533', { roughness: 0.48, metalness: 0.22 });
    const trimAccent = makeMat('#f5b82e', { emissive: '#f5b82e', emissiveIntensity: 0.35, roughness: 0.45 });

    vestMesh = new THREE.Group();
    const carrier = new THREE.Mesh(bevelBox(0.51, 0.52, 0.32, 0.04), vestMat);
    carrier.position.y = 0.39;
    vestMesh.add(carrier);

    // Modular chest MOLLE pouches & ceramic plate slab
    const frontPlate = new THREE.Mesh(bevelBox(0.36, 0.38, 0.06, 0.02), plateMat);
    frontPlate.position.set(0, 0.42, 0.16);
    const patch = new THREE.Mesh(bevelBox(0.16, 0.06, 0.03, 0.01), trimAccent);
    patch.position.set(0, 0.54, 0.195);
    vestMesh.add(frontPlate, patch);

    for (const px of [-0.12, 0, 0.12]) {
      const pouch = new THREE.Mesh(bevelBox(0.095, 0.14, 0.07, 0.018), plateMat);
      pouch.position.set(px, 0.27, 0.18);
      vestMesh.add(pouch);
    }
    for (const sx of [-0.16, 0.16]) {
      const strap = new THREE.Mesh(bevelBox(0.1, 0.08, 0.31, 0.02), plateMat);
      strap.position.set(sx, 0.68, 0);
      vestMesh.add(strap);
    }
    torsoPivot.add(vestMesh);
  }

  // HEAD: Signature CG Boost Cubic Worlds faceless cubic head + tiny protruding blocky nose!
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.77, 0);

  const headMesh = new THREE.Mesh(bevelBox(0.31, 0.34, 0.31, 0.048), skinMat);
  headMesh.position.y = 0.18;
  headPivot.add(headMesh);

  // Subtle iconic blocky Cubic Worlds nose protrusion (reads expression cleanly in profile & 3/4!)
  const nose = new THREE.Mesh(bevelBox(0.055, 0.075, 0.065, 0.014), skinMat);
  nose.position.set(0, 0.165, 0.165);
  headPivot.add(nose);

  // Sculpted layered blocky hair slabs (or cap if specified!)
  const hairMat = makeMat(hairColor, { roughness: 0.75 });
  const hairTop = new THREE.Mesh(bevelBox(0.34, 0.11, 0.34, 0.03), hairMat);
  hairTop.position.set(0, 0.34, -0.01);
  const hairBack = new THREE.Mesh(bevelBox(0.33, 0.22, 0.12, 0.025), hairMat);
  hairBack.position.set(0, 0.23, -0.13);
  const hairFringe = new THREE.Mesh(bevelBox(0.24, 0.07, 0.1, 0.02), hairMat);
  hairFringe.position.set(0.04, 0.32, 0.14);
  hairFringe.rotation.z = -0.14;
  headPivot.add(hairTop, hairBack, hairFringe);

  if (props.glasses) {
    const glassMat = makeMat('#181f29', { metalness: 0.55, roughness: 0.35 });
    const lensMat = makeMat('#bae6fd', { roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.55 });
    for (const gx of [-0.075, 0.075]) {
      const frame = new THREE.Mesh(bevelBox(0.11, 0.08, 0.03, 0.012), glassMat);
      frame.position.set(gx, 0.2, 0.165);
      const lens = new THREE.Mesh(bevelBox(0.08, 0.055, 0.034, 0.008), lensMat);
      lens.position.set(gx, 0.2, 0.166);
      headPivot.add(frame, lens);
    }
    const bridge = new THREE.Mesh(bevelBox(0.05, 0.02, 0.025, 0.005), glassMat);
    bridge.position.set(0, 0.205, 0.165);
    headPivot.add(bridge);
  }
  torsoPivot.add(headPivot);

  // Articulated Upper Arm + Forearm + Beveled Hand
  const makeArm = (xSign) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xSign * 0.31, 0.62, 0);

    const upper = new THREE.Mesh(bevelBox(0.145, 0.32, 0.155, 0.028), shirtAccentMat);
    upper.position.y = -0.14;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    const forearm = new THREE.Mesh(bevelBox(0.125, 0.27, 0.135, 0.024), hasLabCoat ? shirtMat : skinMat);
    forearm.position.y = -0.12;
    const hand = new THREE.Mesh(bevelBox(0.11, 0.12, 0.12, 0.024), skinMat);
    hand.position.y = -0.28;
    elbow.add(forearm, hand);
    shoulder.add(elbow);

    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoPivot.add(leftArm.shoulder, rightArm.shoulder);

  root.add(leftLeg.hip, rightLeg.hip, torsoPivot);
  addShadows(group, true, true);

  function setPose(poseName, t, amount = 1) {
    const breath = Math.sin(t * 2.6) * 0.012;
    root.position.y = breath;
    torsoPivot.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    leftArm.shoulder.rotation.set(0, 0, 0.1);
    leftArm.elbow.rotation.set(-0.12, 0, 0);
    rightArm.shoulder.rotation.set(0, 0, -0.1);
    rightArm.elbow.rotation.set(-0.12, 0, 0);
    leftLeg.hip.rotation.set(0, 0, 0);
    leftLeg.knee.rotation.set(0, 0, 0);
    rightLeg.hip.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);

    const a = clamp(amount, 0, 1);
    switch (poseName) {
      case 'aim':
        torsoPivot.rotation.y = lerp(0, -0.18, a);
        headPivot.rotation.y = lerp(0, 0.14, a);
        rightArm.shoulder.rotation.x = lerp(0, -1.48, a);
        rightArm.elbow.rotation.x = lerp(-0.1, -0.12, a);
        leftArm.shoulder.rotation.x = lerp(0, -1.35, a);
        leftArm.shoulder.rotation.y = lerp(0, 0.42, a);
        leftArm.elbow.rotation.x = lerp(-0.1, -0.35, a);
        leftLeg.hip.rotation.x = lerp(0, -0.12, a);
        leftLeg.knee.rotation.x = lerp(0, 0.15, a);
        rightLeg.hip.rotation.x = lerp(0, 0.14, a);
        break;
      case 'recoil':
        torsoPivot.rotation.x = lerp(0, -0.36, a);
        headPivot.rotation.x = lerp(0, -0.24, a);
        leftArm.shoulder.rotation.x = lerp(0, -0.65, a);
        leftArm.shoulder.rotation.z = lerp(0.1, 0.55, a);
        leftArm.elbow.rotation.x = lerp(-0.1, -0.7, a);
        rightArm.shoulder.rotation.x = lerp(0, -0.65, a);
        rightArm.shoulder.rotation.z = lerp(-0.1, -0.55, a);
        rightArm.elbow.rotation.x = lerp(-0.1, -0.7, a);
        leftLeg.hip.rotation.x = lerp(0, -0.2, a);
        leftLeg.knee.rotation.x = lerp(0, 0.28, a);
        break;
      case 'hold_screwdriver':
        torsoPivot.rotation.x = lerp(0, 0.28, a);
        headPivot.rotation.x = lerp(0, 0.25, a);
        rightArm.shoulder.rotation.x = lerp(0, -0.78, a);
        rightArm.shoulder.rotation.z = lerp(-0.1, 0.16, a);
        rightArm.elbow.rotation.x = lerp(-0.1, -0.55, a);
        leftArm.shoulder.rotation.x = lerp(0, -0.6, a);
        leftArm.shoulder.rotation.z = lerp(0.1, -0.18, a);
        leftArm.elbow.rotation.x = lerp(-0.1, -0.45, a);
        break;
      case 'slip_panic':
        torsoPivot.rotation.x = lerp(0.28, -0.2, a);
        headPivot.rotation.x = lerp(0.22, -0.14, a);
        rightArm.shoulder.rotation.x = lerp(-0.78, -1.35, a);
        rightArm.shoulder.rotation.z = lerp(0.16, -0.82, a);
        rightArm.elbow.rotation.x = lerp(-0.55, -0.3, a);
        leftArm.shoulder.rotation.x = lerp(-0.6, -1.1, a);
        leftArm.elbow.rotation.x = lerp(-0.45, -0.7, a);
        break;
      case 'shield_eyes':
        torsoPivot.rotation.x = lerp(0, -0.28, a);
        headPivot.rotation.x = lerp(0, -0.18, a);
        rightArm.shoulder.rotation.x = lerp(0, -1.7, a);
        rightArm.shoulder.rotation.z = lerp(-0.1, 0.35, a);
        rightArm.elbow.rotation.x = lerp(-0.1, -1.1, a);
        leftArm.shoulder.rotation.x = lerp(0, -1.65, a);
        leftArm.shoulder.rotation.z = lerp(0.1, -0.35, a);
        leftArm.elbow.rotation.x = lerp(-0.1, -1.1, a);
        leftLeg.hip.rotation.x = lerp(0, 0.22, a);
        rightLeg.hip.rotation.x = lerp(0, -0.25, a);
        rightLeg.knee.rotation.x = lerp(0, 0.3, a);
        break;
      case 'present':
        rightArm.shoulder.rotation.x = lerp(0, -0.72, a);
        rightArm.shoulder.rotation.z = lerp(-0.1, -0.42, a);
        rightArm.elbow.rotation.x = lerp(-0.1, -0.5, a);
        headPivot.rotation.y = Math.sin(t * 1.5) * 0.14 * a;
        break;
      default:
        leftArm.shoulder.rotation.x = Math.sin(t * 1.8) * 0.05;
        rightArm.shoulder.rotation.x = -Math.sin(t * 1.8) * 0.05;
        break;
    }
  }

  return { group, setPose, vestMesh };
}

// ============================================================
// 4. BEVELED LOW-POLY PISTOL + CUBIC MUZZLE FLASH
// ============================================================
function buildPistol(props, makeMat) {
  const group = new THREE.Group();
  const gun = new THREE.Group();
  group.add(gun);

  const slide = new THREE.Mesh(bevelBox(0.52, 0.13, 0.11, 0.02), makeMat('#242b36', { metalness: 0.55, roughness: 0.35 }));
  slide.position.set(0.12, 0.08, 0);
  const barrel = new THREE.Mesh(bevelBox(0.18, 0.07, 0.07, 0.015), makeMat('#11161f', { metalness: 0.7, roughness: 0.3 }));
  barrel.position.set(0.41, 0.09, 0);
  const grip = new THREE.Mesh(bevelBox(0.13, 0.28, 0.1, 0.02), makeMat('#1a1f28', { roughness: 0.7 }));
  grip.position.set(-0.08, -0.09, 0);
  grip.rotation.z = 0.22;

  gun.add(slide, barrel, grip);

  // Cubic Worlds glowing orange-gold muzzle flash cluster!
  const flashGroup = new THREE.Group();
  flashGroup.position.set(0.6, 0.09, 0);
  const flashMat = makeMat('#ffae22', { emissive: '#ff7b00', emissiveIntensity: 3.4, transparent: true, opacity: 0.95 });
  const coreMat = makeMat('#fff8d6', { emissive: '#ffefaa', emissiveIntensity: 4.5 });
  const mainShard = new THREE.Mesh(bevelBox(0.44, 0.18, 0.18, 0.03), flashMat);
  mainShard.rotation.x = 0.6;
  const subShard = new THREE.Mesh(bevelBox(0.28, 0.28, 0.14, 0.03), flashMat);
  subShard.rotation.set(0.4, 0.3, 0.7);
  const core = new THREE.Mesh(bevelBox(0.16, 0.16, 0.16, 0.03), coreMat);
  flashGroup.add(mainShard, subShard, core);
  flashGroup.visible = false;
  gun.add(flashGroup);

  addShadows(group, true, false);

  return {
    group,
    setMuzzleFlash(intensity) {
      const active = intensity > 0.02;
      flashGroup.visible = active;
      if (active) {
        const s = 0.45 + intensity * 1.15;
        flashGroup.scale.set(s, s, s);
        gun.rotation.z = intensity * 0.32;
        gun.position.x = -intensity * 0.12;
      } else {
        gun.rotation.z = 0;
        gun.position.x = 0;
      }
    },
  };
}

// ============================================================
// 5. LOW-POLY 9MM BULLET (Spins + Flattens on Kevlar Impact!)
// ============================================================
function buildBullet(props, makeMat) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const baseMat = makeMat('#e0a630', { metalness: 0.65, roughness: 0.28, flatShading: true });
  const tipMat = makeMat('#d46a2c', { metalness: 0.62, roughness: 0.3, flatShading: true });

  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.28, 8), baseMat);
  cyl.rotation.z = -Math.PI / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 8), tipMat);
  tip.rotation.z = -Math.PI / 2;
  tip.position.x = 0.25;
  body.add(cyl, tip);

  const flatDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.09, 8), tipMat);
  flatDisc.rotation.z = -Math.PI / 2;
  flatDisc.position.x = 0.08;
  flatDisc.scale.set(0.001, 0.001, 0.001);
  body.add(flatDisc);

  // Cyan cubic plasma / supersonic shock trail (matches Coffee Break glowing cyan exhaust!)
  const trailMat = makeMat('#7dd3fc', {
    emissive: '#38bdf8',
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const shockCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 8, 1, true), trailMat);
  shockCone.rotation.z = -Math.PI / 2;
  shockCone.position.x = -0.15;
  group.add(shockCone);

  addShadows(group, true, false);

  return {
    group,
    setBulletState({ spin = 0, flatten = 0, trail = 1 }) {
      body.rotation.x = spin;
      const f = clamp(flatten, 0, 1);
      body.scale.set(lerp(1, 0.42, f), lerp(1, 1.55, f), lerp(1, 1.55, f));
      flatDisc.scale.setScalar(Math.max(0.001, f));
      shockCone.visible = trail > 0.02;
      trailMat.opacity = clamp(trail, 0, 1) * 0.4;
    },
  };
}

// ============================================================
// 6. INTERACTIVE 3D BEVELED KEVLAR WEAVE CUTAWAY (Blooms & Deforms!)
// ============================================================
function buildKevlarWeave(props, makeMat) {
  const group = new THREE.Group();
  const gridCount = 9;
  const span = 2.6;
  const step = span / (gridCount - 1);
  const segs = 12;

  const frameMat = makeMat('#1f2937', { metalness: 0.42, roughness: 0.48 });
  const frameThickness = 0.13;
  const topBar = new THREE.Mesh(bevelBox(0.2, frameThickness, span + 0.34, 0.025), frameMat);
  topBar.position.set(0, span / 2 + 0.12, 0);
  const botBar = topBar.clone();
  botBar.position.y = -span / 2 - 0.12;
  const frontBar = new THREE.Mesh(bevelBox(0.2, span + 0.36, frameThickness, 0.025), frameMat);
  frontBar.position.set(0, 0, span / 2 + 0.12);
  const backBar = frontBar.clone();
  backBar.position.z = -span / 2 - 0.12;
  group.add(topBar, botBar, frontBar, backBar);

  const segments = [];
  const baseColor = new THREE.Color('#eab308');
  const hotColor = new THREE.Color('#ff4d1a');
  const coolGlow = new THREE.Color('#38e8ff');

  const hGeo = bevelBox(0.06, 0.08, span / segs + 0.025, 0.014);
  const vGeo = bevelBox(0.06, span / segs + 0.025, 0.08, 0.014);

  for (let layer = 0; layer < 2; layer++) {
    const layerX = layer * 0.18 - 0.09;
    for (let iy = 0; iy < gridCount; iy++) {
      const y = -span / 2 + iy * step;
      for (let s = 0; s < segs; s++) {
        const zMid = -span / 2 + ((s + 0.5) / segs) * span;
        const weaveOffset = ((iy + s + layer) % 2 === 0 ? 1 : -1) * 0.025;
        const mat = makeMat('#eab308', { roughness: 0.52, metalness: 0.1 });
        const mesh = new THREE.Mesh(hGeo, mat);
        mesh.position.set(layerX + weaveOffset, y, zMid);
        group.add(mesh);
        segments.push({ mesh, mat, baseX: layerX + weaveOffset, y, z: zMid, dist: Math.hypot(y, zMid), layer });
      }
    }
    for (let iz = 0; iz < gridCount; iz++) {
      const z = -span / 2 + iz * step;
      for (let s = 0; s < segs; s++) {
        const yMid = -span / 2 + ((s + 0.5) / segs) * span;
        const weaveOffset = ((iz + s + layer + 1) % 2 === 0 ? 1 : -1) * 0.025;
        const mat = makeMat('#d9a006', { roughness: 0.55, metalness: 0.1 });
        const mesh = new THREE.Mesh(vGeo, mat);
        mesh.position.set(layerX + weaveOffset, yMid, z);
        group.add(mesh);
        segments.push({ mesh, mat, baseX: layerX + weaveOffset, y: yMid, z, dist: Math.hypot(yMid, z), layer });
      }
    }
  }

  addShadows(group, true, true);

  return {
    group,
    setImpact(depth = 0, waveProgress = 0) {
      const maxR = span * 0.72;
      const waveRadius = waveProgress * maxR * 1.45;
      for (const seg of segments) {
        const normDist = clamp(seg.dist / maxR, 0, 1);
        const bulge = Math.pow(1 - normDist, 2.2) * depth * (seg.layer === 0 ? 1.0 : 0.86);
        seg.mesh.position.x = seg.baseX + bulge;

        const waveRing = Math.exp(-Math.pow((seg.dist - waveRadius) * 3.8, 2));
        const centerHeat = Math.pow(1 - normDist, 3.0) * clamp(depth * 1.1, 0, 1);
        const heat = clamp(centerHeat + waveRing * (waveProgress > 0.01 ? 0.95 : 0), 0, 1);

        seg.mat.color.copy(baseColor).lerp(hotColor, centerHeat).lerp(coolGlow, waveRing * 0.5 * clamp(waveProgress, 0, 1));
        seg.mat.emissive.copy(hotColor).lerp(coolGlow, waveRing * 0.55);
        seg.mat.emissiveIntensity = heat * 2.1;
      }
    },
  };
}

// ============================================================
// 7. 1946 DEMON CORE ASSEMBLY (Plutonium + Beryllium + Screwdriver + Blue Flash)
// ============================================================
function buildDemonCore(props, makeMat) {
  const group = new THREE.Group();

  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.68, 0.18, 10),
    makeMat('#373d3a', { metalness: 0.65, roughness: 0.55, flatShading: true })
  );
  stand.position.y = 0.09;
  group.add(stand);

  const beryMat = makeMat('#9ba5a0', { metalness: 0.72, roughness: 0.38, side: THREE.DoubleSide, flatShading: true });
  const lowerBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    beryMat
  );
  lowerBowl.position.y = 0.64;
  group.add(lowerBowl);

  const lowerRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.045, 6, 12),
    makeMat('#7d8782', { metalness: 0.7, roughness: 0.4, flatShading: true })
  );
  lowerRim.rotation.x = Math.PI / 2;
  lowerRim.position.y = 0.64;
  group.add(lowerRim);

  const coreMat = makeMat('#b8bcc4', {
    metalness: 0.82,
    roughness: 0.25,
    emissive: '#38d9ff',
    emissiveIntensity: 0.05,
    flatShading: true,
  });
  const coreSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), coreMat);
  coreSphere.position.y = 0.64;
  group.add(coreSphere);

  const upperHinge = new THREE.Group();
  upperHinge.position.set(0, 0.65, -0.54);

  const upperDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    beryMat
  );
  upperDome.position.set(0, 0, 0.54);
  upperHinge.add(upperDome);

  const thumbHole = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.03, 5, 8),
    makeMat('#5c6662', { metalness: 0.7, flatShading: true })
  );
  thumbHole.rotation.x = Math.PI / 2;
  thumbHole.position.set(0, 0.55, 0.54);
  upperHinge.add(thumbHole);

  const upperRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.045, 6, 12),
    makeMat('#88928d', { metalness: 0.7, flatShading: true })
  );
  upperRim.rotation.x = Math.PI / 2;
  upperRim.position.set(0, 0, 0.54);
  upperHinge.add(upperRim);
  group.add(upperHinge);

  const screwdriver = new THREE.Group();
  const blade = new THREE.Mesh(
    bevelBox(0.58, 0.03, 0.06, 0.008),
    makeMat('#cfd8dc', { metalness: 0.85, roughness: 0.25 })
  );
  blade.position.x = 0.15;
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.055, 0.42, 7),
    makeMat('#a35224', { roughness: 0.65, flatShading: true })
  );
  handle.rotation.z = Math.PI / 2;
  handle.position.x = 0.62;
  screwdriver.add(blade, handle);
  screwdriver.position.set(0.38, 0.67, 0.34);
  screwdriver.rotation.y = -0.65;
  group.add(screwdriver);

  const glowMat = makeMat('#38e8ff', {
    emissive: '#00c8ff',
    emissiveIntensity: 3.5,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const glowSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), glowMat);
  glowSphere.position.y = 0.65;
  group.add(glowSphere);

  const seamGlowMat = makeMat('#66f0ff', {
    emissive: '#22ddff',
    emissiveIntensity: 4.0,
    transparent: true,
    opacity: 0,
    flatShading: true,
  });
  const seamRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 6, 16), seamGlowMat);
  seamRing.rotation.x = Math.PI / 2;
  seamRing.position.y = 0.65;
  group.add(seamRing);

  const cherenkovLight = new THREE.PointLight('#22d8ff', 0, 14, 1.5);
  cherenkovLight.position.set(0, 0.75, 0.2);
  group.add(cherenkovLight);

  addShadows(group, true, true);
  glowSphere.castShadow = false;
  seamRing.castShadow = false;

  return {
    group,
    setCoreState({ gap = 0.35, slip = 0, criticality = 0, t = 0 }) {
      upperHinge.rotation.x = -clamp(gap, 0, 1.2) * 0.58;
      const s = clamp(slip, 0, 1);
      screwdriver.position.set(
        lerp(0.38, 1.15, s),
        lerp(0.67, 0.08, s * s),
        lerp(0.34, 0.72, s)
      );
      screwdriver.rotation.set(s * 0.5, lerp(-0.65, -1.5, s), s * 1.4);

      const c = clamp(criticality, 0, 1);
      const flicker = 0.85 + 0.15 * Math.sin(t * 48.0);
      coreMat.emissiveIntensity = 0.05 + c * 4.5 * flicker;
      glowMat.opacity = c * 0.55 * flicker;
      glowSphere.scale.setScalar(0.85 + c * (1.2 + 0.18 * Math.sin(t * 32)));
      seamGlowMat.opacity = c * 0.95;
      cherenkovLight.intensity = c * 18.0 * flicker;
    },
  };
}

// ============================================================
// 8. VINTAGE GEIGER COUNTER
// ============================================================
function buildGeigerCounter(props, makeMat) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    bevelBox(0.62, 0.34, 0.42, 0.03),
    makeMat('#b89f3b', { roughness: 0.65, metalness: 0.2 })
  );
  body.position.y = 0.17;
  group.add(body);

  const dialFace = new THREE.Mesh(bevelBox(0.34, 0.16, 0.03, 0.008), makeMat('#eae6d3', { roughness: 0.9 }));
  dialFace.position.set(-0.08, 0.22, 0.21);
  group.add(dialFace);

  const needlePivot = new THREE.Group();
  needlePivot.position.set(-0.08, 0.16, 0.23);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.02), makeMat('#dc2626'));
  needle.position.y = 0.065;
  needlePivot.add(needle);
  group.add(needlePivot);

  const ledMat = makeMat('#ff2200', { emissive: '#ff1100', emissiveIntensity: 0.1 });
  const led = new THREE.Mesh(bevelBox(0.07, 0.07, 0.05, 0.012), ledMat);
  led.position.set(0.19, 0.23, 0.21);
  group.add(led);

  const handle = new THREE.Mesh(bevelBox(0.36, 0.05, 0.06, 0.012), makeMat('#242724'));
  handle.position.set(0, 0.39, 0);
  group.add(handle);

  addShadows(group, true, true);

  return {
    group,
    setLevel(level = 0, t = 0) {
      const l = clamp(level, 0, 1);
      const jitter = l > 0.2 ? Math.sin(t * 55) * 0.12 * l : 0;
      needlePivot.rotation.z = lerp(0.9, -0.95, clamp(l + jitter, 0, 1));
      ledMat.emissiveIntensity = l > 0.25 && Math.sin(t * (12 + l * 30)) > 0 ? 3.5 : 0.15;
    },
  };
}

// ============================================================
// 9. SHOCKWAVE, 3D FORCE ARROWS & CUBIC PARTICLES
// ============================================================
function buildShockwave(props, makeMat) {
  const group = new THREE.Group();
  const color = props.color || '#38bdf8';
  const mat = makeMat(color, {
    emissive: color,
    emissiveIntensity: 2.6,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 6, 18), mat);
  group.add(ring);

  return {
    group,
    setPulse(progress) {
      const p = clamp(progress, 0, 1);
      if (p <= 0.001 || p >= 0.999) {
        ring.visible = false;
        return;
      }
      ring.visible = true;
      const scale = lerp(0.25, props.maxScale || 4.8, p);
      ring.scale.setScalar(scale);
      mat.opacity = Math.pow(1 - p, 1.5) * 0.9;
    },
  };
}

function buildArrow3D(props, makeMat) {
  const group = new THREE.Group();
  const color = props.color || '#38bdf8';
  const mat = makeMat(color, { emissive: color, emissiveIntensity: 1.5, roughness: 0.35 });
  const shaft = new THREE.Mesh(bevelBox(0.68, 0.11, 0.11, 0.02), mat);
  shaft.position.x = 0.34;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.34, 4), mat);
  head.rotation.z = -Math.PI / 2;
  head.position.x = 0.85;
  group.add(shaft, head);
  return { group };
}

function buildParticles(props, makeMat) {
  const group = new THREE.Group();
  const count = props.count || 24;
  const color = props.color || '#fbbf24';
  const rng = createRng(props.seed || 777);
  const items = [];
  const mat = makeMat(color, {
    emissive: color,
    emissiveIntensity: 2.6,
    transparent: true,
    opacity: 1,
  });
  const geo = bevelBox(0.09, 0.09, 0.09, 0.02);

  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    const theta = rng() * Math.PI * 2;
    const phi = (rng() - 0.5) * Math.PI;
    const speed = 1.4 + rng() * 3.4;
    const vx = Math.cos(theta) * Math.cos(phi) * speed;
    const vy = Math.sin(phi) * speed + (props.upward ?? 0.6);
    const vz = Math.sin(theta) * Math.cos(phi) * speed;
    group.add(mesh);
    items.push({ mesh, vx, vy, vz, spin: (rng() - 0.5) * 12 });
  }

  return {
    group,
    setBurst(progress) {
      const p = clamp(progress, 0, 1);
      if (p <= 0.001 || p >= 0.999) {
        group.visible = false;
        return;
      }
      group.visible = true;
      const g = props.gravity ?? -3.8;
      mat.opacity = 1 - p;
      for (const it of items) {
        it.mesh.position.set(
          it.vx * p,
          it.vy * p + 0.5 * g * p * p,
          it.vz * p
        );
        it.mesh.rotation.set(it.spin * p, it.spin * p * 0.7, 0);
        it.mesh.scale.setScalar(Math.max(0.01, (1 - p) * (props.size || 1)));
      }
    },
  };
}

function buildPrimitive(type, props, makeMat) {
  const group = new THREE.Group();
  const mat = makeMat(props.color || '#94a3b8', {
    roughness: props.roughness ?? 0.62,
    metalness: props.metalness ?? 0.08,
    emissive: props.emissive || '#000000',
    emissiveIntensity: props.emissiveIntensity ?? 0,
    transparent: Boolean(props.transparent),
    opacity: props.opacity ?? 1,
    flatShading: type !== 'box',
  });

  let geo;
  if (type === 'cylinder') {
    geo = new THREE.CylinderGeometry(props.radiusTop ?? 0.4, props.radiusBottom ?? 0.4, props.height ?? 1, props.segments ?? 8);
  } else if (type === 'sphere') {
    geo = new THREE.IcosahedronGeometry(props.radius ?? 0.5, props.detail ?? 1);
  } else if (type === 'cone') {
    geo = new THREE.ConeGeometry(props.radius ?? 0.5, props.height ?? 1, props.segments ?? 7);
  } else {
    geo = bevelBox(props.w ?? 1, props.h ?? 1, props.d ?? 1, props.bevel);
  }

  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  addShadows(group, true, true);
  return { group };
}

function buildCompound(props, makeMat) {
  const group = new THREE.Group();
  const parts = Array.isArray(props.parts) ? props.parts : [];
  const partsMap = new Map();

  parts.forEach((p, idx) => {
    const size = Array.isArray(p.size) ? p.size : [0.5, 0.5, 0.5];
    const shape = p.shape || 'box';
    const baseOpacity = p.opacity ?? 1;
    const baseTransparent = Boolean(p.transparent) || baseOpacity < 0.99;
    const mat = makeMat(p.color || '#94a3b8', {
      roughness: p.roughness ?? 0.56,
      metalness: p.metalness ?? 0.14,
      emissive: p.emissive || '#000000',
      emissiveIntensity: p.emissiveIntensity ?? 0,
      transparent: baseTransparent,
      opacity: baseOpacity,
      flatShading: shape !== 'box',
    });

    let geo;
    if (shape === 'cylinder') {
      geo = new THREE.CylinderGeometry(size[0], size[2] ?? size[0], size[1], p.segments ?? 10);
    } else if (shape === 'sphere') {
      geo = new THREE.IcosahedronGeometry(size[0], p.detail ?? 1);
    } else if (shape === 'cone') {
      geo = new THREE.ConeGeometry(size[0], size[1], p.segments ?? 8);
    } else {
      geo = bevelBox(size[0], size[1], size[2], p.bevel);
    }

    const mesh = new THREE.Mesh(geo, mat);
    const bPos = Array.isArray(p.pos) ? [p.pos[0] || 0, p.pos[1] || 0, p.pos[2] || 0] : [0, 0, 0];
    const bRot = Array.isArray(p.rot) ? [p.rot[0] || 0, p.rot[1] || 0, p.rot[2] || 0] : [0, 0, 0];
    const bScale = Array.isArray(p.scale)
      ? [p.scale[0] ?? 1, p.scale[1] ?? 1, p.scale[2] ?? 1]
      : [p.scale ?? 1, p.scale ?? 1, p.scale ?? 1];

    mesh.position.set(bPos[0], bPos[1], bPos[2]);
    mesh.rotation.set(bRot[0], bRot[1], bRot[2]);
    mesh.scale.set(bScale[0], bScale[1], bScale[2]);
    const bVis = p.visible !== false;
    mesh.visible = bVis;
    group.add(mesh);

    const name = p.name || `part_${idx}`;
    partsMap.set(name, {
      name,
      mesh,
      mat,
      basePos: bPos,
      baseRot: bRot,
      baseScale: bScale,
      baseColor: mat.color.clone(),
      baseEmissive: mat.emissive.clone(),
      baseEmissiveIntensity: mat.emissiveIntensity,
      baseOpacity,
      baseTransparent,
      baseVisible: bVis,
      baseCastShadow: true,
      renderedTransparent: baseTransparent,
    });
  });

  addShadows(group, true, true);

  function resetParts() {
    for (const part of partsMap.values()) {
      part.mesh.position.set(part.basePos[0], part.basePos[1], part.basePos[2]);
      part.mesh.rotation.set(part.baseRot[0], part.baseRot[1], part.baseRot[2]);
      part.mesh.scale.set(part.baseScale[0], part.baseScale[1], part.baseScale[2]);
      part.mesh.visible = part.baseVisible;
      part.mesh.renderOrder = 0;
      part.mesh.castShadow = part.baseCastShadow;
      part.mat.color.copy(part.baseColor);
      part.mat.emissive.copy(part.baseEmissive);
      part.mat.emissiveIntensity = part.baseEmissiveIntensity;
      part.mat.opacity = part.baseOpacity;
      part.mat.transparent = part.baseTransparent;
      part.mat.depthWrite = part.baseOpacity > 0.72;
    }
  }

  function syncParts() {
    for (const part of partsMap.values()) {
      if (part.mat.transparent !== part.renderedTransparent) {
        part.renderedTransparent = part.mat.transparent;
        part.mat.needsUpdate = true;
      }
    }
  }

  return { group, partsMap, resetParts, syncParts };
}

// ============================================================
// 10. FLOW STREAM (Continuous 3D Invisible-Force Visualizer!)
//     Modes: "arc" | "boil" | "jet" | "implode_arrows" | "linear"
// ============================================================
function buildFlowStream(props, makeMat) {
  const group = new THREE.Group();
  const mode = props.mode || 'linear';
  const count = props.count || (mode === 'implode_arrows' ? 12 : mode === 'jet' ? 36 : 26);
  const rng = createRng(props.seed || 2026);
  const items = [];
  const mainColor = new THREE.Color(
    props.color ||
      (mode === 'arc'
        ? '#67e8f9'
        : mode === 'jet'
          ? '#ff7b00'
          : mode === 'boil'
            ? '#fbbf24'
            : mode === 'implode_arrows'
              ? '#ef4444'
              : '#38bdf8')
  );

  if (mode === 'implode_arrows') {
    const rad = props.radius ?? 2.3;
    for (let i = 0; i < count; i++) {
      const aGroup = new THREE.Group();
      const mat = makeMat(mainColor, {
        emissive: mainColor,
        emissiveIntensity: 2.0,
        transparent: true,
        opacity: 0.9,
      });
      const shaft = new THREE.Mesh(bevelBox(0.09, 0.55, 0.09, 0.018), mat);
      shaft.position.y = 0.28;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 4), mat);
      head.rotation.x = Math.PI;
      head.position.y = -0.1;
      aGroup.add(shaft, head);

      // Arrange evenly in 3D ring + upper/lower hemisphere directions pointing INWARD
      const ringAngle = (i / count) * Math.PI * 2;
      const elev = (i % 3 === 0 ? 0.55 : i % 3 === 1 ? -0.35 : 0.12);
      const dir = new THREE.Vector3(
        Math.cos(ringAngle) * Math.cos(elev),
        Math.sin(elev),
        Math.sin(ringAngle) * Math.cos(elev)
      ).normalize();
      aGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      group.add(aGroup);
      items.push({ mesh: aGroup, mat, dir, radius: rad, phase: (i / count) % 1 });
    }
  } else if (mode === 'jet') {
    const height = props.height ?? 3.4;
    const spread = props.spread ?? 0.58;
    const coreCol = new THREE.Color('#fff7cc');
    const midCol = new THREE.Color(props.color || '#ff6b00');
    const tipCol = new THREE.Color('#334155');
    const geo = bevelBox(0.16, 0.2, 0.16, 0.035);
    for (let i = 0; i < count; i++) {
      const mat = makeMat(midCol, { emissive: midCol, emissiveIntensity: 2.8, transparent: true, opacity: 0.9 });
      const m = new THREE.Mesh(geo, mat);
      group.add(m);
      items.push({
        mesh: m,
        mat,
        phase: rng(),
        ang: rng() * Math.PI * 2,
        radFactor: 0.25 + rng() * 0.85,
        spin: (rng() - 0.5) * 10,
        height,
        spread,
        coreCol,
        midCol,
        tipCol,
      });
    }
  } else if (mode === 'arc') {
    const span = props.span ?? 1.25;
    const geo = bevelBox(0.05, 0.34, 0.05, 0.01);
    for (let i = 0; i < count; i++) {
      const mat = makeMat(mainColor, { emissive: '#a5f3fc', emissiveIntensity: 3.8, transparent: true, opacity: 0.95 });
      const m = new THREE.Mesh(geo, mat);
      group.add(m);
      items.push({
        mesh: m,
        mat,
        seed: i * 17.31 + rng() * 10,
        span,
        baseX: (rng() - 0.5) * span,
        baseY: (rng() - 0.5) * 0.25,
        baseZ: (rng() - 0.5) * span,
      });
    }
  } else if (mode === 'boil') {
    const span = props.span ?? 1.2;
    const height = props.height ?? 0.95;
    const geo = new THREE.IcosahedronGeometry(0.09, 1);
    for (let i = 0; i < count; i++) {
      const mat = makeMat(mainColor, { emissive: mainColor, emissiveIntensity: 2.0, transparent: true, opacity: 0.85, flatShading: true });
      const m = new THREE.Mesh(geo, mat);
      group.add(m);
      items.push({
        mesh: m,
        mat,
        phase: rng(),
        x: (rng() - 0.5) * span,
        z: (rng() - 0.5) * span,
        wobble: rng() * Math.PI * 2,
        height,
        size: 0.55 + rng() * 0.9,
      });
    }
  } else {
    // Linear directional particle stream (electrons / blood / air / ions)
    const from = props.from || [-1.2, 0, 0];
    const to = props.to || [1.2, 0, 0];
    const spread = props.spread ?? 0.28;
    const geo = bevelBox(0.11, 0.11, 0.11, 0.025);
    for (let i = 0; i < count; i++) {
      const mat = makeMat(mainColor, { emissive: mainColor, emissiveIntensity: 2.5, transparent: true, opacity: 0.92 });
      const m = new THREE.Mesh(geo, mat);
      group.add(m);
      items.push({
        mesh: m,
        mat,
        phase: i / count,
        ox: (rng() - 0.5) * spread,
        oy: (rng() - 0.5) * spread,
        oz: (rng() - 0.5) * spread,
        from,
        to,
      });
    }
  }

  group.visible = false;

  return {
    group,
    setFlow({ intensity = 0, t = 0, speed = 1.6, color = null }) {
      const inten = clamp(intensity, 0, 1.5);
      if (inten <= 0.01) {
        group.visible = false;
        return;
      }
      group.visible = true;
      const overrideCol = color ? new THREE.Color(color) : null;

      if (mode === 'implode_arrows') {
        for (const it of items) {
          const p = (t * speed * 0.85 + it.phase) % 1;
          const dist = lerp(it.radius, it.radius * 0.34, p);
          it.mesh.position.copy(it.dir).multiplyScalar(dist);
          it.mesh.scale.setScalar(lerp(0.65, 1.15, Math.sin(p * Math.PI)) * clamp(inten, 0.3, 1.2));
          it.mat.opacity = Math.sin(p * Math.PI) * clamp(inten, 0, 1);
          if (overrideCol) {
            it.mat.color.copy(overrideCol);
            it.mat.emissive.copy(overrideCol);
          }
        }
      } else if (mode === 'jet') {
        for (const it of items) {
          const p = (t * speed * 1.15 + it.phase) % 1;
          const r = p * it.spread * it.radFactor * inten;
          const y = p * it.height * inten;
          it.mesh.position.set(
            Math.cos(it.ang + t * 2.5) * r,
            y,
            Math.sin(it.ang + t * 2.5) * r
          );
          it.mesh.rotation.set(t * it.spin, t * it.spin * 0.7, p * 4);
          const s = lerp(0.55, 2.1, p) * clamp(inten, 0.3, 1.3);
          it.mesh.scale.setScalar(s);
          // White-hot core -> blazing orange -> dark rising smoke
          if (p < 0.32) {
            it.mat.color.copy(it.coreCol).lerp(it.midCol, p / 0.32);
            it.mat.emissive.copy(it.coreCol).lerp(it.midCol, p / 0.32);
            it.mat.emissiveIntensity = 3.5 * inten;
          } else {
            const k = (p - 0.32) / 0.68;
            it.mat.color.copy(it.midCol).lerp(it.tipCol, k);
            it.mat.emissive.copy(it.midCol).lerp(new THREE.Color('#111111'), k);
            it.mat.emissiveIntensity = lerp(2.8, 0.1, k) * inten;
          }
          it.mat.opacity = clamp((1 - p * 0.85) * inten, 0, 0.95);
        }
      } else if (mode === 'arc') {
        // Stepped crisp electric crackle at 14Hz
        const tick = Math.floor(t * speed * 14);
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const h1 = Math.sin(tick * 12.9898 + it.seed) * 43758.5453;
          const r1 = h1 - Math.floor(h1);
          const h2 = Math.sin(tick * 78.233 + it.seed * 2.1) * 43758.5453;
          const r2 = h2 - Math.floor(h2);
          const active = r1 < clamp(inten * 0.88, 0.15, 0.98);
          it.mesh.visible = active;
          if (active) {
            it.mesh.position.set(
              (r1 - 0.5) * it.span,
              (r2 - 0.5) * 0.32,
              (Math.sin(r1 * 21.7 + i) * 0.5) * it.span
            );
            it.mesh.rotation.set(r1 * Math.PI, r2 * Math.PI, (r1 + r2) * Math.PI);
            it.mesh.scale.set(1, 0.7 + r2 * 1.6, 1);
            it.mat.emissiveIntensity = 3.5 * inten;
            if (overrideCol) {
              it.mat.color.copy(overrideCol);
              it.mat.emissive.copy(overrideCol);
            }
          }
        }
      } else if (mode === 'boil') {
        for (const it of items) {
          const p = (t * speed * 0.9 + it.phase) % 1;
          it.mesh.position.set(
            it.x + Math.sin(t * 5 + it.wobble) * 0.08,
            p * it.height,
            it.z + Math.cos(t * 4.5 + it.wobble) * 0.08
          );
          const s = it.size * Math.sin(p * Math.PI) * (0.6 + inten * 0.85);
          it.mesh.scale.setScalar(Math.max(0.01, s));
          it.mat.opacity = Math.sin(p * Math.PI) * 0.85 * clamp(inten, 0, 1);
          if (overrideCol) {
            it.mat.color.copy(overrideCol);
            it.mat.emissive.copy(overrideCol);
          }
        }
      } else {
        for (const it of items) {
          const p = (t * speed * 0.9 + it.phase) % 1;
          it.mesh.position.set(
            lerp(it.from[0], it.to[0], p) + it.ox,
            lerp(it.from[1], it.to[1], p) + it.oy + Math.sin(p * Math.PI * 2 + it.phase * 6) * 0.06,
            lerp(it.from[2], it.to[2], p) + it.oz
          );
          it.mesh.rotation.set(t * 4, t * 3, 0);
          it.mesh.scale.setScalar(Math.sin(p * Math.PI) * 1.15 * clamp(inten, 0.3, 1.3));
          it.mat.opacity = Math.sin(p * Math.PI) * clamp(inten, 0, 1);
          if (overrideCol) {
            it.mat.color.copy(overrideCol);
            it.mat.emissive.copy(overrideCol);
          }
        }
      }
    },
  };
}

function buildGlbModel(props, ps1Uniforms) {
  const group = new THREE.Group();
  if (props.url) {
    const loader = new GLTFLoader();
    loader.load(
      props.url,
      (gltf) => {
        gltf.scene.traverse((child) => {
          if (child.isMesh && child.material) {
            patchMaterialForPS1(child.material, ps1Uniforms);
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        group.add(gltf.scene);
      },
      undefined,
      (err) => console.warn('GLB load failed:', props.url, err)
    );
  }
  return { group };
}

export function createEntity(spec, makeMat, ps1Uniforms) {
  const props = spec.props || {};
  let built;

  switch (spec.type) {
    case 'ballistics_range':
      built = buildBallisticsRange(props, makeMat);
      break;
    case 'electronics_lab':
      built = buildElectronicsLab(props, makeMat);
      break;
    case 'deep_ocean':
      built = buildDeepOcean(props, makeMat);
      break;
    case 'woodland_diorama':
      built = buildWoodlandDiorama(props, makeMat);
      break;
    case 'urban_street':
      built = buildUrbanStreet(props, makeMat);
      break;
    case 'cubic_tree':
      built = buildCubicTree(props, makeMat);
      break;
    case 'diorama_stage':
      built = buildDioramaStage(props, makeMat);
      break;
    case 'lab_room':
      built = buildUpgradedLabRoom(props, makeMat);
      break;
    case 'blocky_human':
      built = buildBlockyHuman(props, makeMat);
      break;
    case 'pistol':
      built = buildPistol(props, makeMat);
      break;
    case 'bullet':
      built = buildBullet(props, makeMat);
      break;
    case 'kevlar_weave':
      built = buildKevlarWeave(props, makeMat);
      break;
    case 'demon_core':
      built = buildDemonCore(props, makeMat);
      break;
    case 'geiger_counter':
      built = buildGeigerCounter(props, makeMat);
      break;
    case 'shockwave':
      built = buildShockwave(props, makeMat);
      break;
    case 'arrow_3d':
      built = buildArrow3D(props, makeMat);
      break;
    case 'particles':
      built = buildParticles(props, makeMat);
      break;
    case 'flow_stream':
      built = buildFlowStream(props, makeMat);
      break;
    case 'compound':
      built = buildCompound(props, makeMat);
      break;
    case 'glb_model':
      built = buildGlbModel(props, ps1Uniforms);
      break;
    default:
      built = buildPrimitive(spec.type || 'box', props, makeMat);
      break;
  }

  const pos = spec.pos || [0, 0, 0];
  const rot = spec.rot || [0, 0, 0];
  const scale = spec.scale ?? 1;

  built.group.position.set(pos[0], pos[1], pos[2]);
  built.group.rotation.set(rot[0], rot[1], rot[2]);
  if (Array.isArray(scale)) built.group.scale.set(scale[0], scale[1], scale[2]);
  else built.group.scale.setScalar(scale);

  const initialVisible = spec.visible !== false;
  built.group.visible = initialVisible;

  return {
    id: spec.id,
    type: spec.type,
    ...built,
    basePos: [...pos],
    baseRot: [...rot],
    baseScale: Array.isArray(scale) ? [...scale] : [scale, scale, scale],
    initialVisible,
  };
}
