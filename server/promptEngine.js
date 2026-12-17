/**
 * Ultra-Compact Reverse-Engineered 3D Storyboard Prompt Engine (~460 input tokens!)
 * Combines the best techniques from:
 *  1. VG31OP/zack-d-3d-explainer-generator  -> Curiosity-Loop formula + Dip-to-Black twist
 *  2. Anil-matcha/zack-d-films-ai-video     -> 2-4s beat cadence + Wide -> Macro Cutaway alternation
 *  3. matinsizen/ai-3d-animator-skill       -> Non-linear easing, anticipation/settle, SFX sync rules
 *  4. akhaliq/qwen35-3d-coder-studio (HF)   -> Budget-aware compact procedural assembly + Surgical Patch Mode
 */

export function buildDirectorSystemPrompt({ style = 'blocky-isometric', language = 'en' } = {}) {
  const langLabel = language === 'id' ? 'Bahasa Indonesia (conversational, punchy Shorts narration)' : 'English (concise, punchy Shorts narration)';
  const styleNote =
    style === 'ps1-vhs'
      ? 'Style "ps1-vhs": moody dark late-90s low-res PS1 atmosphere, perspective camera (add ps1Pos/ps1Target), warm practical lights + emissive accents.'
      : 'Style "blocky-isometric": beveled low-poly miniature isometric diorama, orthographic camera (pos around [5,4.5,5]), clean vibrant colors + glowing accents.';

  return `You are a viral 3D Explainer Shorts Director outputting compact JSON for Tigadimensi.
Return ONLY valid raw JSON (no markdown, no explanation).

STYLE: ${styleNote}
LANGUAGE: ${langLabel} (also include narration_en if writing Indonesian).

CURIOSITY-LOOP FORMULA (5 beats, 3.5-5.0s each):
1. hook: Start IN MEDIA RES with a shocking visual action or curiosity question. Never "Once upon a time / Pada suatu hari".
2. misconception: What people wrongly assume.
3. twist_cutaway: "But in reality..." + dip_black at start/end of beat 2->3 + switch to macro/internal cutaway view!
4. mechanism: Explain exact physical/biological chain reaction using moving 3D parts, arrows, shockwaves, particles.
5. payoff: Memorable resolution & visual punchline.

ANTI-AMATEUR 3D RULES:
- Never repeat the same camera.move twice in a row (alternate: slow-zoom-in, pan-right, dolly-in, orbit-left, orbit-right, slow-zoom-out).
- Every beat MUST have >= 1 SFX cue and >= 2 timed actions (from/to in 0.0..1.0).
- Use non-linear easings (outCubic, outBack, inOutCubic, outExpo) — avoid plain linear except flying projectiles.
- Build ANY custom topic object cleanly using type "compound" with 3-8 compact parts!

ENTITY TYPES:
- CONTEXTUAL ENVIRONMENTS (ALWAYS pick the 1 environment that matches the topic — never leave an empty void!):
  ballistics_range (tactical shooting range, sandbags, trees, hazard wall)
  electronics_lab (sunlit workshop desk, green ESD mat, 4.2V power supply, multimeter, desk lamp)
  lab_room (1946 physics bunker, chalkboard, oscilloscope, neutron bricks, radiation sign)
  deep_ocean (seabed ridges, underwater god-rays, deep blue abyss)
  woodland_diorama (sunlit timber deck, glowing cabin window, pine forest clearing)
  urban_street (late-night backstreet alley, pink neon sign, sodium streetlamp, vending machine)
  diorama_stage (fallback modular plinth)
- CHARACTERS & PROPS: blocky_human (props: shirt, pants, vest, labCoat, glasses), cubic_tree, pistol, bullet, kevlar_weave, demon_core, geiger_counter, shockwave, arrow_3d, particles, box, cylinder, sphere, cone
- compound: { id, type:"compound", pos:[x,y,z], props:{ parts:[ { shape:"box"|"cylinder"|"sphere"|"cone", pos:[x,y,z], rot:[rx,ry,rz], size:[w,h,d], color:"#hex", emissive:"#hex", emissiveIntensity:0..3 } ] } }

ENVIRONMENT MOODS ("environment.mood"): golden-hour | workshop | daylight | bunker | deep-sea | night-street.

ACTIONS (from/to 0..1): show, hide, pop_in, move_to(fromPos,toPos), rotate_to(fromRot,toRot), scale_to(fromScale,toScale), pose(idle|aim|recoil|hold_screwdriver|slip_panic|shield_eyes|present), pulse, burst, shake(strength), glitch(strength), flash(strength,color), dip_black.
SFX: whoosh, pop, snap, gunshot, impact, metallic_clink, geiger, blue_flash, tension_drone.

JSON SHAPE:
{"id":"slug","title":"...","title_en":"...","style":"${style}","language":"${language}","fps":30,"vhsDate":"MAY 21 1997","vhsTapeLabel":"ARCHIVE #01","environment":{"mood":"golden-hour"},"entities":[{"id":"env","type":"ballistics_range","pos":[0,0,0]},...],"scenes":[{"id":"hook","duration":4.2,"narration":"...","narration_en":"...","camera":{"pos":[5.8,4.8,6],"target":[0,1.2,0],"ps1Pos":[2.4,2.1,4.2],"ps1Target":[0,1.2,0],"zoom":0.85,"move":"slow-zoom-in"},"show":[],"hide":[],"sfx":[{"at":0.1,"type":"whoosh","volume":0.5}],"callouts":[{"text":"LABEL","pos":[0,2.2,0],"from":0.15,"to":0.95,"color":"#38bdf8"}],"actions":[...]}]}`;
}

