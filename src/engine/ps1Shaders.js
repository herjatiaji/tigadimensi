import * as THREE from 'three';

/**
 * Patches any standard/lambert/basic Three.js material to support authentic PS1 vertex snapping
 * controlled dynamically by shared uniforms (no recompilation on style switch).
 */
export function patchMaterialForPS1(material, sharedUniforms) {
  material.flatShading = true;
  const origCacheKey = material.customProgramCacheKey
    ? material.customProgramCacheKey.bind(material)
    : () => '';

  material.customProgramCacheKey = () => `${origCacheKey()}_ps1_jitter_v1`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPs1Enabled = sharedUniforms.uPs1Enabled;
    shader.uniforms.uPs1Grid = sharedUniforms.uPs1Grid;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uPs1Enabled;
      uniform vec2 uPs1Grid;`
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      if (uPs1Enabled > 0.5) {
        vec4 ps1Pos = gl_Position;
        float w = max(abs(ps1Pos.w), 0.0001);
        vec2 ndc = ps1Pos.xy / w;
        ndc = floor(ndc * uPs1Grid + 0.5) / uPs1Grid;
        gl_Position.xy = ndc * w;
      }`
    );
  };

  material.needsUpdate = true;
  return material;
}

/**
 * Full-screen PS1 Retro Post-Processing Pass (aligned to digisalvation "PS1 Style Dark Street"):
 * - Genuine low-res un-antialiased pixel buffer (216x384 upscaled nearest-neighbor)
 * - Smooth emissive highlight bloom softly bleeding over crisp aliased PS1 pixels
 * - Lifted charcoal/warm-vintage shadow floor (never crushed black or muddy green)
 * - Restrained analog tape feel; dramatic glitch bursts only on impact/radiation cues
 * - Optional classic VHS scanlines & grain controlled by uVhsOverlay
 */
