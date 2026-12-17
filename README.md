<div align="center">

# Tigadimensi

### Local, Token-Efficient Low-Poly 3D Explainer Shorts Studio

[![Three.js](https://img.shields.io/badge/Three.js-0.172-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Edge-TTS](https://img.shields.io/badge/Voice-Edge--TTS_Neural-0078D4)](https://github.com/rany2/edge-tts)
[![FFmpeg](https://img.shields.io/badge/Export-FFmpeg_Bundled-007808?logo=ffmpeg&logoColor=white)](https://ffmpeg.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b.svg)](#license)

**Turn any science, engineering, or history topic into a 9:16 vertical 3D explainer video — 100% locally on a standard laptop GPU.**

Powered by a declarative **Scene DSL JSON** engine, **Three.js WebGL** with HDR post-processing, free **Edge-TTS** neural voiceovers with word-level subtitles, procedural **Web Audio SFX**, and streaming **FFmpeg MP4** export.

[Visual Showcase](#visual-showcase) · [Why Tigadimensi](#why-tigadimensi) · [Architecture](#architecture--2-stage-ai-pipeline) · [Art Styles](#dual-low-poly-art-styles) · [Scene DSL v2](#explainer-visual-vocabulary-v20) · [Quick Start](#quick-start) · [API](#rest-api-reference)

</div>

---

## Visual Showcase

Switch **any** storyboard live between **Blocky Isometric** and **PS1 VHS** in one click — complete with X-ray sub-part cutaways, continuous 3D force streams, live scientific gauges, and kinetic subtitles.

| X-Ray Cutaway & Sub-Part Layers | Thermal Runaway & `fire_jet` Torch | Deep-Ocean `implode_arrows` (380 ATM) |
| :---: | :---: | :---: |
| ![Battery X-Ray Cutaway](docs/demo-xray-cutaway.png) | ![Pressurized Gas Torch](docs/demo-ai-compound.png) | ![Deep Ocean Implosion](docs/demo-deep-ocean.png) |
| *`opacity_to` reveals Cathode, 20 µm Separator, and Anode inside an electronics lab* | *`heat_shift` + `squash` swelling + continuous `fire_jet` blowtorch at 718 °C* | *Translucent `outerHull` exposes crimson `carbonCore` under 360° crushing vectors* |

| Kevlar Weave + Speed Telemetry | 1946 Physics Bunker (Clean PS1) |
| :---: | :---: |
| ![Kevlar Weave Cutaway](docs/demo-kevlar-cutaway.png) | ![Demon Core Clean PS1](docs/demo-ps1-demon-core.png) |
| *Deforming 3D Kevlar fibers + live `BULLET SPEED` gauge + `STEP` pill* | *Un-antialiased `216×384` PS1 pixels + smooth HDR Cherenkov bloom + `1000 rem` alert* |

---

## Why Tigadimensi?

Generating 3D explainers via raw LLM codegen is fragile and expensive; running local video diffusion models demands 16–24 GB VRAM and struggles with accurate technical diagrams. **Tigadimensi** uses a deterministic **JSON Scene DSL** that keeps visual quality high while slashing token and hardware requirements.

| Capability | Raw Blender / Three.js Codegen | Local AI Video Diffusion | **Tigadimensi v2.0 (Scene DSL)** |
| :--- | :---: | :---: | :---: |
| **Tokens per 30s Video** | ~5,500 – 15,000 | N/A | **~2,000 – 3,000** *(0 tokens offline)* |
| **Tokens per Revision** | ~3,000 – 8,000 (full rewrite) | Full re-generation | **~20 – 250** *(Surgical JSON Patch)* |
| **Hardware Requirement** | CPU/GPU + Blender install | 16–24+ GB VRAM | **Any WebGL GPU (tested on 4 GB RTX 3050)** |
| **Syntax / Runtime Crash Risk** | High (hallucinated APIs) | Visual morphing / artifacts | **Zero** *(validated deterministic engine)* |
| **Scientific Accuracy & Cutaways** | Manual scripting | Unreliable text & internals | **Exact sub-part X-ray, gauges & labels** |
| **Subtitle & Audio Sync** | External editor needed | External editor needed | **Auto word-level Edge-TTS + Web Audio SFX** |

---

## Architecture & 2-Stage AI Pipeline

```mermaid
flowchart LR
    A["Topic Prompt"] --> B["Stage 1: Science & Story Architect"]
    B --> C["Stage 2: 3D Cutaway Choreographer"]
    C --> D["Zero-Token QA Gate v2"]
    D --> E["Three.js HDR WebGL Engine"]
    D --> F["Python Edge-TTS + Word Timestamps"]
    D --> G["Web Audio Procedural SFX Mixer"]
    E --> H["2D HUD, Telemetry Gauges & Subtitles"]
    F --> H
    H --> I["Streaming MJPEG + WAV -> FFmpeg"]
    G --> I
    I --> J["9:16 H.264 MP4 Short (~5 MB / 30s)"]
```

1. **Stage 1 — Science & Story Architect:** Breaks a topic into 6–7 causal beats using a curiosity-loop narrative (`Hook → Common Myth → "But" Twist & X-Ray Cutaway → Step-by-Step Mechanism → Payoff`) grounded in concrete physical metrics.
2. **Stage 2 — 3D Cutaway Choreographer:** Maps each beat into compact Scene DSL JSON with named `compound` sub-parts, `flow_stream` force visualizers, synced SFX cues, and live telemetry gauges.
3. **Zero-Token QA Gate v2:** Audits entity & `entity.partName` dot-notation targets, camera variety, animation density (`avgActionsPerBeat`), HUD richness, and SFX timing locally before a single frame renders.
4. **Deterministic Render & Export:** Every timestamp `t` replays scene state deterministically — enabling instant timeline scrubbing, frame-accurate export, and glitch-free WebGL-to-FFmpeg streaming.

---

## Dual Low-Poly Art Styles

Both styles run from the **exact same JSON storyboard** and can be toggled live in the Studio header:

| Aspect | `blocky-isometric` (Blocky Isometric) | `ps1-vhs` (Retro PS1 / VHS) |
| :--- | :--- | :--- |
| **Camera Projection** | Orthographic isometric diorama framing | Perspective handheld camera with subtle sway |
| **Geometry & Shading** | Micro-beveled blocks (`RoundedBoxGeometry`), articulated miniature figurines, staggered deck tiles | Vertex-snapped low-poly geometry with flat shading & lifted charcoal shadows |
| **Post-Processing** | HDR `HalfFloatType` render target, ACES Filmic tone mapping, Emissive Bloom, Tilt-Shift DoF, PMREM Studio IBL | Genuine `216×384` un-antialiased nearest-neighbor buffer + smooth emissive bloom + optional 1-click **Clean PS1 ↔ VHS OSD** scanlines |
| **HUD & Subtitles** | Crisp rounded telemetry cards, glowing callout pills, bold kinetic subtitles | Retro monospace CRT brackets, optional `▶ PLAY` / timecode OSD, glitch impact bursts |
| **Best For** | Clean science, engineering, tech & product cutaways | Historical incidents, eerie anomalies, retro documentary explainers |

---

## Explainer Visual Vocabulary (v2.0)

> Full design specification available in [`docs/PRD-v2.md`](docs/PRD-v2.md).

### 1. Six Contextual 3D Worlds & Lighting Moods
Every storyboard sits inside a rich, full-world environment matched to the subject (never an empty solid-color void):

| Environment ID | Lighting Mood | Scene Dressing |
| :--- | :--- | :--- |
| `electronics_lab` | `workshop` | Anti-static green soldering mat, bench PSU (`4.20V` LED readout), desk lamp, oscilloscopes & tools |
| `deep_ocean` | `deep-sea` | Abyssal seafloor canyon, volumetric sunbeams, hydrothermal vents, drifting marine snow |
| `ballistics_range` | `golden-hour` | Concrete test bay, ballistic baffles, caution bollards, warm directional rim light |
| `lab_room` | `bunker` | 1946 concrete bunker, tiled floor, swinging overhead lamp, analog meters & safety signage |
| `woodland_diorama` | `daylight` | Layered beveled miniature terrain, low-poly trees, boulders & ambient sunlit dust motes |
| `urban_street` | `night-street` | Asphalt road, sidewalk curbs, warm streetlamps, building facades & nighttime fog |

### 2. Named Sub-Parts & Motion Actions
Define custom topic models via `"type": "compound"` with individually named `"parts"`, then target any sub-part with dot notation (`"battery.topLid"`, `"sub.outerHull"`, `"sub.carbonCore"`):

| Action | Purpose |
| :--- | :--- |
| `opacity_to` | Smooth X-ray transparency (`1.0 → 0.2`) with automatic shadow disable & render-order sorting |
| `heat_shift` | Shifts surface albedo & HDR emissive glow for overheating, stress, or chemical reactions |
| `squash` | Non-uniform 3-axis deformation (`toScaleVec`) for pouch swelling or inward hull collapse |
| `flow` | Drives continuous 3D invisible-force streams (`flow_stream`) |
| `vibrate` / `bob` | High-frequency pressure shudder (with `ramp: true`) or gentle underwater/idle bobbing |
| `pop_in` / `move_to` / `rotate_to` / `scale_to` | Elastic reveals, lid lifts, tearing separators, and mechanical assembly motion |
| `dip_black` / `shake` / `flash` / `glitch` | Editorial twist cuts, impact camera shakes, Cherenkov/thermal flashes, and retro VHS glitches |

### 3. Five Deterministic `flow_stream` Modes
Visualize invisible physical forces cleanly in 3D without non-deterministic particle drift:
- **`arc`** — Stepped 14 Hz electric short-circuit & Cherenkov plasma discharges
- **`boil`** — Rising translucent gas/electrolyte bubbles with sinusoidal wobble
- **`jet`** — Pressurized blowtorch plume transitioning from white-hot core → blazing orange → rising smoke
- **`implode_arrows`** — 360° spherical array of inward-converging hydrostatic pressure vectors
- **`linear`** — Directional energy, airflow, or fluid transport streams

### 4. Live Telemetry & Infographic HUD
- **`gauges`:** Live interpolated readouts (`CELL TEMP 25 → 720 °C`, `HULL PRESSURE 1 → 380 ATM`, `BULLET SPEED 380 → 0 m/s`, `RADIATION 0.2 → 1000 rem`) with configurable `warnAt` / `dangerAt` thresholds and blinking `CRITICAL` alerts.
- **`verdict`:** Elastic tilted **`✗ MYTH`** and **`✓ REALITY`** stamps for curiosity-loop twists.
- **`stepBadge`:** Crisp mechanism progress pills (`STEP 1/4 • INTERNAL LAYERS`).
- **`callouts`:** 3D-projected pointer labels anchored directly to scene coordinates with unit-safe formatting (`20 µm`, `20ms`).

---

## Scene DSL & Surgical Patch Example

<details>
<summary><strong>Click to view a compact v2.0 X-Ray Cutaway beat + Surgical Patch JSON</strong></summary>

### Cutaway Scene Beat (~25 lines of JSON)
```json
{
  "id": "twist_cutaway",
  "duration": 4.6,
  "stepBadge": "STEP 1/4 • INTERNAL LAYERS",
  "verdict": { "type": "reality", "text": "INTERNAL THERMAL RUNAWAY", "from": 0.04, "to": 0.4 },
  "narration": "Inside the casing sits a microscopic separator keeping the cathode and anode apart.",
  "camera": { "pos": [4.1, 3.3, 4.4], "target": [0, 0.45, 0], "zoom": 1.32, "move": "dolly-in" },
  "gauges": [{ "label": "CELL TEMP", "unit": "°C", "fromVal": 28, "toVal": 35, "minVal": 20, "maxVal": 700, "warnAt": 150, "dangerAt": 400 }],
  "callouts": [
    { "text": "CATHODE (+)", "pos": [0.35, 0.75, -0.72], "from": 0.35, "to": 0.96, "color": "#ef4444" },
    { "text": "SEPARATOR (20 µm)", "pos": [-0.35, 0.58, 0], "from": 0.42, "to": 0.96, "color": "#facc15" },
    { "text": "ANODE (-)", "pos": [-0.25, 0.38, 0.72], "from": 0.48, "to": 0.96, "color": "#38bdf8" }
  ],
  "actions": [
    { "target": "battery.topLid", "anim": "move_to", "from": 0.12, "to": 0.6, "fromPos": [0, 0.24, 0], "toPos": [0, 1.28, 0], "ease": "outBack" },
    { "target": "battery.outerShell", "anim": "opacity_to", "from": 0.15, "to": 0.6, "fromOpacity": 1.0, "toOpacity": 0.22 }
  ]
}
```

### Surgical Patch (~40 tokens instead of regenerating the full storyboard)
```json
{
  "ops": [
    { "op": "updateScene", "id": "thermal_runaway", "fields": { "duration": 5.0, "stepBadge": "STEP 3/4 • 700°C RUNAWAY" } },
    { "op": "setMeta", "fields": { "rate": "+12%" } }
  ]
}
```

</details>

---

## Included Demo Storyboards

All 4 built-in demos ship ready-to-play and pass **`QA 10/10`**:

| Storyboard | Beats | World | Default Style | Highlights & Live Telemetry |
| :--- | :---: | :--- | :--- | :--- |
| [`punctured-lithium-battery.json`](storyboards/punctured-lithium-battery.json) | 7 | `electronics_lab` | `blocky-isometric` | Lifted lid, X-ray shell, torn 20 µm separator, `arc` + `boil` + `fire_jet`, `CELL TEMP 25 → 720 °C` |
| [`titan-submarine-implosion.json`](storyboards/titan-submarine-implosion.json) | 6 | `deep_ocean` | `blocky-isometric` | X-ray hull → stressed `carbonCore`, 360° `implode_arrows`, 20ms `squash` collapse, `HULL PRESSURE 1 → 380 ATM` |
| [`bulletproof-vest.json`](storyboards/bulletproof-vest.json) | 5 | `ballistics_range` | `blocky-isometric` | Articulated shooter, deforming 3D Kevlar weave, bullet flattening, `✗ MYTH / ✓ REALITY`, `BULLET SPEED 380 → 0 m/s` |
| [`demon-core.json`](storyboards/demon-core.json) | 5 | `lab_room` | `ps1-vhs` | 1946 bunker, slipping screwdriver, slamming beryllium dome, Geiger needle, Cherenkov `arc`, `RADIATION 0.2 → 1000 rem` |

---

## Quick Start

### Prerequisites
- **Node.js** `18+` (with `npm`)
- **Python** `3.10+` (for free `edge-tts` neural voiceovers)
- Modern Chromium browser (**Chrome** / **Edge**) with WebGL2 enabled

> **No manual FFmpeg installation required** — `ffmpeg-static` bundles the binary automatically during `npm install`.

### Installation & Launch

```bash
# 1. Clone the repository
git clone https://github.com/herjatiaji/tigadimensi.git
cd tigadimensi

# 2. Install Node.js dependencies (includes bundled FFmpeg)
npm install

# 3. Install Python Edge-TTS for neural voiceovers + word-level timestamps
python -m pip install edge-tts

# 4. Start API server (3001) + Web Studio (5173)
npm run dev
```

Open **`http://localhost:5173`** in your browser:
- **Web Studio:** `http://localhost:5173`
- **API Server:** `http://127.0.0.1:3001`

### Typical 60-Second Workflow
1. **Pick a Demo or Generate New:** Choose one of the 4 built-in storyboards, or open the **`AI Gen`** tab and enter any topic (e.g., *"How a Car Airbag Deploys"*).
2. **Pick Style & Language:** Toggle **`Blocky Isometric`** or **`PS1 VHS`** (plus `Clean PS1` / `VHS OSD`) and **`EN`** or **`ID`** voiceover.
3. **Generate Voice:** Click **`Generate Voice`** to synthesize cached neural speech + word-level kinetic subtitles (`en-US-ChristopherNeural`, `en-US-AndrewNeural`, `en-US-GuyNeural`, `en-US-AriaNeural`, `id-ID-ArdiNeural`, `id-ID-GadisNeural`).
4. **Export MP4:** Select `720×1280` or `1080×1920` and click **`Export MP4`**. Frames stream directly from WebGL + 2D HUD canvas into FFmpeg (`H.264 CRF 22 + AAC 192k`, typically **~5 MB** per 30-second Short) and save to `exports/`.

---

## AI Providers & Configuration

Generate full storyboards or apply ~80%-cheaper **Surgical Patches** directly in the **`AI Gen`** tab:

| Provider | Cost / Tokens | Setup |
| :--- | :---: | :--- |
| **Offline Compound Synth** | Free · **0 tokens** | Built-in — works out of the box with zero API keys |
| **Ollama (Local LLM)** | Free · 100% local | Run `ollama serve` (e.g., `qwen2.5:7b`) and select **Ollama Local** |
| **Google Gemini API** | Low (~2–3k tok/video) | Set `GEMINI_API_KEY` env var or paste key in Studio UI |
| **OpenAI-Compatible** | Low (~2–3k tok/video) | Works with OpenAI, OpenRouter, Groq, or LM Studio (`OPENAI_API_KEY` + Base URL) |
| **Copy Compact Prompt** | Free via any web chat | Click the **`Prompt`** tab (~900 tokens), paste into any AI chat, and drop JSON into **`Scene JSON`** |

---

## Custom Blender `.glb` Assets

Want hero meshes modeled in Blender alongside procedural low-poly stages? Drop any `.glb` file into `public/models/` and reference it in your storyboard:

```json
{
  "id": "custom_engine",
  "type": "glb_model",
  "pos": [0, 0.5, 0],
  "scale": 1.2,
  "props": { "url": "/models/jet-turbine.glb" }
}
```

Imported `.glb` models automatically receive PS1 vertex-snapping shaders, shadows, and full camera/action timeline support.

---

## REST API Reference

<details>
<summary><strong>Click to expand Express backend endpoints (<code>http://127.0.0.1:3001</code>)</strong></summary>

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health & bundled FFmpeg binary status |
| `GET` | `/api/projects` | List all JSON storyboards from `storyboards/` |
| `POST` | `/api/projects/:id` | Save or update a storyboard JSON file |
| `GET` | `/api/prompt-spec` | Return the compact 2-Stage Director prompt spec & token estimate |
| `POST` | `/api/generate` | Generate a new storyboard (Offline Synth or 2-Stage LLM Pipeline) |
| `POST` | `/api/patch` | Apply a Surgical JSON Patch (direct JSON ops or natural-language LLM edit) |
| `POST` | `/api/tts` | Synthesize scene voiceovers via Python `edge-tts` with SHA-256 disk caching |
| `POST` | `/api/export/start` | Spawn streaming FFmpeg MP4 job with mixed offline SFX + TTS WAV track |
| `POST` | `/api/export/frame/:jobId` | Stream raw JPEG video frame bytes into FFmpeg stdin |
| `POST` | `/api/export/finish/:jobId` | Finalize MP4 container and return download URL |
| `POST` | `/api/export/cancel/:jobId` | Abort an active export job and clean up temp files |
| `GET` | `/api/exports` | List rendered MP4 files saved in `exports/` |

</details>

---

## Project Structure

```text
tigadimensi/
├── server/
│   ├── index.js                # Express API: projects, Edge-TTS, 2-stage AI gen/patch, FFmpeg streaming
│   ├── promptEngine.js         # Stage 1 & Stage 2 prompts, Offline Compound Synth, multi-LLM client
│   └── tts_worker.py           # Python Edge-TTS worker with WordBoundary timestamps & SHA-256 cache
├── src/
│   ├── App.jsx                 # 3-column Web Studio UI (Beat List, 9:16 Viewport, AI Gen / JSON / Prompt)
│   ├── styles.css              # Studio dark workspace styling
│   └── engine/
│       ├── TigadimensiEngine.js # Deterministic dual-camera, PMREM IBL, HDR Three.js & sub-part action engine
│       ├── environments.js     # 6 full contextual 3D worlds + lighting mood presets
│       ├── entities.js         # Procedural rigs, named compound sub-part builder & 5-mode flow_stream
│       ├── ps1Shaders.js       # PS1 vertex-snap shader patch, Clean PS1 bloom & isometric Tilt-Shift/Bloom
│       ├── overlayRenderer.js  # Kinetic subtitles, 3D callouts, telemetry gauges, verdict stamps & VHS OSD
│       ├── sfxEngine.js        # Deterministic Web Audio SFX synth, offline mixer & WAV encoder
│       ├── storyboardQA.js     # Zero-token QA Gate v2 linter, token meter & Surgical JSON Patch applier
│       └── easing.js           # Easing functions & seeded deterministic PRNG
├── storyboards/                # 4 curated v2.0 JSON storyboards (QA 10/10)
├── docs/                       # PRD v2.0 & visual showcase screenshots
└── exports/                    # Rendered 9:16 MP4 videos (gitignored)
```

---

## License

Released under the **MIT License**. Built for creators and developers exploring fast, local, deterministic 3D storytelling.
