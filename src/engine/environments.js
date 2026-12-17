import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, createRng, lerp } from './easing.js';

function bevelBox(w, h, d, radius = null) {
  const minDim = Math.min(w, h, d);
  const r = clamp(radius ?? minDim * 0.11, 0.008, minDim * 0.28);
  return new RoundedBoxGeometry(w, h, d, 2, r);
}

function jitterColor(hex, rng, amount = 0.055) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  hsl.l = clamp(hsl.l + (rng() - 0.5) * amount * 2, 0.08, 0.94);
  hsl.s = clamp(hsl.s + (rng() - 0.5) * amount, 0.02, 1.0);
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return c;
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

function makePineTree(makeMat, rng, height = 2.4) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    bevelBox(0.2, height * 0.65, 0.2, 0.025),
    makeMat(jitterColor('#6e4e37', rng, 0.05), { roughness: 0.8 })
  );
  trunk.position.y = height * 0.32;
  g.add(trunk);

  const pal = ['#4d7c42', '#62944a', '#3d6938', '#7ca34e'];
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const s = lerp(0.62, 0.25, t) * (0.85 + rng() * 0.3);
    const ang = i * 2.399;
    const rad = lerp(0.46, 0.08, t) * (0.7 + rng() * 0.45);
    const leaf = new THREE.Mesh(
      bevelBox(s, s * (0.8 + rng() * 0.35), s, s * 0.14),
      makeMat(jitterColor(pal[i % pal.length], rng, 0.06), { roughness: 0.72 })
    );
    leaf.position.set(Math.cos(ang) * rad, height * 0.42 + t * height * 0.58, Math.sin(ang) * rad);
    leaf.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI, (rng() - 0.5) * 0.5);
    g.add(leaf);
  }
  return g;
}