/**
 * Surgical Patch Prompt (inspired by Qwen3.5-3D-Coder Patch Mode)
 * Sends ONLY a compressed skeleton of the existing storyboard + edit request -> ~150-300 output tokens!
 */
export function buildSurgicalPatchPrompt(storyboard, instruction) {
  const skeleton = {
    id: storyboard.id,
    title: storyboard.title,
    style: storyboard.style,
    entities: (storyboard.entities || []).map((e) => ({ id: e.id, type: e.type, pos: e.pos })),
    scenes: (storyboard.scenes || []).map((s) => ({
      id: s.id,
      narration: s.narration,
      camera: s.camera,
      sfx: s.sfx,
      callouts: s.callouts,
      actionsCount: (s.actions || []).length,
    })),
  };

  return {
    system: `You edit Tigadimensi storyboards using MINIMAL surgical JSON patches. Never reprint the full file!
Return ONLY valid JSON: {"ops":[ ... ]}
Allowed ops:
- {"op":"setMeta","fields":{"title?","style?","vhsDate?","environment?"}}
- {"op":"upsertEntity","entity":{"id","type","pos","rot?","scale?","props?"}}
- {"op":"removeEntity","id":"..."}
- {"op":"patchScene","id":"scene_id","fields":{"narration?","narration_en?","camera?","sfx?","callouts?","actions?","show?","hide?"}}
- {"op":"addScene","scene":{...},"index":0}
- {"op":"removeScene","id":"scene_id"}`,
    user: `CURRENT SKELETON:\n${JSON.stringify(skeleton)}\n\nREQUESTED EDIT:\n${instruction}\n\nReturn ONLY minimal {"ops":[...]} JSON.`,
  };
}

export function cleanJsonResponse(raw) {
  let text = (raw || '').trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    text = text.slice(start, end + 1);
  }
  return JSON.parse(text);
}

/**
 * Calls local Ollama, Google Gemini, or any OpenAI-compatible endpoint (OpenRouter/Groq/LM Studio).
 */
