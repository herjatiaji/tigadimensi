# Tigadimensi — Local Low-Poly 3D Shorts Studio

**Tigadimensi** is a **100% local, token-efficient 3D animation Shorts generator** powered by **Three.js (WebGL)**, **Edge-TTS** (free neural voiceover with word-level timestamps), **Web Audio procedural SFX**, and **FFmpeg** MP4 rendering.

Switch live between **two signature low-poly art styles** using the exact same compact JSON storyboard format:

1. **`blocky-isometric` (Blocky Isometric Diorama)** — Micro-beveled cubes (`RoundedBoxGeometry`), slender miniature figurines with articulated limbs, handcrafted staggered diorama tiles, floating sunlit dust motes, warm key light vs. cool shadow fill, **Emissive Bloom**, and **Tilt-Shift Miniature Depth of Field**.
2. **`ps1-vhs` (Retro PS1 / VHS)** — True low-resolution un-antialiased `216×384` nearest-neighbor pixel rendering, smooth emissive bloom over chunky aliased silhouettes, lifted charcoal-vintage shadows, plus a 1-click toggle for classic **VHS Camcorder OSD & CRT scanlines**.

---

## Visual Showcase

| Ballistics Range (Blocky Iso) | Kevlar Cutaway + HDR Bloom | 1946 Physics Bunker (Clean PS1) | Electronics Lab (`compound` 3D) | Deep Ocean Abyss (`deep_ocean`) |
| :---: | :---: | :---: | :---: | :---: |
| ![Ballistics Range](docs/demo-blocky-isometric.png) | ![Kevlar Weave Cutaway](docs/demo-kevlar-cutaway.png) | ![Demon Core Clean PS1](docs/demo-ps1-demon-core.png) | ![Electronics Lab Workbench](docs/demo-ai-compound.png) | ![Deep Ocean Abyss](docs/demo-deep-ocean.png) |

---

## Key Features

- **Dual 3D Art Styles in One Click:** Instantly toggle any storyboard between `Blocky Isometric` and `PS1 VHS` (with optional `Clean PS1` ↔ `VHS OSD` toggle), backed by **HDR HalfFloat rendering, ACES Filmic tone mapping, sRGB gamma correction, and procedural PMREM Studio IBL reflections**.
- **6 Built-In Contextual 3D Environments:** Every video automatically sets a grounded, full-world environment matched to the topic (never a blank void) — `ballistics_range`, `lab_room`, `electronics_lab`, `deep_ocean`, `woodland_diorama`, and `urban_street` — paired with 6 atmospheric lighting moods (`golden-hour`, `workshop`, `daylight`, `bunker`, `deep-sea`, `night-street`).
- **Ultra Token-Efficient JSON Scene DSL (~3.6×–8× fewer tokens than raw Three.js / Blender codegen):**
  - Instead of asking an LLM to write 400+ lines of fragile Three.js or Blender Python (`bpy`) code per video, every 3D Short is defined by a compact declarative JSON storyboard (`~1,300–2,000` tokens total).
  - Includes a **`compound`** entity builder so an LLM can assemble *any* custom low-poly topic object (lithium battery, submarine, organ, engine, rocket) from micro-beveled parts in a few JSON lines.
- **Built-In Reverse-Engineered AI Director (`AI Gen` Tab):**
  - **Curiosity-Loop 5-Beat Formula:** `Hook (in media res) → Misconception → "But" Twist + Dip-to-Black → Macro Cutaway → Payoff`.
  - **Multi-Provider Support:** Works with **Offline Compound Synth (0 tokens)**, **Local Ollama (free)**, **Google Gemini API**, **OpenAI-compatible APIs** (OpenRouter / Groq / LM Studio), or **Copy Compact Prompt (~770 tokens)** to use in any AI chat.
  - **Surgical Patch Mode + Undo Receipt:** Apply targeted revisions via minimal `{"ops":[...]}` patches (~20–250 tokens — saving ~80% tokens per edit) with 1-click **Undo**.
  - **Zero-Token QA Gate & Token Meter:** Automatically audits hook strength, camera variety, SFX sync, easing polish, and entity targets before rendering.
- **Bilingual Neural Voiceover & Procedural SFX:**
  - Free Microsoft Neural voices via Python **`edge-tts`** (Indonesian `id-ID-ArdiNeural` / `id-ID-GadisNeural` & English `en-US-ChristopherNeural` / `en-US-AndrewNeural` / `en-US-GuyNeural` / `en-US-AriaNeural`) with automatic disk caching and **word-level timestamps** driving dynamic kinetic subtitles.
  - Built-in deterministic **Web Audio SFX synthesizer** (`whoosh`, `pop`, `snap`, `gunshot`, `impact`, `metallic_clink`, `geiger`, `blue_flash`, `tension_drone`) mixed offline with optional VHS lo-fi tape EQ & hiss.
- **Hardware-Accelerated Local MP4 Export (9:16 Vertical Shorts):**
  - Renders deterministic frame-by-frame WebGL + 2D HUD/subtitle composites on your local GPU (tested on RTX 3050 Laptop 4 GB VRAM) and streams frames directly into bundled **`ffmpeg-static`** (`H.264 CRF 22 + AAC 192k`, ~5 MB per 30s Short).