// ============================================================
// 1. BALLISTICS TESTING RANGE (Sunlit Outdoor / Tactical Proving Ground)
// ============================================================
export function buildBallisticsRange(props, makeMat) {
  const group = new THREE.Group();
  const rng = createRng(props.seed || 909);

  // Expansive sunlit sandy ground plane extending far into horizon haze
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 54),
    makeMat('#c7ae88', { roughness: 0.92, metalness: 0.0 })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.05;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Subtle low-poly earth mound berm behind the shooting range
  const bermMat = makeMat('#b0936d', { roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const bw = 2.6 + rng() * 2.0;
    const bh = 1.6 + rng() * 1.4;
    const m = new THREE.Mesh(bevelBox(bw, bh, 2.8, 0.25), makeMat(jitterColor('#ae916b', rng, 0.05), { roughness: 0.92 }));
    m.position.set(lerp(-10, 10, i / 8), bh * 0.4, -5.2 - rng() * 1.5);
    m.rotation.y = (rng() - 0.5) * 0.35;
    group.add(m);
  }

  // Handcrafted beveled concrete firing pad tiles (clean sunlit concrete, not dark void!)
  const padW = 8.4;
  const padD = 5.4;
  const cols = 8;
  const rows = 5;
  const tileW = padW / cols;
  const tileD = padD / rows;
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const tile = new THREE.Mesh(
        bevelBox(tileW - 0.04, 0.14, tileD - 0.04, 0.025),
        makeMat(jitterColor('#8f99a6', rng, 0.045), { roughness: 0.78 })
      );
      tile.position.set(
        -padW / 2 + (ix + 0.5) * tileW,
        -0.06,
        -padD / 2 + (iz + 0.5) * tileD
      );
      group.add(tile);
    }
  }

  // Yellow range safety lane stripes painted on concrete
  const stripeMat = makeMat('#f5b82e', { roughness: 0.65 });
  const frontStripe = new THREE.Mesh(bevelBox(padW - 0.5, 0.02, 0.14, 0.005), stripeMat);
  frontStripe.position.set(0, 0.02, padD / 2 - 0.35);
  const backStripe = frontStripe.clone();
  backStripe.position.z = -padD / 2 + 0.35;
  group.add(frontStripe, backStripe);

  // Concrete & hazard-striped Ballistic Backstop Wall behind range
  const hazardTex = makeCanvasTexture(128, 32, (ctx, w, h) => {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1e293b';
    for (let x = -32; x < w + 32; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 14, h);
      ctx.lineTo(x + 28, 0);
      ctx.lineTo(x + 14, 0);
      ctx.closePath();
      ctx.fill();
    }
  }, 3, 1);

  const backWall = new THREE.Mesh(
    bevelBox(9.2, 2.5, 0.55, 0.06),
    makeMat('#75808f', { roughness: 0.85 })
  );
  backWall.position.set(0, 1.25, -3.05);
  group.add(backWall);

  const hazardBeam = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, 0.32, 0.08),
    makeMat('#ffffff', { map: hazardTex, roughness: 0.65 })
  );
  hazardBeam.position.set(0, 2.2, -2.75);
  group.add(hazardBeam);

  // Overhead steel range canopy frame with glowing warm amber work lamps
  const steelMat = makeMat('#3b4657', { roughness: 0.5, metalness: 0.45 });
  for (const px of [-4.0, 4.0]) {
    const pillar = new THREE.Mesh(bevelBox(0.24, 3.6, 0.24, 0.03), steelMat);
    pillar.position.set(px, 1.8, -2.7);
    group.add(pillar);
  }
  const crossBeam = new THREE.Mesh(bevelBox(8.4, 0.2, 0.26, 0.03), steelMat);
  crossBeam.position.set(0, 3.55, -2.7);
  group.add(crossBeam);

  const lampGlowMat = makeMat('#fff3c4', { emissive: '#ffcf66', emissiveIntensity: 2.6 });
  for (const lx of [-2.0, 0, 2.0]) {
    const housing = new THREE.Mesh(bevelBox(0.55, 0.14, 0.3, 0.02), steelMat);
    housing.position.set(lx, 3.4, -2.55);
    const bulb = new THREE.Mesh(bevelBox(0.45, 0.07, 0.2, 0.015), lampGlowMat);
    bulb.position.set(lx, 3.31, -2.55);
    group.add(housing, bulb);
  }

  // Stacked Tactical Sandbag Barrier on back-left
  const sandbagMat = makeMat('#b89b6e', { roughness: 0.88 });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const bag = new THREE.Mesh(
        bevelBox(0.52, 0.22, 0.32, 0.08),
        makeMat(jitterColor('#bda074', rng, 0.05), { roughness: 0.88 })
      );
      bag.position.set(-3.1 + col * 0.5 + (row % 2) * 0.22, 0.12 + row * 0.2, -2.1);
      bag.rotation.y = (rng() - 0.5) * 0.12;
      group.add(bag);
    }
  }

  // Wooden Military Ammo Crate & Gear Case on right
  const crateMat = makeMat('#6e5c3e', { roughness: 0.78 });
  const crate = new THREE.Mesh(bevelBox(1.1, 0.62, 0.68, 0.04), crateMat);
  crate.position.set(3.15, 0.31, -2.0);
  crate.rotation.y = -0.22;
  const crateLid = new THREE.Mesh(bevelBox(1.16, 0.1, 0.74, 0.025), makeMat('#5a4a31', { roughness: 0.75 }));
  crateLid.position.set(3.15, 0.63, -2.0);
  crateLid.rotation.y = -0.22;
  group.add(crate, crateLid);

  // High-Speed Phantom Ballistics Camera on a Tripod observing the impact!
  const tripod = new THREE.Group();
  tripod.position.set(-0.35, 0, -1.95);
  const camBody = new THREE.Mesh(bevelBox(0.42, 0.3, 0.52, 0.04), makeMat('#242c38', { metalness: 0.45, roughness: 0.4 }));
  camBody.position.set(0, 1.38, 0);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.34, 8), makeMat('#11161f', { metalness: 0.65, roughness: 0.3 }));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 1.38, 0.34);
  const recDot = new THREE.Mesh(bevelBox(0.06, 0.06, 0.04, 0.01), makeMat('#ef4444', { emissive: '#ff2222', emissiveIntensity: 3.0 }));
  recDot.position.set(0.14, 1.48, 0.27);
  tripod.add(camBody, lens, recDot);
  for (let l = 0; l < 3; l++) {
    const a = (l / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(bevelBox(0.05, 1.35, 0.05, 0.01), steelMat);
    leg.position.set(Math.cos(a) * 0.24, 0.65, Math.sin(a) * 0.24);
    leg.rotation.set(Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28);
    tripod.add(leg);
  }
  group.add(tripod);

  // Flanking pine trees & boulders around the sunlit range perimeter (rich Tilt-Shift depth!)
  const treeCoords = [
    [-5.4, -3.6, 2.8], [-3.8, -4.6, 2.3], [4.9, -3.7, 2.7], [6.2, -2.1, 2.2],
    [-6.1, -0.8, 2.5], [5.8, 1.4, 2.4], [-5.2, 2.4, 2.1],
  ];
  for (const [tx, tz, th] of treeCoords) {
    const tree = makePineTree(makeMat, rng, th);
    tree.position.set(tx, -0.04, tz);
    group.add(tree);
  }

  for (let i = 0; i < 22; i++) {
    const s = 0.14 + rng() * 0.26;
    const ang = rng() * Math.PI * 2;
    const dist = 4.6 + rng() * 4.5;
    const rock = new THREE.Mesh(
      bevelBox(s * 1.3, s * 0.8, s, s * 0.2),
      makeMat(jitterColor('#8f8474', rng, 0.07), { roughness: 0.85 })
    );
    rock.position.set(Math.cos(ang) * dist, s * 0.35 - 0.04, Math.sin(ang) * dist * 0.8);
    rock.rotation.set((rng() - 0.5) * 0.4, rng() * Math.PI, (rng() - 0.5) * 0.4);
    group.add(rock);
  }

  addShadows(group, true, true);
  terrain.castShadow = false;
  return { group };
}

