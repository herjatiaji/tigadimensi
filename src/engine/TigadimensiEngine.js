import * as THREE from 'three';
import { applyEasing, clamp, createRng, lerp } from './easing.js';
import { createCubicPostScene, createVhsPostScene } from './ps1Shaders.js';
import { createEntity, createMaterialFactory } from './entities.js';
import { renderOverlay } from './overlayRenderer.js';

function makeSkyGradientTexture(topHex = '#172542', bottomHex = '#090e1a') {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, topHex);
  g.addColorStop(1, bottomHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Shared PS1 vertex-snap uniforms (subtle late-PS1 grid precision, matching digisalvation)
    this.ps1Uniforms = {
      uPs1Enabled: { value: 0.0 },
      uPs1Grid: { value: new THREE.Vector2(216.0, 384.0) },
    };
    this.makeMat = createMaterialFactory(this.ps1Uniforms);

    // Genuine low-res un-antialiased 216x384 9:16 PS1 render target (crisp stair-stepped pixels!)
    this.ps1Target = new THREE.WebGLRenderTarget(216, 384, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });
    this.vhsPost = createVhsPostScene();

    // High-res MSAA render target for CG Boost Cubic Worlds Bloom + Tilt-Shift DoF
    this.cubicTarget = new THREE.WebGLRenderTarget(540, 960, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      samples: 4,
    });
    this.cubicPost = createCubicPostScene();

    this.scene = new THREE.Scene();

    // Floating sunlit cubic dust motes (CG Boost "Coffee Break" atmosphere)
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

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight('#b9dcff', '#2d3b55', 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff6e5', 1.85);
    this.keyLight.position.set(6, 11, 7);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 30;
    const d = 7.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#38bdf8', 0.7);
    this.rimLight.position.set(-7, 5, -6);
    this.scene.add(this.rimLight);

    // Overhead gritty bunker light for PS1 VHS mode
    this.overheadSpot = new THREE.PointLight('#ffe5a3', 0, 14, 1.4);
    this.overheadSpot.position.set(0, 3.3, 0.2);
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
      opacity: 0.72,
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
    if (isPs1) {
      // digisalvation "PS1 Style Dark Street" moody charcoal fog + warm sodium/amber lamp + soft neon rim
      const fogCol = env.ps1FogColor || '#151419';
      this.scene.background = new THREE.Color(fogCol);
      this.scene.fog = new THREE.FogExp2(fogCol, env.ps1FogDensity ?? 0.048);
      this.hemiLight.intensity = 0.56;
      this.hemiLight.color.set('#a89eb8');
      this.hemiLight.groundColor.set('#221f24');
      this.keyLight.intensity = 1.25;
      this.keyLight.color.set('#ffd699');
      this.rimLight.intensity = 0.65;
      this.rimLight.color.set('#ff5e8a');
      this.overheadSpot.intensity = 6.5;
      this.overheadSpot.color.set('#ffcf7a');
      this.renderer.toneMappingExposure = 1.05;
    } else {
      // CG Boost Cubic Worlds warm golden-hour key vs. deep cool-teal shadow contrast
      const bgTop = env.bgTop || '#1b2d42';
      const bgBottom = env.bgBottom || '#0b1320';
      this.scene.background = makeSkyGradientTexture(bgTop, bgBottom);
      this.scene.fog = null;
      this.hemiLight.intensity = 0.92;
      this.hemiLight.color.set('#a8d8ff');
      this.hemiLight.groundColor.set('#1f3444');
      this.keyLight.intensity = 2.25;
      this.keyLight.color.set('#ffe4b8');
      this.rimLight.intensity = 0.88;
      this.rimLight.color.set('#38bdf8');
      this.overheadSpot.intensity = 0;
      this.renderer.toneMappingExposure = 1.14;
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

  applyAction(action, localNorm, globalTime, fxState) {
    // localNorm = normalized [0..1] progress through this scene
    const from = action.from ?? 0;
    const to = action.to ?? 1;
    if (localNorm < from) return;

    const rawP = to > from ? clamp((localNorm - from) / (to - from), 0, 1) : 1;
    const p = applyEasing(action.ease || 'outCubic', rawP);
    const ent = action.target ? this.entities.get(action.target) : null;

    switch (action.anim) {
      case 'show':
        if (ent) ent.group.visible = true;
        break;
      case 'hide':
        if (ent) ent.group.visible = false;
        break;
      case 'pop_in':
        if (ent) {
          ent.group.visible = true;
          const s = applyEasing('outBack', rawP);
          ent.group.scale.set(ent.baseScale[0] * s, ent.baseScale[1] * s, ent.baseScale[2] * s);
        }
        break;
      case 'move_to':
        if (ent && action.toPos) {
          const fromPos = action.fromPos || [ent.group.position.x, ent.group.position.y, ent.group.position.z];
          ent.group.position.set(
            lerp(fromPos[0], action.toPos[0], p),
            lerp(fromPos[1], action.toPos[1], p),
            lerp(fromPos[2], action.toPos[2], p)
          );
        }
        break;
      case 'rotate_to':
        if (ent && action.toRot) {
          const fromRot = action.fromRot || [ent.group.rotation.x, ent.group.rotation.y, ent.group.rotation.z];
          ent.group.rotation.set(
            lerp(fromRot[0], action.toRot[0], p),
            lerp(fromRot[1], action.toRot[1], p),
            lerp(fromRot[2], action.toRot[2], p)
          );
        }
        break;
      case 'scale_to':
        if (ent && action.toScale !== undefined) {
          const fromS = action.fromScale ?? ent.group.scale.x;
          const s = lerp(fromS, action.toScale, p);
          ent.group.scale.setScalar(s);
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

      // Scene-level visibility presets
      if (seg.scene.show) {
        for (const id of seg.scene.show) {
          const e = this.entities.get(id);
          if (e) e.group.visible = true;
        }
      }
      if (seg.scene.hide) {
        for (const id of seg.scene.hide) {
          const e = this.entities.get(id);
          if (e) e.group.visible = false;
        }
      }

      for (const act of seg.scene.actions || []) {
        // Transient FX only fire on the active scene
        if (!isCurrent && (act.anim === 'shake' || act.anim === 'glitch' || act.anim === 'flash' || act.anim === 'dip_black' || act.anim === 'muzzle_flash' || act.anim === 'pulse' || act.anim === 'burst')) {
          continue;
        }
        this.applyAction(act, norm, t, fxState);
      }
    }

    // Continuous ambient entity updates (e.g., swinging lamp, floating Cubic Worlds dust motes)
    for (const ent of this.entities.values()) {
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
      this.cubicPost.uniforms.uTiltShift.value = this.storyboard?.environment?.tiltShift ?? 0.85;
      this.cubicPost.uniforms.uBloomStrength.value = this.storyboard?.environment?.bloom ?? 0.48;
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
    this.renderer.dispose();
  }
}