- **Blender `.glb` Extensibility:** Drop custom low-poly `.glb` assets from Blender into `public/models/` and reference them with `"type": "glb_model"`.

---

## Token Efficiency Comparison

| Approach | Tokens per New 30s Video | Tokens per Edit / Tweak | Syntax / Runtime Crash Risk |
| :--- | :---: | :---: | :---: |
| Raw Blender `bpy` / Three.js Codegen | ~5,500 – 15,000 | ~3,000 – 8,000 | High |
| **Tigadimensi (Scene DSL JSON)** | **~1,300 – 2,000** | **~20 – 250 (Surgical Patch)** | **Zero (validated deterministic engine)** |

---

## Tech Stack

- **Frontend / 3D Engine:** React 18, Vite 6, Three.js (`RoundedBoxGeometry`, custom GLSL PS1 vertex-snapping, `createCubicPostScene` Bloom + Tilt-Shift DoF, `createVhsPostScene` low-res aliased pixelation + smooth bloom), Web Audio API (`OfflineAudioContext`)
- **Backend / Export Pipeline:** Node.js + Express, `ffmpeg-static` (zero manual FFmpeg install), Python `edge-tts`

---

## Quick Start

### Prerequisites
- **Node.js** 18+ (with `npm`)
- **Python** 3.10+ (for free `edge-tts` neural voiceover)

### Installation

```bash
git clone https://github.com/herjatiaji/tigadimensi.git
cd tigadimensi

# 1. Install Node.js dependencies (includes bundled FFmpeg via ffmpeg-static)
npm install

# 2. Install Python Edge-TTS for free neural voiceovers + word timestamps
python -m pip install edge-tts
```

### Run Tigadimensi Locally

```bash
npm run dev
```

Open **`http://localhost:5173`** in Chrome or Edge:
- **API Server:** `http://127.0.0.1:3001`
- **Web Studio:** `http://localhost:5173`

---

## Included Demo Storyboards

1. **`storyboards/bulletproof-vest.json`** (*How a Bulletproof Vest Works*) — Showcases **Blocky Isometric** style with an interactive deforming 3D Kevlar aramid weave cutaway, bullet flattening, kinetic energy heatwaves, and 3D force arrows.
2. **`storyboards/demon-core.json`** (*The Demon Core Incident (1946)*) — Showcases **Retro PS1 / VHS** style inside a 1946 Los Alamos bunker with swinging lamp, articulated scientist, slipping flathead screwdriver, slamming beryllium hemisphere, Geiger counter, and supercritical Cherenkov blue flash.
3. **`storyboards/punctured-lithium-battery.json`** (*Punctured Lithium Battery*) — Generated via the built-in **`compound`** procedural 3D entity synth (lithium battery pouch + piercing nail + thermal runaway chain reaction).

---

## Project Structure

```text
tigadimensi/
├── server/
│   ├── index.js              # Express API: projects, Edge-TTS, AI generate/patch, streaming FFmpeg export
│   ├── promptEngine.js       # Compact Curiosity-Loop prompt, Surgical Patch & multi-LLM client
│   └── tts_worker.py         # Python Edge-TTS synthesizer with WordBoundary timestamps & SHA-256 caching
├── src/
│   ├── App.jsx               # 3-column Web Studio UI (Beats, 9:16 Viewport, AI Gen / JSON / Prompt)
│   ├── styles.css            # Studio dark UI theme
│   └── engine/
│       ├── TigadimensiEngine.js # Deterministic dual-camera, PMREM IBL & HDR Three.js rendering engine
│       ├── environments.js   # 6 rich contextual 3D worlds (range, bunker, electronics lab, abyss, woodland, street)
│       ├── entities.js       # Procedural low-poly models, articulated rigs & compound part builder
│       ├── ps1Shaders.js     # PS1 vertex-snap patch, Clean PS1 bloom pass & isometric Tilt-Shift/Bloom
│       ├── overlayRenderer.js# 9:16 kinetic word-by-word subtitles, 3D-projected callouts & VHS OSD
│       ├── sfxEngine.js      # Procedural Web Audio SFX synth, offline mixer & WAV encoder
│       ├── storyboardQA.js   # Zero-token QA Gate linter, token estimator & Surgical JSON Patch applier
│       └── easing.js         # Easing library & seeded deterministic PRNG
├── storyboards/              # Declarative low-token JSON storyboards
├── exports/                  # Rendered MP4 outputs (gitignored)
└── docs/                     # Preview screenshots
```

---

## Optional LLM Configuration

You can generate new storyboards directly in the **`AI Gen`** tab using:
- **Offline Compound Synth** — Works out-of-the-box with 0 tokens / no API key.
- **Ollama (100% Free Local)** — Run `ollama serve` (e.g. `qwen2.5:7b`) and select **Ollama Local**.
- **Google Gemini / OpenAI-Compatible** — Set `GEMINI_API_KEY` or `OPENAI_API_KEY` in your environment, or enter it directly in the Studio UI.
- **Copy Compact Prompt** — Click the **`Prompt`** tab to copy the compact spec, paste into any LLM chat, and drop the resulting JSON or surgical patch right into the Studio.

---

## License

MIT
