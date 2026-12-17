import * as THREE from 'three';
import { applyEasing, clamp, createRng, lerp } from './easing.js';
import { createCubicPostScene, createVhsPostScene } from './ps1Shaders.js';
import { createEntity, createMaterialFactory } from './entities.js';
import { renderOverlay } from './overlayRenderer.js';

function makeSkyGradientTexture(topHex = '#4b86c8', midHex = '#8ec5e8', bottomHex = '#f5d4a6') {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, topHex);
  g.addColorStop(0.55, midHex || topHex);
  g.addColorStop(1.0, bottomHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const MOOD_PRESETS = {
  'golden-hour': {
    bgTop: '#3e6fa8',
    bgMid: '#7ea8cc',
    bgBottom: '#f2c894',
    hemiSky: '#c7e2ff',
    hemiGround: '#8a6b4f',
    hemiIntensity: 1.15,
    keyColor: '#ffe0a8',
    keyIntensity: 2.35,
    fillColor: '#93c5fd',
    fillIntensity: 0.75,
    rimColor: '#fde68a',
    rimIntensity: 0.95,
    fogColor: '#c9b8a4',
    fogDensity: 0.014,
    exposure: 1.12,
  },
  workshop: {
    bgTop: '#4e6f94',
    bgMid: '#7fa1be',
    bgBottom: '#d8e3ec',
    hemiSky: '#e2f1ff',
    hemiGround: '#827366',
    hemiIntensity: 1.25,
    keyColor: '#fff5e0',
    keyIntensity: 2.15,
    fillColor: '#bae6fd',
    fillIntensity: 0.85,
    rimColor: '#38bdf8',
    rimIntensity: 0.75,
    fogColor: '#b5c8d8',
    fogDensity: 0.01,
    exposure: 1.14,
  },
  daylight: {
    bgTop: '#3b82f6',
    bgMid: '#93c5fd',
    bgBottom: '#e0f2fe',
    hemiSky: '#e0f2fe',
    hemiGround: '#8899aa',
    hemiIntensity: 1.3,
    keyColor: '#fff8eb',
    keyIntensity: 2.3,
    fillColor: '#bfdbfe',
    fillIntensity: 0.9,
    rimColor: '#7dd3fc',
    rimIntensity: 0.8,
    fogColor: '#cce4f7',
    fogDensity: 0.01,
    exposure: 1.15,
  },
  bunker: {
    bgTop: '#24262c',
    bgMid: '#1d1f24',
    bgBottom: '#16171a',
    hemiSky: '#a8a6bc',
    hemiGround: '#3d372e',
    hemiIntensity: 0.62,
    keyColor: '#ffdca0',
    keyIntensity: 1.18,
    fillColor: '#7d9db0',
    fillIntensity: 0.42,
    rimColor: '#ff7096',
    rimIntensity: 0.78,
    fogColor: '#1f2026',
    fogDensity: 0.032,
    exposure: 1.2,
  },
  'deep-sea': {
    bgTop: '#0d4f73',
    bgMid: '#0a3352',
    bgBottom: '#051a2e',
    hemiSky: '#38bdf8',
    hemiGround: '#0e2a42',
    hemiIntensity: 1.1,
    keyColor: '#7dd3fc',
    keyIntensity: 2.0,
    fillColor: '#22d3ee',
    fillIntensity: 0.7,
    rimColor: '#38e8ff',
    rimIntensity: 1.0,
    fogColor: '#0b3a59',
    fogDensity: 0.038,
    exposure: 1.18,
  },
  'night-street': {
    bgTop: '#242233',
    bgMid: '#2d2838',
    bgBottom: '#211e26',
    hemiSky: '#a89ec9',
    hemiGround: '#3e3530',
    hemiIntensity: 0.88,
    keyColor: '#ffd185',
    keyIntensity: 1.45,
    fillColor: '#8fa4c9',
    fillIntensity: 0.5,
    rimColor: '#ff5e94',
    rimIntensity: 1.1,
    fogColor: '#262330',
    fogDensity: 0.034,
    exposure: 1.24,
  },
};

export class TigadimensiEngine {
  constructor(webglCanvas, overlayCanvas) {
    this.webglCanvas = webglCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');

    this.renderer = new THREE.WebGLRenderer({
      canvas: webglCanvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true, // required for reliable frame capture
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Tone mapping & sRGB encoding run cleanly once in our HDR post-processing pass
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Shared PS1 vertex-snap uniforms (subtle late-PS1 grid precision)
    this.ps1Uniforms = {
      uPs1Enabled: { value: 0.0 },
      uPs1Grid: { value: new THREE.Vector2(216.0, 384.0) },
    };
    this.makeMat = createMaterialFactory(this.ps1Uniforms);

    // Genuine low-res un-antialiased 216x384 9:16 HDR PS1 render target
    this.ps1Target = new THREE.WebGLRenderTarget(216, 384, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
    });
    this.vhsPost = createVhsPostScene();

    // High-res MSAA HDR render target for Bloom + Tilt-Shift DoF
    this.cubicTarget = new THREE.WebGLRenderTarget(540, 960, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      samples: 4,
    });
    this.cubicPost = createCubicPostScene();

    this.scene = new THREE.Scene();

    // Procedural Studio Softbox IBL Environment Map (brings beveled clay, metal & glass to life!)
    this.setupEnvironmentIBL();

    // Floating sunlit cubic dust motes
    this.setupDustMotes();

    // Dual Cameras (9:16 portrait aspect = 9/16 = 0.5625)
    this.aspect = 9 / 16;
    this.isoFrustum = 6.2;
    this.orthoCamera = new THREE.OrthographicCamera(
      (-this.isoFrustum * this.aspect) / 2,
      (this.isoFrustum * this.aspect) / 2,
      this.isoFrustum / 2,
      -this.isoFrustum / 2,
      -30,
      80
    );
    this.perspCamera = new THREE.PerspectiveCamera(50, this.aspect, 0.1, 80);

    // Lighting rigs for both styles
    this.setupLights();

    this.entities = new Map();
    this.storyboard = null;
    this.style = 'blocky-isometric';
    this.showSubtitles = true;
    this.showVhsOsd = false;
    this.width = 540;
    this.height = 960;

    this.resize(540, 960);
  }

  setupEnvironmentIBL() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#8ba8c7');

    // Warm key softbox panel
    const keyPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.35, 1.95), side: THREE.DoubleSide })
    );
    keyPanel.position.set(8, 10, 8);
    keyPanel.lookAt(0, 0, 0);
    envScene.add(keyPanel);

    // Cool sky fill panel
    const fillPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.65, 2.2), side: THREE.DoubleSide })
    );
    fillPanel.position.set(-9, 6, 4);
    fillPanel.lookAt(0, 0, 0);
    envScene.add(fillPanel);

    // Warm rim strip
    const rimPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.5, 1.1), side: THREE.DoubleSide })
    );
    rimPanel.position.set(-4, 5, -10);
    rimPanel.lookAt(0, 0, 0);
    envScene.add(rimPanel);

    // Warm ground bounce
    const bounceFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshBasicMaterial({ color: '#5c5349', side: THREE.DoubleSide })
    );
    bounceFloor.rotation.x = -Math.PI / 2;
    bounceFloor.position.y = -4;
    envScene.add(bounceFloor);

    this.envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();
  }

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight('#d6ebff', '#7a6352', 1.15);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffe4b5', 2.25);
    this.keyLight.position.set(8, 13, 9);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 40;
    const d = 12;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    // Soft front-left fill light so shaded sides never collapse to dark silhouettes
    this.fillLight = new THREE.DirectionalLight('#a5d8ff', 0.8);
    this.fillLight.position.set(-8, 6, 8);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#fde68a', 0.9);
    this.rimLight.position.set(-7, 6, -8);
    this.scene.add(this.rimLight);

    // Overhead practical light for indoor bunker / workshop scenes
    this.overheadSpot = new THREE.PointLight('#ffe09e', 0, 18, 1.3);
    this.overheadSpot.position.set(0, 3.4, 0.2);
    this.scene.add(this.overheadSpot);
  }

  setupDustMotes() {
    const rng = createRng(2021);
    this.dustGroup = new THREE.Group();
    this.dustMotes = [];
    const geo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
    const mat = new THREE.MeshBasicMaterial({
      color: '#fff5d6',
      transparent: true,
      opacity: 0.42,
    });
    for (let i = 0; i < 32; i++) {
      const m = new THREE.Mesh(geo, mat);
      const base = {
        x: (rng() - 0.5) * 7.2,
        y: 0.35 + rng() * 3.4,
        z: (rng() - 0.5) * 5.2,
        phase: rng() * Math.PI * 2,
        speed: 0.35 + rng() * 0.45,
        amp: 0.14 + rng() * 0.22,
      };
      this.dustGroup.add(m);
      this.dustMotes.push({ mesh: m, ...base });
    }
    this.scene.add(this.dustGroup);
  }

  updateDustMotes(t) {
    if (!this.dustGroup) return;
    this.dustGroup.visible = this.style === 'blocky-isometric';
    if (!this.dustGroup.visible) return;
    for (const d of this.dustMotes) {
      d.mesh.position.set(
        d.x + Math.sin(t * d.speed + d.phase) * d.amp,
        d.y + Math.cos(t * d.speed * 0.8 + d.phase) * d.amp * 0.85,
        d.z + Math.sin(t * d.speed * 0.6 + d.phase * 1.4) * d.amp
      );
      d.mesh.rotation.set(t * 0.4 + d.phase, t * 0.5, 0);
    }
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.cubicTarget.setSize(width, height);
    this.cubicPost.uniforms.uResolution.value.set(width, height);
    this.overlayCanvas.width = width;
    this.overlayCanvas.height = height;
  }

  setStyle(style) {
    this.style = style === 'ps1-vhs' ? 'ps1-vhs' : 'blocky-isometric';
    const isPs1 = this.style === 'ps1-vhs';

    this.ps1Uniforms.uPs1Enabled.value = isPs1 ? 1.0 : 0.0;

    const env = this.storyboard?.environment || {};
    const moodName = env.mood || (isPs1 ? 'bunker' : 'golden-hour');
    const mood = MOOD_PRESETS[moodName] || MOOD_PRESETS['golden-hour'];

    if (isPs1) {
      const fogCol = env.ps1FogColor || mood.fogColor;
      const bgTop = env.ps1BgTop || fogCol;
      const bgBottom = env.ps1BgBottom || fogCol;
      this.scene.background = bgTop !== bgBottom ? makeSkyGradientTexture(bgTop, fogCol, bgBottom) : new THREE.Color(fogCol);
      this.scene.fog = new THREE.FogExp2(fogCol, env.ps1FogDensity ?? mood.fogDensity ?? 0.032);
      this.scene.environmentIntensity = 0.55;
      this.hemiLight.intensity = mood.hemiIntensity;
      this.hemiLight.color.set(mood.hemiSky);
      this.hemiLight.groundColor.set(mood.hemiGround);
      this.keyLight.intensity = mood.keyIntensity;
      this.keyLight.color.set(mood.keyColor);
      this.fillLight.intensity = mood.fillIntensity;
      this.fillLight.color.set(mood.fillColor);
      this.rimLight.intensity = mood.rimIntensity;
      this.rimLight.color.set(mood.rimColor);
      this.overheadSpot.intensity = moodName === 'bunker' || moodName === 'night-street' ? 11.0 : 4.5;
      this.overheadSpot.color.set('#ffd68a');
      this.vhsPost.uniforms.uExposure.value = env.exposure ?? mood.exposure ?? 1.24;
    } else {
      const bgTop = env.bgTop || mood.bgTop;
      const bgMid = env.bgMid || mood.bgMid;
      const bgBottom = env.bgBottom || mood.bgBottom;
      this.scene.background = makeSkyGradientTexture(bgTop, bgMid, bgBottom);
      this.scene.fog = mood.fogDensity ? new THREE.FogExp2(env.fogColor || mood.fogColor, env.fogDensity ?? mood.fogDensity) : null;
      this.scene.environmentIntensity = 0.85;
      this.hemiLight.intensity = mood.hemiIntensity;
      this.hemiLight.color.set(mood.hemiSky);
      this.hemiLight.groundColor.set(mood.hemiGround);
      this.keyLight.intensity = mood.keyIntensity;
      this.keyLight.color.set(mood.keyColor);
      this.fillLight.intensity = mood.fillIntensity;
      this.fillLight.color.set(mood.fillColor);
      this.rimLight.intensity = mood.rimIntensity;
      this.rimLight.color.set(mood.rimColor);
      this.overheadSpot.intensity = moodName === 'workshop' || moodName === 'bunker' ? 5.5 : 0;
      this.overheadSpot.color.set('#fff0cc');
      this.cubicPost.uniforms.uExposure.value = env.exposure ?? mood.exposure ?? 1.12;
    }
  }

  loadStoryboard(storyboard) {
    // Clear existing entities
    for (const ent of this.entities.values()) {
      this.scene.remove(ent.group);
    }
    this.entities.clear();

    this.storyboard = storyboard;
    for (const spec of storyboard.entities || []) {
      const ent = createEntity(spec, this.makeMat, this.ps1Uniforms);
      this.entities.set(spec.id, ent);
      this.scene.add(ent.group);
    }

    this.setStyle(storyboard.style || 'blocky-isometric');
  }

  /**
   * Builds concrete start/end timeline windows for every scene using real TTS durations when available.
   */
  computeTimeline(ttsMap = {}, storyboardOverride = null) {
    const sb = storyboardOverride || this.storyboard;
    if (!sb) return { segments: [], totalDuration: 0 };
    let cursor = 0;
    const segments = (sb.scenes || []).map((sc) => {
      const tts = ttsMap[sc.id];
      const baseDur = tts?.duration ? Math.max(tts.duration + 0.25, sc.minDuration || 2.0) : sc.duration || 4.0;
      const start = cursor;
      const end = cursor + baseDur;
      cursor = end;
      return {
        scene: sc,
        start,
        end,
        duration: baseDur,
        words: tts?.words || [],
        audioUrl: tts?.audioUrl || null,
      };
    });
    return { segments, totalDuration: cursor };
  }

  resetEntitiesToBase() {
    for (const ent of this.entities.values()) {
      ent.group.position.set(ent.basePos[0], ent.basePos[1], ent.basePos[2]);
      ent.group.rotation.set(ent.baseRot[0], ent.baseRot[1], ent.baseRot[2]);
      ent.group.scale.set(ent.baseScale[0], ent.baseScale[1], ent.baseScale[2]);
      ent.group.visible = ent.initialVisible;
      if (ent.resetParts) ent.resetParts();
      if (ent.setFlow) ent.setFlow({ intensity: 0, t: 0 });
      if (ent.setPose) ent.setPose('idle', 0, 1);
      if (ent.setMuzzleFlash) ent.setMuzzleFlash(0);
      if (ent.setBulletState) ent.setBulletState({ spin: 0, flatten: 0, trail: 0 });
      if (ent.setImpact) ent.setImpact(0, 0);
      if (ent.setCoreState) ent.setCoreState({ gap: 0.4, slip: 0, criticality: 0, t: 0 });
      if (ent.setLevel) ent.setLevel(0.08, 0);
      if (ent.setPulse) ent.setPulse(0);
      if (ent.setBurst) ent.setBurst(0);
    }
  }

  /**
   * Resolves either a top-level entity ("battery") or a named compound sub-part ("battery.topLid").
   */
  resolveTarget(targetPath) {
    if (!targetPath) return null;
    if (targetPath.includes('.')) {
      const [entId, partName] = targetPath.split('.');
      const ent = this.entities.get(entId);
      const part = ent?.partsMap?.get(partName);
      if (!part) return null;
      return {
        isPart: true,
        ent,
        part,
        obj: part.mesh,
        baseScale: part.baseScale,
      };
    }
    const ent = this.entities.get(targetPath);
    if (!ent) return null;
    return {
      isPart: false,
      ent,
      part: null,
      obj: ent.group,
      baseScale: ent.baseScale,
    };
  }

  applyAction(action, localNorm, globalTime, fxState, isCurrent = true) {
    // localNorm = normalized [0..1] progress through this scene
    const from = action.from ?? 0;
    const to = action.to ?? 1;
    if (localNorm < from) return;

    const rawP = to > from ? clamp((localNorm - from) / (to - from), 0, 1) : 1;
    const p = applyEasing(action.ease || 'outCubic', rawP);
    const resolved = this.resolveTarget(action.target);
    const obj = resolved?.obj || null;
    const ent = resolved?.ent || null;
    const part = resolved?.part || null;

    switch (action.anim) {
      case 'show':
        if (obj) obj.visible = true;
        break;
      case 'hide':
        if (obj) obj.visible = false;
        break;
      case 'pop_in':
        if (obj && resolved) {
          obj.visible = true;
          const s = applyEasing('outBack', rawP);
          obj.scale.set(resolved.baseScale[0] * s, resolved.baseScale[1] * s, resolved.baseScale[2] * s);
        }
        break;
      case 'move_to':
        if (obj && action.toPos) {
          const fromPos = action.fromPos || [obj.position.x, obj.position.y, obj.position.z];
          obj.position.set(
            lerp(fromPos[0], action.toPos[0], p),
            lerp(fromPos[1], action.toPos[1], p),
            lerp(fromPos[2], action.toPos[2], p)
          );
        }
        break;
      case 'rotate_to':
        if (obj && action.toRot) {
          const fromRot = action.fromRot || [obj.rotation.x, obj.rotation.y, obj.rotation.z];
          obj.rotation.set(
            lerp(fromRot[0], action.toRot[0], p),
            lerp(fromRot[1], action.toRot[1], p),
            lerp(fromRot[2], action.toRot[2], p)
          );
        }
        break;
      case 'scale_to':
        if (obj && action.toScale !== undefined) {
          const fromS = action.fromScale ?? obj.scale.x;
          const s = lerp(fromS, action.toScale, p);
          obj.scale.setScalar(s);
        }
        break;
      case 'squash':
        if (obj && action.toScaleVec) {
          const fv = action.fromScaleVec || [obj.scale.x, obj.scale.y, obj.scale.z];
          const tv = action.toScaleVec;
          obj.scale.set(lerp(fv[0], tv[0], p), lerp(fv[1], tv[1], p), lerp(fv[2], tv[2], p));
        }
        break;
      case 'opacity_to':
        if (obj) {
          const op = clamp(lerp(action.fromOpacity ?? 1, action.toOpacity ?? 0.25, p), 0, 1);
          const isTranslucent = op < 0.99;
          const applyMatOp = (mat, mesh) => {
            if (!mat) return;
            mat.transparent = isTranslucent;
            mat.opacity = op;
            mat.depthWrite = op > 0.72;
            if (mesh) {
              mesh.castShadow = op > 0.5;
              mesh.renderOrder = op < 0.6 ? 3 : isTranslucent ? 1 : 0;
            }
            if (!part) {
              const prev = mat.userData._renderedTransparent ?? false;
              if (prev !== isTranslucent) {
                mat.userData._renderedTransparent = isTranslucent;
                mat.needsUpdate = true;
              }
            }
          };
          if (part) {
            applyMatOp(part.mat, part.mesh);
          } else {
            obj.traverse((child) => {
              if (child.isMesh) {
                if (Array.isArray(child.material)) child.material.forEach((m) => applyMatOp(m, child));
                else applyMatOp(child.material, child);
              }
            });
          }
        }
        break;
      case 'heat_shift':
        if (obj) {
          const targetCol = new THREE.Color(action.toColor || '#ff3b1f');
          const emCol = new THREE.Color(action.emissiveColor || action.toColor || '#ff4d1a');
          const emInt = lerp(action.emissiveFrom ?? 0, action.emissiveTo ?? 2.6, p);
          const applyHeat = (mat, baseC) => {
            if (!mat || !mat.color) return;
            if (baseC) mat.color.copy(baseC).lerp(targetCol, p);
            else mat.color.lerp(targetCol, p);
            if (mat.emissive) {
              mat.emissive.copy(emCol);
              mat.emissiveIntensity = emInt;
            }
          };
          if (part) {
            applyHeat(part.mat, part.baseColor);
          } else if (ent?.partsMap) {
            for (const sp of ent.partsMap.values()) applyHeat(sp.mat, sp.baseColor);
          } else {
            obj.traverse((child) => {
              if (child.isMesh && !Array.isArray(child.material)) applyHeat(child.material, null);
            });
          }
        }
        break;
      case 'vibrate':
        if (obj && isCurrent && rawP < 1) {
          const amp = (action.strength ?? 0.045) * (action.ramp ? p : 1);
          const f = action.freq ?? 65;
          obj.position.x += Math.sin(globalTime * f) * amp;
          obj.position.y += Math.cos(globalTime * f * 1.18) * amp * 0.65;
          obj.position.z += Math.sin(globalTime * f * 0.87 + 1.1) * amp;
        }
        break;
      case 'bob':
        if (obj && isCurrent) {
          const amp = action.amp ?? 0.08;
          const freq = action.freq ?? 2.2;
          obj.position.y += Math.sin(globalTime * freq) * amp;
          obj.rotation.z += Math.cos(globalTime * freq * 0.7) * amp * 0.35;
        }
        break;
      case 'flow':
        if (ent?.setFlow && isCurrent) {
          const inten = lerp(action.intensityFrom ?? 0.2, action.intensityTo ?? 1.0, p);
          ent.setFlow({
            intensity: inten,
            t: globalTime,
            speed: action.speed ?? 1.6,
            color: action.color || null,
          });
        }
        break;
      case 'pose':
        if (ent?.setPose) {
          ent.setPose(action.pose || 'idle', globalTime, p);
        }
        break;
      case 'muzzle_flash':
        if (ent?.setMuzzleFlash) {
          // Sharp spike flash that decays quickly
          const intensity = rawP < 1 ? Math.pow(1 - rawP, 2.2) : 0;
          ent.setMuzzleFlash(intensity);
        }
        break;
      case 'bullet_flight':
        if (ent) {
          ent.group.visible = true;
          if (action.fromPos && action.toPos) {
            ent.group.position.set(
              lerp(action.fromPos[0], action.toPos[0], p),
              lerp(action.fromPos[1], action.toPos[1], p),
              lerp(action.fromPos[2], action.toPos[2], p)
            );
          }
          if (ent.setBulletState) {
            ent.setBulletState({
              spin: globalTime * (action.spinSpeed ?? 18),
              flatten: action.flatten ? lerp(action.flattenFrom ?? 0, action.flatten, p) : (action.flattenFrom ?? 0),
              trail: action.trail ?? 1,
            });
          }
        }
        break;
      case 'kevlar_impact':
        if (ent?.setImpact) {
          const depth = lerp(action.depthFrom ?? 0, action.depthTo ?? 0.65, p);
          const wave = lerp(action.waveFrom ?? 0, action.waveTo ?? 1, rawP);
          ent.setImpact(depth, wave);
        }
        break;
      case 'demon_core':
        if (ent?.setCoreState) {
          ent.setCoreState({
            gap: lerp(action.gapFrom ?? 0.42, action.gapTo ?? 0.42, p),
            slip: lerp(action.slipFrom ?? 0, action.slipTo ?? 0, p),
            criticality: lerp(action.critFrom ?? 0, action.critTo ?? 0, p),
            t: globalTime,
          });
        }
        break;
      case 'geiger':
        if (ent?.setLevel) {
          ent.setLevel(lerp(action.fromLevel ?? 0.1, action.toLevel ?? 1.0, p), globalTime);
        }
        break;
      case 'pulse':
        if (ent?.setPulse) {
          ent.setPulse(rawP);
        }
        break;
      case 'burst':
        if (ent?.setBurst) {
          ent.setBurst(rawP);
        }
        break;
      case 'shake':
        if (rawP < 1) {
          fxState.shake = Math.max(fxState.shake, (action.strength ?? 0.25) * (1 - rawP));
        }
        break;
      case 'glitch':
        if (rawP < 1) {
          fxState.glitch = Math.max(fxState.glitch, (action.strength ?? 0.85) * (1 - rawP * 0.65));
        }
        break;
      case 'flash':
        if (rawP < 1) {
          const curve = rawP < 0.15 ? rawP / 0.15 : Math.pow(1 - (rawP - 0.15) / 0.85, 1.8);
          fxState.flash = Math.max(fxState.flash, (action.strength ?? 0.9) * curve);
          if (action.color) fxState.flashColor = action.color;
        }
        break;
      case 'dip_black':
        if (rawP > 0 && rawP < 1) {
          // Smooth bell curve dip-to-black for Zack D. Films "But in reality..." twist cut
          fxState.dipBlack = Math.max(fxState.dipBlack, Math.sin(rawP * Math.PI));
        }
        break;
      default:
        break;
    }
  }

  renderAtTime(globalTime, ttsMap = {}) {
    if (!this.storyboard) return;
    const { segments, totalDuration } = this.computeTimeline(ttsMap);
    if (!segments.length) return;

    const t = clamp(globalTime, 0, Math.max(0.001, totalDuration - 0.001));
    let activeIdx = 0;
    for (let i = 0; i < segments.length; i++) {
      if (t >= segments[i].start) activeIdx = i;
    }

    const activeSeg = segments[activeIdx];
    const localTime = t - activeSeg.start;
    const localNorm = clamp(localTime / Math.max(0.001, activeSeg.duration), 0, 1);

    // 1. Reset and replay persistent state across scenes deterministically
    this.resetEntitiesToBase();
    const fxState = { shake: 0, glitch: 0, flash: 0, flashColor: '#66e0ff', dipBlack: 0 };

    for (let i = 0; i <= activeIdx; i++) {
      const seg = segments[i];
      const norm = i < activeIdx ? 1.0 : localNorm;
      const isCurrent = i === activeIdx;

      // Scene-level visibility presets (supports both "entity" and "entity.subpart")
      if (seg.scene.show) {
        for (const id of seg.scene.show) {
          const r = this.resolveTarget(id);
          if (r?.obj) r.obj.visible = true;
        }
      }
      if (seg.scene.hide) {
        for (const id of seg.scene.hide) {
          const r = this.resolveTarget(id);
          if (r?.obj) r.obj.visible = false;
        }
      }

      for (const act of seg.scene.actions || []) {
        // Transient/continuous FX only fire on the active scene
        if (
          !isCurrent &&
          (act.anim === 'shake' ||
            act.anim === 'glitch' ||
            act.anim === 'flash' ||
            act.anim === 'dip_black' ||
            act.anim === 'muzzle_flash' ||
            act.anim === 'pulse' ||
            act.anim === 'burst' ||
            act.anim === 'vibrate' ||
            act.anim === 'bob' ||
            act.anim === 'flow')
        ) {
          continue;
        }
        this.applyAction(act, norm, t, fxState, isCurrent);
      }
    }

    // Sync dynamic transparency flags once per frame so Three.js recompiles OPAQUE define only on real transitions
    for (const ent of this.entities.values()) {
      if (ent.syncParts) ent.syncParts();
      if (ent.update) ent.update(t);
    }
    this.updateDustMotes(t);

    // 2. Position Active Camera (Orthographic Isometric OR Perspective PS1 VHS)
    const camCfg = activeSeg.scene.camera || {};
    const isPs1 = this.style === 'ps1-vhs';
    const camPos = (isPs1 && camCfg.ps1Pos) || camCfg.pos || [5.2, 4.6, 5.2];
    const camTarget = (isPs1 && camCfg.ps1Target) || camCfg.target || [0, 1.1, 0];
    const zoomBase = camCfg.zoom ?? 1.0;

    let pos = new THREE.Vector3(camPos[0], camPos[1], camPos[2]);
    let target = new THREE.Vector3(camTarget[0], camTarget[1], camTarget[2]);
    let zoom = zoomBase;

    // Cinematic camera motions
    const move = camCfg.move || (isPs1 ? 'handheld' : 'slow-zoom-in');
    if (move === 'slow-zoom-in') {
      zoom = lerp(zoomBase * 0.94, zoomBase * 1.12, localNorm);
      if (isPs1) pos.lerp(target, localNorm * 0.14);
    } else if (move === 'slow-zoom-out') {
      zoom = lerp(zoomBase * 1.12, zoomBase * 0.94, localNorm);
      if (isPs1) pos.lerp(target, -localNorm * 0.12);
    } else if (move === 'orbit-left' || move === 'orbit-right') {
      const dir = move === 'orbit-left' ? 1 : -1;
      const angle = dir * localNorm * 0.38;
      const offset = pos.clone().sub(target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      pos.copy(target).add(offset);
    } else if (move === 'dolly-in') {
      zoom = lerp(zoomBase * 0.92, zoomBase * 1.24, applyEasing('outCubic', localNorm));
      pos.lerp(target, applyEasing('outCubic', localNorm) * 0.25);
    } else if (move === 'pan-right') {
      pos.x += lerp(-0.5, 0.5, localNorm);
      target.x += lerp(-0.5, 0.5, localNorm);
    }

    // Handheld sway in PS1 VHS mode
    if (isPs1) {
      pos.x += Math.sin(t * 1.7) * 0.06;
      pos.y += Math.cos(t * 2.3) * 0.045;
    }

    // Camera impact shake
    if (fxState.shake > 0.001) {
      pos.x += Math.sin(t * 95) * fxState.shake;
      pos.y += Math.cos(t * 117) * fxState.shake;
      target.x += Math.sin(t * 83) * fxState.shake * 0.5;
    }

    let activeCam;
    if (isPs1) {
      this.perspCamera.fov = clamp((camCfg.fov ?? 48) / Math.max(0.65, zoom), 24, 72);
      this.perspCamera.aspect = this.aspect;
      this.perspCamera.position.copy(pos);
      this.perspCamera.lookAt(target);
      this.perspCamera.updateProjectionMatrix();
      activeCam = this.perspCamera;
    } else {
      // True isometric view vector kept clean while honoring user angle + zoom
      this.orthoCamera.zoom = zoom;
      this.orthoCamera.position.copy(pos);
      this.orthoCamera.lookAt(target);
      this.orthoCamera.updateProjectionMatrix();
      activeCam = this.orthoCamera;
    }

    // 3. Render 3D Scene (PS1+VHS Post-Processing OR Cubic Worlds Bloom + Tilt-Shift DoF)
    if (isPs1) {
      this.renderer.setRenderTarget(this.ps1Target);
      this.renderer.clear();
      this.renderer.render(this.scene, activeCam);

      this.vhsPost.uniforms.tDiffuse.value = this.ps1Target.texture;
      this.vhsPost.uniforms.uTime.value = t;
      this.vhsPost.uniforms.uGlitch.value = fxState.glitch;
      this.vhsPost.uniforms.uFlash.value = fxState.flash;
      this.vhsPost.uniforms.uFlashColor.value.set(fxState.flashColor || '#66e0ff');
      this.vhsPost.uniforms.uVhsOverlay.value = this.showVhsOsd ? 1.0 : 0.0;

      this.renderer.setRenderTarget(null);
      this.renderer.render(this.vhsPost.scene, this.vhsPost.camera);
    } else {
      this.renderer.setRenderTarget(this.cubicTarget);
      this.renderer.clear();
      this.renderer.render(this.scene, activeCam);

      this.cubicPost.uniforms.tDiffuse.value = this.cubicTarget.texture;
      this.cubicPost.uniforms.uResolution.value.set(this.width, this.height);
      this.cubicPost.uniforms.uTiltShift.value = this.storyboard?.environment?.tiltShift ?? 0.48;
      this.cubicPost.uniforms.uBloomStrength.value = this.storyboard?.environment?.bloom ?? 0.38;
      this.cubicPost.uniforms.uFlash.value = fxState.flash;
      this.cubicPost.uniforms.uFlashColor.value.set(fxState.flashColor || '#fff0cc');

      this.renderer.setRenderTarget(null);
      this.renderer.render(this.cubicPost.scene, this.cubicPost.camera);
    }

    // 4. Project 3D Callouts & Render 2D Overlay (Subtitles + HUD + Callouts)
    const projectedCallouts = (activeSeg.scene.callouts || []).map((c) => {
      const v = new THREE.Vector3(c.pos[0], c.pos[1], c.pos[2]);
      v.project(activeCam);
      const sx = (v.x + 1) / 2;
      const sy = (-v.y + 1) / 2;
      const inTime = localNorm >= (c.from ?? 0) && localNorm <= (c.to ?? 1);
      return {
        ...c,
        x: clamp(sx, 0.14, 0.86),
        y: clamp(sy, 0.14, 0.72),
        visible: inTime && v.z < 1,
      };
    });

    // Subtle white/blue screen flash also works in Blocky Isometric mode via overlay
    renderOverlay(this.overlayCtx, this.width, this.height, {
      style: this.style,
      globalTime: t,
      totalDuration,
      fps: this.storyboard.fps || 30,
      title: this.storyboard.title,
      vhsDate: this.storyboard.vhsDate || 'MAY 21 1946',
      vhsTapeLabel: this.storyboard.vhsTapeLabel || 'ARCHIVE #046',
      scene: activeSeg.scene,
      localTime,
      localNorm,
      sceneDuration: activeSeg.duration,
      sceneWords: activeSeg.words,
      projectedCallouts,
      glitch: fxState.glitch,
      dipBlack: fxState.dipBlack,
      showSubtitles: this.showSubtitles,
      showVhsOsd: this.showVhsOsd,
    });

    return {
      activeSceneIndex: activeIdx,
      activeScene: activeSeg.scene,
      localTime,
      totalDuration,
    };
  }

  dispose() {
    this.ps1Target.dispose();
    this.cubicTarget.dispose();
    if (this.envRT) this.envRT.dispose();
    this.renderer.dispose();
  }
}