export function createVhsPostScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(216, 384) },
    uGlitch: { value: 0 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color('#66e0ff') },
    uVhsOverlay: { value: 0.0 },
    uBloomStrength: { value: 0.45 },
    uExposure: { value: 1.15 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform vec2 uResolution;
      uniform float uGlitch;
      uniform float uFlash;
      uniform vec3 uFlashColor;
      uniform float uVhsOverlay;
      uniform float uBloomStrength;
      uniform float uExposure;
      varying vec2 vUv;

      vec3 acesFilm(vec3 x) {
        float a = 2.51;
        float b = 0.03;
        float c = 2.43;
        float d = 0.59;
        float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float bayer4x4(vec2 pos) {
        int x = int(mod(pos.x, 4.0));
        int y = int(mod(pos.y, 4.0));
        int idx = y * 4 + x;
        if (idx == 0) return 0.0 / 16.0;
        if (idx == 1) return 8.0 / 16.0;
        if (idx == 2) return 2.0 / 16.0;
        if (idx == 3) return 10.0 / 16.0;
        if (idx == 4) return 12.0 / 16.0;
        if (idx == 5) return 4.0 / 16.0;
        if (idx == 6) return 14.0 / 16.0;
        if (idx == 7) return 6.0 / 16.0;
        if (idx == 8) return 3.0 / 16.0;
        if (idx == 9) return 11.0 / 16.0;
        if (idx == 10) return 1.0 / 16.0;
        if (idx == 11) return 9.0 / 16.0;
        if (idx == 12) return 15.0 / 16.0;
        if (idx == 13) return 7.0 / 16.0;
        if (idx == 14) return 13.0 / 16.0;
        return 5.0 / 16.0;
      }

      vec3 sampleBright(vec2 uv) {
        vec3 c = texture2D(tDiffuse, clamp(uv, 0.002, 0.998)).rgb;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        return c * smoothstep(0.75, 1.55, lum);
      }

      void main() {
        vec2 uv = vUv;

        float jitterX = 0.0;
        if (uGlitch > 0.01 || uVhsOverlay > 0.5) {
          float trackingZone = smoothstep(0.95, 1.0, sin(uv.y * 2.4 - uTime * 0.55)) * uVhsOverlay;
          jitterX = (hash12(vec2(floor(uv.y * 160.0), floor(uTime * 24.0))) - 0.5)
                    * (trackingZone * 0.008 + uGlitch * 0.036);
          float tearTrigger = step(0.88 - uGlitch * 0.3, hash12(vec2(floor(uv.y * 20.0), floor(uTime * 18.0))));
          jitterX += tearTrigger * uGlitch * (hash12(vec2(uv.y, uTime)) - 0.5) * 0.055;
        }

        vec2 sampleUv = vec2(clamp(uv.x + jitterX, 0.001, 0.999), uv.y);
        vec2 snappedUv = (floor(sampleUv * uResolution) + 0.5) / uResolution;

        float ca = uVhsOverlay * 0.002 + uGlitch * 0.012;
        vec3 hdrCol;
        if (ca > 0.0005) {
          float r = texture2D(tDiffuse, vec2(clamp(snappedUv.x + ca, 0.0, 1.0), snappedUv.y)).r;
          float g = texture2D(tDiffuse, snappedUv).g;
          float b = texture2D(tDiffuse, vec2(clamp(snappedUv.x - ca, 0.0, 1.0), snappedUv.y)).b;
          hdrCol = vec3(r, g, b);
        } else {
          hdrCol = texture2D(tDiffuse, snappedUv).rgb;
        }

        // Smooth HDR emissive bloom over crisp aliased low-res PS1 pixels
        vec2 texel = 1.0 / uResolution;
        vec3 bloom = vec3(0.0);
        bloom += sampleBright(sampleUv + vec2( 2.2,  0.0) * texel) * 0.13;
        bloom += sampleBright(sampleUv + vec2(-2.2,  0.0) * texel) * 0.13;
        bloom += sampleBright(sampleUv + vec2( 0.0,  2.2) * texel) * 0.13;
        bloom += sampleBright(sampleUv + vec2( 0.0, -2.2) * texel) * 0.13;
        bloom += sampleBright(sampleUv + vec2( 5.0,  5.0) * texel) * 0.09;
        bloom += sampleBright(sampleUv + vec2(-5.0,  5.0) * texel) * 0.09;
        bloom += sampleBright(sampleUv + vec2( 5.0, -5.0) * texel) * 0.09;
        bloom += sampleBright(sampleUv + vec2(-5.0, -5.0) * texel) * 0.09;
        bloom += sampleBright(sampleUv + vec2( 8.5,  0.0) * texel) * 0.03;
        bloom += sampleBright(sampleUv + vec2(-8.5,  0.0) * texel) * 0.03;
        bloom += sampleBright(sampleUv + vec2( 0.0,  8.5) * texel) * 0.03;
        bloom += sampleBright(sampleUv + vec2( 0.0, -8.5) * texel) * 0.03;
        hdrCol += bloom * uBloomStrength;

        // HDR -> ACES Filmic Tone Mapping -> sRGB Display Gamma
        vec3 col = acesFilm(hdrCol * uExposure);
        col = pow(col, vec3(1.0 / 2.2));

        // Lifted vintage shadow floor (keeps night/bunker textures richly readable)
        col = mix(vec3(0.08, 0.076, 0.092), col, 0.94);

        vec2 pixelCoord = floor(uv * uResolution);
        float dither = (bayer4x4(pixelCoord) - 0.5) * (0.014 + uVhsOverlay * 0.018);
        float levels = uVhsOverlay > 0.5 ? 32.0 : 48.0;
        col = floor(clamp(col + dither, 0.0, 1.0) * levels + 0.5) / levels;

        float grainAmt = 0.014 + uVhsOverlay * 0.036 + uGlitch * 0.11;
        float grain = (hash12(pixelCoord + fract(uTime * 29.3) * 100.0) - 0.5) * grainAmt;
        col += grain;

        if (uVhsOverlay > 0.5) {
          float scan = sin(uv.y * uResolution.y * 3.14159) * 0.5 + 0.5;
          col *= 1.0 - 0.14 * (1.0 - scan);
          if (uv.y < 0.016) {
            float hs = hash12(vec2(floor(uv.x * 80.0), floor(uTime * 30.0)));
            col = mix(col, vec3(hs * 0.7), 0.45);
          }
        }

        if (uFlash > 0.001) {
          col = mix(col, uFlashColor * 1.2 + col * 0.35, clamp(uFlash, 0.0, 0.88));
        }

        vec2 centered = uv * 2.0 - 1.0;
        float vig = 1.0 - dot(centered * 0.20, centered * 0.20);
        col *= clamp(vig, 0.90, 1.02);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);

  return { scene, camera, material, uniforms };
}

/**
 * Full-screen Cubic Worlds (CG Boost) Post-Processing Pass:
 * - Soft emissive highlight bloom (neon signs, muzzle flash, Kevlar energy, cyan thrusters)
 * - Miniature Tilt-Shift shallow depth-of-field blur at top & bottom diorama edges
 * - Subtle warm/cool filmic polish & soft vignette
 */
export function createCubicPostScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(540, 960) },
    uTiltShift: { value: 0.48 },
    uBloomStrength: { value: 0.38 },
    uExposure: { value: 1.12 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color('#fff1cc') },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      uniform float uTiltShift;
      uniform float uBloomStrength;
      uniform float uExposure;
      uniform float uFlash;
      uniform vec3 uFlashColor;
      varying vec2 vUv;

      vec3 acesFilm(vec3 x) {
        float a = 2.51;
        float b = 0.03;
        float c = 2.43;
        float d = 0.59;
        float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      vec3 sampleBright(vec2 uv) {
        vec3 c = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        return c * smoothstep(0.95, 1.85, lum);
      }

      void main() {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));

        // 1. Miniature Tilt-Shift Depth of Field (wide razor-sharp focal band across subject)
        float distFromFocus = abs(vUv.y - 0.50);
        float blurAmt = smoothstep(0.32, 0.54, distFromFocus) * uTiltShift;

        vec3 baseCol = texture2D(tDiffuse, vUv).rgb;
        if (blurAmt > 0.01) {
          vec3 acc = baseCol * 0.24;
          float r = blurAmt * 4.0;
          acc += texture2D(tDiffuse, clamp(vUv + vec2( r,  0.0) * texel, 0.001, 0.999)).rgb * 0.11;
          acc += texture2D(tDiffuse, clamp(vUv + vec2(-r,  0.0) * texel, 0.001, 0.999)).rgb * 0.11;
          acc += texture2D(tDiffuse, clamp(vUv + vec2( 0.0,  r) * texel, 0.001, 0.999)).rgb * 0.11;
          acc += texture2D(tDiffuse, clamp(vUv + vec2( 0.0, -r) * texel, 0.001, 0.999)).rgb * 0.11;
          float d = r * 0.72;
          acc += texture2D(tDiffuse, clamp(vUv + vec2( d,  d) * texel, 0.001, 0.999)).rgb * 0.08;
          acc += texture2D(tDiffuse, clamp(vUv + vec2(-d,  d) * texel, 0.001, 0.999)).rgb * 0.08;
          acc += texture2D(tDiffuse, clamp(vUv + vec2( d, -d) * texel, 0.001, 0.999)).rgb * 0.08;
          acc += texture2D(tDiffuse, clamp(vUv + vec2(-d, -d) * texel, 0.001, 0.999)).rgb * 0.08;
          baseCol = acc;
        }

        // 2. Soft Multi-Radius HDR Emissive Bloom
        vec3 bloom = vec3(0.0);
        float b1 = 3.5;
        float b2 = 8.0;
        bloom += sampleBright(vUv + vec2( b1,  0.0) * texel) * 0.12;
        bloom += sampleBright(vUv + vec2(-b1,  0.0) * texel) * 0.12;
        bloom += sampleBright(vUv + vec2( 0.0,  b1) * texel) * 0.12;
        bloom += sampleBright(vUv + vec2( 0.0, -b1) * texel) * 0.12;
        bloom += sampleBright(vUv + vec2( b2,  b2) * texel) * 0.10;
        bloom += sampleBright(vUv + vec2(-b2,  b2) * texel) * 0.10;
        bloom += sampleBright(vUv + vec2( b2, -b2) * texel) * 0.10;
        bloom += sampleBright(vUv + vec2(-b2, -b2) * texel) * 0.10;
        bloom += sampleBright(vUv + vec2( b2 * 1.4, 0.0) * texel) * 0.03;
        bloom += sampleBright(vUv + vec2(-b2 * 1.4, 0.0) * texel) * 0.03;
        bloom += sampleBright(vUv + vec2( 0.0,  b2 * 1.4) * texel) * 0.03;
        bloom += sampleBright(vUv + vec2( 0.0, -b2 * 1.4) * texel) * 0.03;

        vec3 hdrCol = baseCol + bloom * uBloomStrength;

        // 3. HDR -> ACES Filmic Tone Mapping -> sRGB Display Gamma
        vec3 col = acesFilm(hdrCol * uExposure);
        col = pow(col, vec3(1.0 / 2.2));

        // 4. Flash / impact overexposure
        if (uFlash > 0.001) {
          col = mix(col, uFlashColor * 1.15 + col * 0.35, clamp(uFlash * 0.65, 0.0, 0.8));
        }

        // 5. Light airy framing polish (never crushes sky/corners to black)
        vec2 centered = vUv * 2.0 - 1.0;
        float vig = 1.0 - dot(centered * 0.18, centered * 0.18);
        col *= clamp(vig, 0.92, 1.02);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);

  return { scene, camera, material, uniforms };
}