// ============================================================
// 2. UPGRADED 1946 LOS ALAMOS PHYSICS BUNKER (Rich, Legible, Atmospheric!)
// ============================================================
export function buildLabRoom(props, makeMat) {
  const group = new THREE.Group();
  const rng = createRng(1946);

  // Brighter weathered 1946 bunker concrete texture (legible in PS1 lighting!)
  const concreteTex = makeCanvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#8b9088';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const n = Math.floor((rng() - 0.5) * 26);
        const r = clamp(139 + n, 90, 178);
        const g = clamp(144 + n, 92, 182);
        const b = clamp(136 + n, 88, 175);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.fillStyle = 'rgba(42,46,42,0.42)';
    for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 1);
    for (let x = 0; x < w; x += 32) ctx.fillRect(x, 0, 1, h);
  }, 4, 2);

  // Vintage checkerboard linoleum lab floor
  const floorTex = makeCanvasTexture(64, 64, (ctx, w, h) => {
    const step = 16;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const alt = ((x / step) + (y / step)) % 2 === 0;
        ctx.fillStyle = alt ? '#6f746c' : '#585d56';
        ctx.fillRect(x, y, step, step);
      }
    }
  }, 5, 5);

  // Chalkboard with real physics diagrams
  const chalkTex = makeCanvasTexture(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#243a2c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(235,245,235,0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(34, 34, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(34, 34, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240,248,240,0.85)';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('Pu-239  6.2kg', 56, 22);
    ctx.fillText('k = 1.00 CRIT', 56, 38);
    ctx.fillText('Be REFLECTOR', 56, 54);
  });

  const signTex = makeCanvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f2cc29';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#141414';
    ctx.fillRect(4, 4, w - 8, 13);
    ctx.fillStyle = '#f8da45';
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
    ctx.fillStyle = '#f2cc29';
    ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#141414';
    ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
  });

  const scopeTex = makeCanvasTexture(64, 48, (ctx, w, h) => {
    ctx.fillStyle = '#0a2919';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#195e39';
    ctx.lineWidth = 1;
    for (let x = 8; x < w; x += 8) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 8; y < h; y += 8) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = '#55ff99';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const y = h / 2 + Math.sin(x * 0.35) * 11 * Math.sin(x * 0.08);
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });

  // Floor & walls
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(13.0, 0.4, 11.0),
    makeMat('#ffffff', { map: floorTex, roughness: 0.85, flatShading: true })
  );
  floor.position.y = -0.2;
  group.add(floor);

  const wallMat = makeMat('#c8cec4', { map: concreteTex, roughness: 0.9, flatShading: true });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(13.0, 5.8, 0.35), wallMat);
  backWall.position.set(0, 2.7, -3.6);
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.8, 11.0), wallMat);
  leftWall.position.set(-4.6, 2.7, 1.5);
  group.add(leftWall);

  // Structural steel wall columns & overhead ventilation duct
  const steelMat = makeMat('#4c5450', { roughness: 0.6, metalness: 0.45 });
  for (const px of [-4.4, -0.5, 3.6]) {
    const col = new THREE.Mesh(bevelBox(0.32, 5.6, 0.32, 0.03), steelMat);
    col.position.set(px, 2.7, -3.35);
    group.add(col);
  }
  const duct = new THREE.Mesh(bevelBox(12.2, 0.48, 0.65, 0.04), makeMat('#68726d', { metalness: 0.4, roughness: 0.55 }));
  duct.position.set(0, 4.85, -3.1);
  group.add(duct);

  // Glowing wall fluorescent work tube + real fill light (makes the entire bunker richly readable!)
  const tubeMat = makeMat('#fff7db', { emissive: '#ffe6a3', emissiveIntensity: 3.0 });
  const wallTube = new THREE.Mesh(bevelBox(2.2, 0.1, 0.1, 0.02), tubeMat);
  wallTube.position.set(1.6, 3.9, -3.36);
  group.add(wallTube);
  const wallFillLight = new THREE.PointLight('#ffe7b0', 7.5, 13, 1.4);
  wallFillLight.position.set(1.6, 3.6, -2.6);
  group.add(wallFillLight);

  // Radiation Warning Sign & Chalkboard
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.05, 0.05),
    makeMat('#ffffff', { map: signTex, roughness: 0.65, flatShading: true })
  );
  sign.position.set(1.9, 2.55, -3.39);
  group.add(sign);

  const boardFrame = new THREE.Mesh(bevelBox(2.5, 1.4, 0.08, 0.02), makeMat('#694a2e'));
  boardFrame.position.set(-1.7, 2.55, -3.39);
  const boardSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(2.32, 1.22),
    makeMat('#ffffff', { map: chalkTex, roughness: 0.9, flatShading: true })
  );
  boardSurface.position.set(-1.7, 2.55, -3.33);
  group.add(boardFrame, boardSurface);

  // Heavy Workbench Table + Historically Accurate Paraffin Neutron Bricks!
  const tableTop = new THREE.Mesh(bevelBox(3.4, 0.16, 1.9, 0.025), makeMat('#696e68', { roughness: 0.65, metalness: 0.28 }));
  tableTop.position.set(0, 1.05, 0);
  group.add(tableTop);
  const legMat = makeMat('#3c4240', { metalness: 0.45 });
  for (const [lx, lz] of [[-1.5, -0.78], [1.5, -0.78], [-1.5, 0.78], [1.5, 0.78]]) {
    const leg = new THREE.Mesh(bevelBox(0.14, 1.05, 0.14, 0.02), legMat);
    leg.position.set(lx, 0.525, lz);
    group.add(leg);
  }
  const brickMat = makeMat('#dfd9c5', { roughness: 0.72 });
  for (let i = 0; i < 4; i++) {
    const brick = new THREE.Mesh(bevelBox(0.42, 0.14, 0.22, 0.02), brickMat);
    brick.position.set(1.18 + (i % 2) * 0.05, 1.2 + Math.floor(i / 2) * 0.145, -0.45 + (i % 2) * 0.24);
    group.add(brick);
  }

  // Vintage Oscilloscope Console + Metal Filing Cabinet
  const rack = new THREE.Mesh(bevelBox(1.5, 2.0, 0.9, 0.03), makeMat('#4e5750', { roughness: 0.78 }));
  rack.position.set(-3.2, 1.0, -2.7);
  group.add(rack);
  const scopeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.62),
    makeMat('#ffffff', { map: scopeTex, emissive: '#33dd77', emissiveIntensity: 1.4, flatShading: true })
  );
  scopeScreen.position.set(-3.2, 1.48, -2.24);
  group.add(scopeScreen);
  const scopeLight = new THREE.PointLight('#44ff88', 2.4, 5, 1.6);
  scopeLight.position.set(-3.0, 1.5, -1.7);
  group.add(scopeLight);

  const cabinet = new THREE.Mesh(bevelBox(0.95, 2.0, 0.85, 0.03), makeMat('#5a635e', { metalness: 0.35, roughness: 0.65 }));
  cabinet.position.set(3.2, 1.0, -2.75);
  group.add(cabinet);
  for (let d = 0; d < 3; d++) {
    const handle = new THREE.Mesh(bevelBox(0.28, 0.05, 0.05, 0.01), makeMat('#b8c0bc', { metalness: 0.7 }));
    handle.position.set(3.2, 0.45 + d * 0.6, -2.31);
    group.add(handle);
  }

  // Swinging overhead industrial lamp
  const lampPivot = new THREE.Group();
  lampPivot.position.set(0, 4.7, 0);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), makeMat('#1f221f', { flatShading: true }));
  cord.position.y = -0.575;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.34, 8, 1, false), makeMat('#3a4c3e', { metalness: 0.4, flatShading: true }));
  shade.position.y = -1.18;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 6, 5),
    makeMat('#fff6d1', { emissive: '#ffe085', emissiveIntensity: 3.2, flatShading: true })
  );
  bulb.position.y = -1.32;
  lampPivot.add(cord, shade, bulb);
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
// 3. ELECTRONICS ENGINEERING WORKBENCH (For Battery / Smartphone / Tech)
// ============================================================
export function buildElectronicsLab(props, makeMat) {
  const group = new THREE.Group();
  const rng = createRng(props.seed || 505);

  // Expansive warm honey-oak wood workbench tabletop (multi-plank variation!)
  const deskW = 16;
  const deskD = 12;
  const planks = 10;
  const plankD = deskD / planks;
  for (let i = 0; i < planks; i++) {
    const plank = new THREE.Mesh(
      bevelBox(deskW, 0.3, plankD - 0.03, 0.03),
      makeMat(jitterColor('#c49a6c', rng, 0.045), { roughness: 0.72 })
    );
    plank.position.set(0, -0.16, -deskD / 2 + (i + 0.5) * plankD);
    group.add(plank);
  }

  // Bright pale-slate workshop back wall + sunlit frosted window casting airy light
  const backWall = new THREE.Mesh(
    bevelBox(18, 8, 0.4, 0.05),
    makeMat('#b8c7d6', { roughness: 0.88 })
  );
  backWall.position.set(0, 3.8, -3.5);
  group.add(backWall);

  const windowGlow = new THREE.Mesh(
    bevelBox(3.4, 2.4, 0.1, 0.02),
    makeMat('#ffffff', { emissive: '#e0f2fe', emissiveIntensity: 1.9 })
  );
  windowGlow.position.set(2.4, 3.0, -3.28);
  group.add(windowGlow);

  // Iconic Teal-Green ESD Anti-Static Cutting Mat with crisp grid lines!
  const matTex = makeCanvasTexture(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#1f7a5c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(215, 255, 238, 0.35)';
    ctx.lineWidth = 1;
    for (let x = 8; x < w; x += 8) { ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x, h - 4); ctx.stroke(); }
    for (let y = 8; y < h; y += 8) { ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(w - 4, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(240, 255, 248, 0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });

  const esdMat = new THREE.Mesh(
    bevelBox(5.6, 0.04, 3.8, 0.01),
    makeMat('#ffffff', { map: matTex, roughness: 0.78 })
  );
  esdMat.position.set(0, 0.02, 0);
  group.add(esdMat);

  // Benchtop DC Power Supply (back-left) with glowing red LED "4.20V" display!
  const psuTex = makeCanvasTexture(64, 32, (ctx, w, h) => {
    ctx.fillStyle = '#11161c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff3b30';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('4.20V', 8, 21);
  });
  const psu = new THREE.Mesh(bevelBox(1.6, 1.05, 1.15, 0.05), makeMat('#cbd5e1', { roughness: 0.55, metalness: 0.25 }));
  psu.position.set(-2.5, 0.54, -2.0);
  psu.rotation.y = 0.22;
  const psuDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.4),
    makeMat('#ffffff', { map: psuTex, emissive: '#ff3322', emissiveIntensity: 1.5 })
  );
  psuDisplay.position.set(-2.36, 0.7, -1.42);
  psuDisplay.rotation.y = 0.22;
  group.add(psu, psuDisplay);

  // Yellow Digital Multimeter on right side of desk
  const meter = new THREE.Group();
  meter.position.set(2.45, 0.12, -0.45);
  meter.rotation.y = -0.35;
  const meterBody = new THREE.Mesh(bevelBox(0.75, 0.2, 1.25, 0.04), makeMat('#eab308', { roughness: 0.5 }));
  const meterScreen = new THREE.Mesh(bevelBox(0.55, 0.03, 0.38, 0.01), makeMat('#94a398', { roughness: 0.4 }));
  meterScreen.position.set(0, 0.11, -0.32);
  const meterDial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.08, 8), makeMat('#1e293b', { roughness: 0.5 }));
  meterDial.position.set(0, 0.12, 0.14);
  meter.add(meterBody, meterScreen, meterDial);
  group.add(meter);

  // Open Smartphone Chassis sitting beside the battery on the ESD mat
  const phoneBody = new THREE.Mesh(bevelBox(0.85, 0.08, 1.65, 0.03), makeMat('#334155', { metalness: 0.6, roughness: 0.35 }));
  phoneBody.position.set(-1.95, 0.08, 0.55);
  phoneBody.rotation.y = 0.18;
  const pcb = new THREE.Mesh(bevelBox(0.68, 0.03, 0.75, 0.01), makeMat('#166534', { roughness: 0.5 }));
  pcb.position.set(-1.95, 0.13, 0.25);
  pcb.rotation.y = 0.18;
  group.add(phoneBody, pcb);

  // Articulated Architect Desk Lamp on back-right casting warm pool light onto center!
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.1, 10), makeMat('#334155', { metalness: 0.5 }));
  lampBase.position.set(2.6, 0.05, -2.2);
  const arm1 = new THREE.Mesh(bevelBox(0.08, 1.6, 0.08, 0.015), makeMat('#475569', { metalness: 0.5 }));
  arm1.position.set(2.4, 0.82, -2.0);
  arm1.rotation.z = 0.25;
  const arm2 = new THREE.Mesh(bevelBox(0.08, 1.5, 0.08, 0.015), makeMat('#475569', { metalness: 0.5 }));
  arm2.position.set(1.7, 2.0, -1.35);
  arm2.rotation.set(0.55, 0, 0.75);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.34, 8), makeMat('#1e293b', { metalness: 0.45 }));
  hood.position.set(1.1, 2.45, -0.8);
  hood.rotation.set(0.35, 0, 0.4);
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), makeMat('#fff7d6', { emissive: '#ffe49e', emissiveIntensity: 3.0 }));
  lampBulb.position.set(1.0, 2.34, -0.72);
  group.add(lampBase, arm1, arm2, hood, lampBulb);

  const deskLight = new THREE.PointLight('#fff1cc', 6.5, 11, 1.3);
  deskLight.position.set(0.9, 2.2, -0.5);
  group.add(deskLight);

  addShadows(group, true, true);
  return { group };
}