export async function callLLM({ provider = 'ollama', model, apiKey, baseUrl, system, user }) {
  if (provider === 'ollama') {
    const host = (baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
    const mdl = model || process.env.OLLAMA_MODEL || 'qwen2.5:7b';
    const resp = await fetch(`${host}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: mdl,
        stream: false,
        format: 'json',
        options: { temperature: 0.6 },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!resp.ok) {
      throw new Error(`Ollama error ${resp.status}: ${await resp.text()}`);
    }
    const data = await resp.json();
    const content = data?.message?.content || '';
    return {
      json: cleanJsonResponse(content),
      usage: {
        inputTokens: data?.prompt_eval_count || Math.ceil((system.length + user.length) / 3.7),
        outputTokens: data?.eval_count || Math.ceil(content.length / 3.7),
      },
      provider: `Ollama (${mdl})`,
    };
  }

  if (provider === 'gemini') {
    const key = (apiKey || process.env.GEMINI_API_KEY || '').trim();
    if (!key) throw new Error('Gemini API key is not configured.');
    const mdl = model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(key)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0.65,
          responseMimeType: 'application/json',
        },
      }),
    });
    if (!resp.ok) {
      throw new Error(`Gemini error ${resp.status}: ${await resp.text()}`);
    }
    const data = await resp.json();
    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const meta = data?.usageMetadata || {};
    return {
      json: cleanJsonResponse(content),
      usage: {
        inputTokens: meta.promptTokenCount || Math.ceil((system.length + user.length) / 3.7),
        outputTokens: meta.candidatesTokenCount || Math.ceil(content.length / 3.7),
      },
      provider: `Gemini (${mdl})`,
    };
  }

  if (provider === 'openai') {
    const key = (apiKey || process.env.OPENAI_API_KEY || '').trim();
    const host = (baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const mdl = model || 'gpt-4o-mini';
    const headers = { 'Content-Type': 'application/json' };
    if (key) headers.Authorization = `Bearer ${key}`;
    const resp = await fetch(`${host}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: mdl,
        temperature: 0.65,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!resp.ok) {
      throw new Error(`OpenAI-compatible error ${resp.status}: ${await resp.text()}`);
    }
    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content || '';
    const u = data?.usage || {};
    return {
      json: cleanJsonResponse(content),
      usage: {
        inputTokens: u.prompt_tokens || Math.ceil((system.length + user.length) / 3.7),
        outputTokens: u.completion_tokens || Math.ceil(content.length / 3.7),
      },
      provider: `OpenAI-API (${mdl})`,
    };
  }

  throw new Error(`Unknown provider: ${provider}`);
}

/**
 * Zero-API Built-In Smart Storyboard Synthesizer (works 100% offline with 0 LLM tokens!)
 * Uses our new `compound` procedural beveled-3D parts so users can test instant topic generation
 * even without Ollama or any API key configured.
 */
export function buildOfflineCuriosityStoryboard({ topic, style = 'blocky-isometric', language = 'en' }) {
  const cleanTopic = (topic || 'Punctured Lithium Battery').trim();
  const slug = cleanTopic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28) || 'custom-topic';

  const isEn = language === 'en';
  const tLower = cleanTopic.toLowerCase();

  // Rich built-in compound assembly for battery / thermal runaway, or universal mechanical cutaway!
  const isBattery = /baterai|battery|lithium|paku|hp|phone|meledak|explode|circuit|chip|charger/.test(tLower);
  const isSub = /kapal selam|submarine|implos|titan|laut|ocean|deep|sea|water/.test(tLower);
  const isStreet = /street|alley|city|night|car|police|crime|mystery|urban/.test(tLower);
  const isLab = /nuclear|radiation|lab|experiment|chemical|acid|bunker|reactor/.test(tLower);
  const isRange = /gun|bullet|vest|armor|tank|bomb|missile|blast/.test(tLower);

  const envType = isBattery
    ? 'electronics_lab'
    : isSub
      ? 'deep_ocean'
      : isStreet
        ? 'urban_street'
        : isLab
          ? 'lab_room'
          : isRange
            ? 'ballistics_range'
            : 'woodland_diorama';

  const envMood = isBattery
    ? 'workshop'
    : isSub
      ? 'deep-sea'
      : isStreet
        ? 'night-street'
        : isLab
          ? 'bunker'
          : 'golden-hour';

  const heroCompound = isBattery
    ? {
        id: 'subject',
        type: 'compound',
        pos: [0, 0.22, 0],
        props: {
          parts: [
            { shape: 'box', pos: [0, 0, 0], size: [1.5, 0.32, 2.3], color: '#334155', metalness: 0.5 },
            { shape: 'box', pos: [0, 0.02, 0], size: [1.3, 0.22, 2.05], color: '#1e293b' },
            { shape: 'box', pos: [0, 0.08, -0.45], size: [1.15, 0.07, 0.75], color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.35 },
            { shape: 'box', pos: [0, 0.08, 0.45], size: [1.15, 0.07, 0.75], color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.35 },
            { shape: 'box', pos: [0, 0.14, 0], size: [1.22, 0.03, 0.16], color: '#facc15', emissive: '#facc15', emissiveIntensity: 0.6 },
          ],
        },
      }
    : isSub
      ? {
          id: 'subject',
          type: 'compound',
          pos: [0, 1.35, 0],
          props: {
            parts: [
              { shape: 'cylinder', pos: [0, 0, 0], rot: [0, 0, 1.57], size: [0.52, 2.5, 0.52], color: '#cbd5e1', metalness: 0.45 },
              { shape: 'sphere', pos: [1.25, 0, 0], size: [0.52, 0.52, 0.52], color: '#94a3b8', metalness: 0.55 },
              { shape: 'sphere', pos: [1.58, 0, 0], size: [0.22, 0.22, 0.22], color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.4 },
              { shape: 'box', pos: [-1.15, 0.35, 0], size: [0.6, 0.42, 0.12], color: '#f97316' },
              { shape: 'box', pos: [0, -0.58, 0.38], size: [2.1, 0.1, 0.14], color: '#475569' },
              { shape: 'box', pos: [0, -0.58, -0.38], size: [2.1, 0.1, 0.14], color: '#475569' },
            ],
          },
        }
      : {
          id: 'subject',
          type: 'compound',
          pos: [0, 1.2, 0],
          props: {
            parts: [
              { shape: 'box', pos: [0, 0, 0], size: [1.6, 1.0, 1.2], color: '#334155', metalness: 0.35 },
              { shape: 'cylinder', pos: [0, 0.1, 0], size: [0.42, 1.1, 0.42], color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.1 },
              { shape: 'box', pos: [0, 0.62, 0], size: [0.9, 0.16, 0.9], color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.45 },
            ],
          },
        };

  const triggerProp = isBattery
    ? {
        id: 'trigger',
        type: 'compound',
        pos: [0, 2.15, 0],
        props: {
          parts: [
            { shape: 'cylinder', pos: [0, 0, 0], size: [0.065, 1.2, 0.065], color: '#475569', metalness: 0.85 },
            { shape: 'cylinder', pos: [0, 0.62, 0], size: [0.19, 0.08, 0.19], color: '#334155', metalness: 0.85 },
            { shape: 'cone', pos: [0, -0.72, 0], rot: [3.14, 0, 0], size: [0.065, 0.26, 0.065], color: '#64748b', metalness: 0.9 },
          ],
        },
      }
    : {
        id: 'trigger',
        type: 'arrow_3d',
        pos: [-2.4, 1.35, 0],
        props: { color: '#ef4444' },
      };

  const titleId = cleanTopic.length > 36 ? cleanTopic.slice(0, 36) : cleanTopic;

  return {
    id: slug,
    title: titleId,
    title_en: titleId,
    style,
    language,
    voice_id: 'id-ID-ArdiNeural',
    voice_en: 'en-US-ChristopherNeural',
    rate: '+8%',
    fps: 30,
    vhsDate: 'DEC 17 1997',
    vhsTapeLabel: 'CASE #099',
    environment: {
      mood: envMood,
    },
    entities: [
      { id: 'stage', type: envType, pos: [0, 0, 0] },
      heroCompound,
      triggerProp,
      { id: 'wave', type: 'shockwave', pos: [0, 1.25, 0], rot: [1.57, 0, 0], props: { color: '#f97316', maxScale: 4.5 }, visible: false },
      { id: 'sparks', type: 'particles', pos: [0, 1.35, 0], props: { count: 30, color: '#fbbf24', gravity: -2.8, seed: 88 }, visible: false },
      { id: 'arrow_1', type: 'arrow_3d', pos: [0, 2.0, 0], rot: [0, 0, 1.57], props: { color: '#38bdf8' }, visible: false },
    ],
    scenes: [
      {
        id: 'hook',
        duration: 4.2,
        narration: isEn
          ? `What actually happens in ${cleanTopic}? Most people have no idea how fast it turns catastrophic.`
          : `Apa yang sebenarnya terjadi pada ${cleanTopic}? Kebanyakan orang salah mengira penyebab utamanya.`,
        narration_en: `What actually happens in ${cleanTopic}? Most people get the real mechanism completely wrong.`,
        camera: { pos: [5.6, 4.8, 5.8], target: [0, 1.2, 0], ps1Pos: [2.5, 2.2, 4.2], ps1Target: [0, 1.2, 0], zoom: 0.9, move: 'slow-zoom-in' },
        sfx: [{ at: 0.08, type: 'whoosh', volume: 0.5 }],
        callouts: [{ text: isSub ? 'PRESSURE HULL' : isBattery ? 'LITHIUM-ION CELL' : 'CORE MECHANISM', pos: [0, 2.4, 0], from: 0.15, to: 0.95, color: '#38bdf8' }],
        actions: [
          { target: 'subject', anim: 'pop_in', from: 0, to: 0.35 },
          { target: 'trigger', anim: 'pop_in', from: 0.35, to: 0.65 },
        ],
      },
      {
        id: 'misconception',
        duration: 4.2,
        narration: isEn
          ? 'People assume it is just a simple surface failure from the outside.'
          : 'Banyak orang mengira kerusakannya cuma berasal dari benturan luar biasa.',
        narration_en: 'People assume it is just a simple external failure.',
        camera: { pos: [4.6, 3.8, 5.2], target: [0, 1.3, 0], ps1Pos: [1.8, 2.0, 3.2], ps1Target: [0, 1.25, 0], zoom: 1.12, move: 'orbit-left' },
        sfx: [{ at: 0.12, type: 'tension_drone', volume: 0.45 }],
        callouts: [{ text: 'PRESSURE POINT', pos: [0, 2.15, 0], from: 0.2, to: 0.9, color: '#facc15' }],
        actions: [
          { target: 'trigger', anim: 'move_to', from: 0.1, to: 0.85, fromPos: triggerProp.pos, toPos: isBattery ? [0, 1.1, 0] : [-1.25, 1.35, 0], ease: 'inOutCubic' },
          { anim: 'dip_black', from: 0.88, to: 1.0 },
        ],
      },
      {
        id: 'twist_impact',
        duration: 4.6,
        narration: isEn
          ? 'But in reality, the instant the inner barrier breaks, a violent chain reaction erupts inside!'
          : 'Padahal nyatanya, begitu lapisan pelindung dalamnya robek, reaksi berantai ekstrem langsung meledak dari dalam!',
        narration_en: 'But in reality, the instant the inner barrier fails, a violent chain reaction erupts!',
        show: ['wave', 'sparks'],
        camera: { pos: [4.2, 3.4, 4.6], target: [0, 1.25, 0], ps1Pos: [1.7, 1.85, 2.9], ps1Target: [0, 1.25, 0], zoom: 1.28, move: 'dolly-in' },
        sfx: [
          { at: 0.15, type: 'impact', volume: 0.85 },
          { at: 0.25, type: 'blue_flash', volume: 0.55 },
        ],
        callouts: [{ text: 'CHAIN REACTION!', pos: [0, 2.35, 0], from: 0.18, to: 0.95, color: '#ef4444' }],
        actions: [
          { target: 'trigger', anim: 'move_to', from: 0, to: 0.22, fromPos: isBattery ? [0, 1.1, 0] : [-1.25, 1.35, 0], toPos: isBattery ? [0, 0.52, 0] : [-0.4, 1.35, 0], ease: 'outExpo' },
          { target: 'wave', anim: 'pulse', from: 0.18, to: 0.92 },
          { target: 'sparks', anim: 'burst', from: 0.18, to: 0.9 },
          { anim: 'shake', from: 0.18, to: 0.55, strength: 0.28 },
          { anim: 'flash', from: 0.18, to: 0.45, strength: 0.38, color: '#ff8833' },
          { anim: 'glitch', from: 0.18, to: 0.6, strength: 0.7 },
        ],
      },
      {
        id: 'payoff',
        duration: 4.4,
        narration: isEn
          ? 'All that trapped energy releases in milliseconds, leaving almost zero time to react.'
          : 'Seluruh energi terperangkap itu lepas dalam hitungan milidetik, nyaris tanpa memberi waktu untuk bereaksi.',
        narration_en: 'All that trapped energy releases in milliseconds, leaving zero time to react.',
        show: ['arrow_1'],
        camera: { pos: [5.8, 5.0, 6.0], target: [0, 1.2, 0], ps1Pos: [2.8, 2.5, 4.6], ps1Target: [0, 1.2, 0], zoom: 0.88, move: 'slow-zoom-out' },
        sfx: [
          { at: 0.08, type: 'snap', volume: 0.5 },
          { at: 0.3, type: 'pop', volume: 0.45 },
        ],
        callouts: [{ text: 'ENERGY RELEASED', pos: [0, 2.6, 0], from: 0.2, to: 0.96, color: '#22c55e' }],
        actions: [
          { target: 'subject', anim: 'scale_to', from: 0, to: 0.45, fromScale: 1, toScale: isSub ? 0.55 : 1.15, ease: 'outBack' },
          { target: 'arrow_1', anim: 'pop_in', from: 0.2, to: 0.5 },
        ],
      },
    ],
  };
}