// ============================================================
// 4. DEEP OCEAN ABYSS (For Submarine Implosion / Marine Science)
// ============================================================
export function buildDeepOcean(props, makeMat) {
  const group = new THREE.Group();
  const rng = createRng(props.seed || 3800);

  // Textured undulating ocean seabed
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 54),
    makeMat('#1b3c54', { roughness: 0.92 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.1;
  group.add(floor);

  // Layered underwater ridge rocks & boulders
  for (let i = 0; i < 24; i++) {
    const s = 0.45 + rng() * 1.4;
    const ang = rng() * Math.PI * 2;
    const dist = 3.2 + rng() * 8.0;
    const rock = new THREE.Mesh(
      bevelBox(s * 1.4, s * 0.9, s, s * 0.18),
      makeMat(jitterColor('#244e6b', rng, 0.08), { roughness: 0.88 })
    );
    rock.position.set(Math.cos(ang) * dist, s * 0.35 - 0.15, Math.sin(ang) * dist * 0.85);
    rock.rotation.set((rng() - 0.5) * 0.4, rng() * Math.PI, (rng() - 0.5) * 0.4);
    group.add(rock);
  }

  // Translucent cyan volumetric god-ray light shafts from above!
  const rayMat = makeMat('#7dd3fc', {
    emissive: '#38bdf8',
    emissiveIntensity: 1.2,
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
  });
  for (const [rx, rz] of [[-2.4, -2.6], [0.4, -3.2], [2.8, -2.0]]) {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.5, 11, 6, 1, true), rayMat);
    ray.position.set(rx, 4.8, rz);
    ray.rotation.z = -0.22;
    group.add(ray);
  }

  // Ocean caustic top light
  const caustic = new THREE.PointLight('#38e8ff', 6.0, 16, 1.2);
  caustic.position.set(0, 5.5, 1.0);
  group.add(caustic);

  addShadows(group, true, true);
  floor.castShadow = false;
  return { group };
}

// ============================================================
// 5. WOODLAND DIORAMA (Warm Sunlit Cabin Deck & Pine Clearing)
// ============================================================
export function buildWoodlandDiorama(props, makeMat) {
  const group = new THREE.Group();
  const rng = createRng(props.seed || 2021);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 50),
    makeMat('#bfa47c', { roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  group.add(ground);

  // Staggered warm timber deck planks
  for (let i = 0; i < 8; i++) {
    const plank = new THREE.Mesh(
      bevelBox(6.8, 0.16, 0.56, 0.03),
      makeMat(jitterColor('#a8794d', rng, 0.055), { roughness: 0.72 })
    );
    plank.position.set(0, 0.04, -2.2 + i * 0.61);
    group.add(plank);
  }

  // Warm cabin facade corner with glowing amber window at back
  const wall = new THREE.Mesh(bevelBox(6.4, 3.0, 0.3, 0.04), makeMat('#7d593c', { roughness: 0.8 }));
  wall.position.set(0, 1.5, -2.7);
  const winGlow = new THREE.Mesh(bevelBox(1.3, 1.05, 0.12, 0.02), makeMat('#fff2c2', { emissive: '#ffbd4a', emissiveIntensity: 2.8 }));
  winGlow.position.set(-1.3, 1.65, -2.52);
  const lantern = new THREE.Mesh(bevelBox(0.24, 0.34, 0.24, 0.03), makeMat('#fff4cc', { emissive: '#ff9d2e', emissiveIntensity: 3.2 }));
  lantern.position.set(1.8, 2.0, -2.4);
  group.add(wall, winGlow, lantern);

  const warmPool = new THREE.PointLight('#ffbd59', 5.5, 10, 1.4);
  warmPool.position.set(0, 2.0, -1.8);
  group.add(warmPool);

  // Perimeter dense bevel-cube pine trees & rocks
  const coords = [
    [-4.8, -3.2, 2.8], [-3.8, -1.2, 2.4], [4.6, -2.8, 2.9], [5.2, 0.2, 2.5],
    [-4.9, 1.8, 2.2], [4.2, 2.5, 2.1], [-1.8, -4.6, 3.1], [2.2, -4.4, 2.7],
  ];
  for (const [tx, tz, th] of coords) {
    const t = makePineTree(makeMat, rng, th);
    t.position.set(tx, -0.04, tz);
    group.add(t);
  }

  addShadows(group, true, true);
  ground.castShadow = false;
  return { group };
}

// ============================================================
// 6. RETRO URBAN BACKSTREET (Late-Night Neon & Sodium Streetlamp)
// ============================================================
export function buildUrbanStreet(props, makeMat) {
  const group = new THREE.Group();

  // Asphalt road + yellow curb markings
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), makeMat('#3a3b42', { roughness: 0.92 }));
  road.rotation.x = -Math.PI / 2;
  road.position.y = -0.02;
  group.add(road);

  const curbLine = new THREE.Mesh(new THREE.BoxGeometry(14, 0.02, 0.14), makeMat('#eab308', { roughness: 0.7 }));
  curbLine.position.set(0, 0.0, 1.3);
  group.add(curbLine);

  const sidewalk = new THREE.Mesh(bevelBox(14, 0.16, 2.6, 0.03), makeMat('#686a70', { roughness: 0.88 }));
  sidewalk.position.set(0, 0.06, -1.6);
  group.add(sidewalk);

  // Stucco shopfront building + corrugated shutter
  const building = new THREE.Mesh(bevelBox(11, 5.8, 2.4, 0.04), makeMat('#7d7774', { roughness: 0.92 }));
  building.position.set(0, 2.9, -3.7);
  const shutter = new THREE.Mesh(bevelBox(2.6, 2.2, 0.15, 0.02), makeMat('#5a5e66', { roughness: 0.75, metalness: 0.25 }));
  shutter.position.set(1.4, 1.2, -2.45);
  group.add(building, shutter);

  // Glowing Coral-Pink Vertical Neon Sign casting real pink bounce!
  const neonSign = new THREE.Mesh(
    bevelBox(0.7, 2.1, 0.18, 0.03),
    makeMat('#ff85b3', { emissive: '#ff4785', emissiveIntensity: 3.4 })
  );
  neonSign.position.set(0.3, 3.1, -2.2);
  group.add(neonSign);
  const pinkLight = new THREE.PointLight('#ff528f', 7.5, 11, 1.4);
  pinkLight.position.set(0.4, 2.9, -1.2);
  group.add(pinkLight);

  // Warm Sodium Streetlamp on left
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 7), makeMat('#42484d', { metalness: 0.5 }));
  pole.position.set(-3.2, 2.2, -0.6);
  const lampHead = new THREE.Mesh(bevelBox(0.65, 0.16, 0.35, 0.02), makeMat('#fff2b2', { emissive: '#ffc857', emissiveIntensity: 3.0 }));
  lampHead.position.set(-2.9, 4.35, -0.6);
  group.add(pole, lampHead);
  const sodiumLight = new THREE.PointLight('#ffca66', 7.0, 12, 1.4);
  sodiumLight.position.set(-2.7, 3.9, -0.4);
  group.add(sodiumLight);

  // Stacked AC Condenser units + Glowing Vending Machine
  for (let i = 0; i < 2; i++) {
    const ac = new THREE.Mesh(bevelBox(0.82, 0.55, 0.38, 0.03), makeMat('#a8adb5', { roughness: 0.7 }));
    ac.position.set(-1.3, 0.45 + i * 0.62, -2.3);
    group.add(ac);
  }
  const vending = new THREE.Mesh(bevelBox(1.1, 2.0, 0.75, 0.04), makeMat('#cbd5e1', { roughness: 0.5 }));
  vending.position.set(3.4, 1.15, -2.1);
  const vendGlow = new THREE.Mesh(bevelBox(0.85, 1.05, 0.06, 0.01), makeMat('#e0f2fe', { emissive: '#7dd3fc', emissiveIntensity: 2.2 }));
  vendGlow.position.set(3.4, 1.4, -1.7);
  group.add(vending, vendGlow);

  addShadows(group, true, true);
  road.castShadow = false;
  return { group };
}
