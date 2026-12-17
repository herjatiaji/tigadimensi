/**
 * Tigadimensi v2 — 2-Stage AI Director Prompt Pipeline & Surgical Patch Engine
 *
 * Stage 1 (Science & Story Architect, ~320 tok):
 *   Designs a genuinely informative 6-7 beat Curiosity-Loop mechanism script with real physical
 *   numbers, myth vs. reality contrast, and explicit internal layers & invisible forces.
 *
 * Stage 2 (3D Cutaway & Motion Choreographer, ~950 tok):
 *   Compiles Stage 1's blueprint into a richly animated Tigadimensi JSON storyboard using:
 *   - 6 contextual 3D environments (never blank voids)
 *   - Multi-part named `compound` assemblies with dot-notation sub-part animation ("entity.partName")
 *   - 5-mode `flow_stream` invisible-force visualizers (arc, boil, jet, implode_arrows, linear)
 *   - `opacity_to` X-ray cutaway, `heat_shift` HDR thermal glow, `squash` deformation, `vibrate`, `bob`
 *   - Live animated telemetry `gauges`, `verdict` stamps (✗ MYTH / ✓ REALITY), and `stepBadge` pills
 */

export function buildStage1ScriptPrompt({ language = 'en' } = {}) {
  const langNote =
    language === 'id'
      ? 'Write punchy conversational Bahasa Indonesia narration (plus concise English translation).'
      : 'Write punchy, deadpan informative English Shorts narration.';

  return `You are a viral 3D Science & Mechanism Explainer Script Architect.
Return ONLY valid raw JSON (no markdown).
LANGUAGE: ${langNote}

Create a 6-to-7 beat educational breakdown that ACTUALLY TEACHES the hidden physical/chemical/biological mechanism with REAL numbers:
1. hook (3.5-4.5s): Start in media res with a visceral question or visual tension.
2. myth (3.5-4.5s): State the common misconception ("Most people assume...") + short mythStamp (<= 4 words).
3. twist_cutaway (4-5s): "But in reality..." + realityStamp (<= 4 words) + reveal internal layers via X-ray/exploded cutaway.
4. step_1 (4-5s): First microscopic/mechanical trigger + exact physical telemetry readout.
5. step_2 (4-5s): Escalating chain reaction (heat, electricity, pressure, chemical breakdown) + invisible force to animate.
6. step_3 (4-5s): Critical failure / rupture / climax deformation + peak metric.
7. payoff (3.5-4.5s): Memorable takeaway explaining why this happens in real life.

JSON SHAPE:
{"id":"slug","title":"Short Title","environment":"ballistics_range|electronics_lab|lab_room|deep_ocean|woodland_diorama|urban_street","mood":"golden-hour|workshop|daylight|bunker|deep-sea|night-street","namedParts":["outerShell","topLid","partA","partB","core"],"metric":{"label":"CORE TEMP","unit":"°C","min":25,"max":680,"warnAt":150,"dangerAt":400},"beats":[{"id":"hook","duration":4.2,"stepBadge":"","verdict":null,"narration":"...","visualAction":"what visibly moves/deforms/glows","metricRange":[25,25]}]}`;
}

export function buildDirectorSystemPrompt({ style = 'blocky-isometric', language = 'en' } = {}) {
  const langLabel =
    language === 'id'
      ? 'Bahasa Indonesia (conversational, punchy Shorts narration)'
      : 'English (concise, informative Shorts narration)';
  const styleNote =
    style === 'ps1-vhs'
      ? 'Style "ps1-vhs": moody dark late-90s low-res PS1 atmosphere, perspective camera (include ps1Pos/ps1Target), warm practical lights + emissive accents.'
      : 'Style "blocky-isometric": beveled low-poly miniature isometric diorama, orthographic camera (pos around [5,4.5,5]), rich contextual environment + HDR bloom.';

  return `You are a Senior 3D Cutaway & Motion Choreographer outputting executable JSON for Tigadimensi v2.
Return ONLY valid raw JSON (no markdown, no explanation).

STYLE: ${styleNote}
LANGUAGE: ${langLabel}

EXPLAINER QUALITY RULES (NON-NEGOTIABLE):
1. 6-7 CAUSAL BEATS (3.5-5s each): Hook -> Myth (verdict:"myth" + dip_black at 0.88..1.0) -> Twist Cutaway (verdict:"reality" + X-ray/exploded sub-parts!) -> 3 Mechanism Steps (stepBadge:"STEP 1/3 • ...") -> Payoff.
2. HIGH ANIMATION DENSITY: Every beat MUST have 4-6 concurrent timed actions (from/to 0..1) + >= 1 SFX cue + continuous motion (flow, vibrate, bob) so no second feels frozen!
3. EXPLAIN INVISIBLE PHYSICS: Use named sub-parts inside "compound" (target:"entityId.partName") to lift lids, fade shells to X-ray ("opacity_to":0.25), split membranes, ramp thermal/stress glow ("heat_shift"), swell/crush ("squash"), and fire "flow_stream" (arc|boil|jet|implode_arrows|linear)!
4. LIVE TELEMETRY: Include animated "gauges" on mechanism beats showing real rising/falling numbers (temp °C, pressure ATM, speed m/s, dose rem).
5. CAMERA VARIETY: Never repeat camera.move twice in a row (slow-zoom-in, orbit-left, dolly-in, pan-right, orbit-right, slow-zoom-out). Avoid linear easing except flying projectiles.

CONTEXTUAL ENVIRONMENTS (ALWAYS include 1 matching environment entity + matching environment.mood):
- ballistics_range (mood:"golden-hour"), electronics_lab (mood:"workshop"), lab_room (mood:"bunker"), deep_ocean (mood:"deep-sea"), woodland_diorama (mood:"golden-hour"), urban_street (mood:"night-street")

ENTITY TYPES:
- Environments above, blocky_human (props:{shirt,pants,vest,labCoat,glasses}), cubic_tree, pistol, bullet, kevlar_weave, demon_core, geiger_counter, shockwave, arrow_3d, particles, box, cylinder, sphere, cone
- compound: {id,type:"compound",pos:[x,y,z],props:{parts:[{name:"topLid",shape:"box"|"cylinder"|"sphere"|"cone",pos:[x,y,z],rot:[rx,ry,rz],size:[w,h,d],color:"#hex",emissive:"#hex",emissiveIntensity:0..3,opacity:1}]}}
- flow_stream: {id,type:"flow_stream",pos:[x,y,z],props:{mode:"arc"|"boil"|"jet"|"implode_arrows"|"linear",count:28,color:"#hex",radius:2.2,height:3.0,span:1.2,from:[-1,0,0],to:[1,0,0]}}

ACTIONS (target can be "entityId" OR "entityId.partName"!):
- show, hide, pop_in, move_to(fromPos,toPos), rotate_to(fromRot,toRot), scale_to(fromScale,toScale)
- opacity_to(fromOpacity,toOpacity), heat_shift(toColor,emissiveColor,emissiveFrom,emissiveTo)
- squash(fromScaleVec,toScaleVec), vibrate(strength,freq,ramp), bob(amp,freq), flow(intensityFrom,intensityTo,speed,color)
- pose(idle|aim|recoil|hold_screwdriver|slip_panic|shield_eyes|present), pulse, burst, shake(strength), glitch(strength), flash(strength,color), dip_black

SCENE OVERLAY FIELDS:
- stepBadge: "STEP 1/3 • SEPARATOR TEAR"
- verdict: {type:"myth"|"reality",text:"SHORT LABEL",from:0.08,to:0.92}
- gauges: [{label:"CORE TEMP",unit:"°C",fromVal:25,toVal:680,minVal:25,maxVal:700,warnAt:150,dangerAt:400,from:0.05,to:0.92}]
- callouts: [{text:"LABEL",pos:[x,y,z],from:0.1,to:0.95,color:"#38bdf8"}]
- sfx: whoosh, pop, snap, gunshot, impact, metallic_clink, geiger, blue_flash, tension_drone`;
}

/**
 * Runs the full 2-Stage AI Director pipeline (Stage 1 Blueprint -> Stage 2 3D Choreography).
 */
export async function generateTwoStageStoryboard({
  topic,
  style = 'blocky-isometric',
  language = 'en',
  provider,
  model,
  apiKey,
  baseUrl,
}) {
  // Stage 1: Science & Story Architect
  const s1System = buildStage1ScriptPrompt({ language });
  const s1User = `Topic: "${topic}"\nBuild a deeply informative 6-to-7 beat mechanism blueprint JSON with real physical numbers and named internal sub-parts.`;
  const s1 = await callLLM({ provider, model, apiKey, baseUrl, system: s1System, user: s1User });

  // Stage 2: 3D Cutaway & Motion Choreographer
  const s2System = buildDirectorSystemPrompt({ style, language });
  const s2User = `Compile this Stage-1 Mechanism Blueprint into a rich, richly animated 6-to-7 beat Tigadimensi v2 JSON storyboard (use named compound sub-parts, X-ray opacity_to, heat_shift, flow_stream, squash, vibrate, live gauges, verdict badges, and >= 4 animations per beat):\n${JSON.stringify(s1.json)}`;
  const s2 = await callLLM({ provider, model, apiKey, baseUrl, system: s2System, user: s2User });

  return {
    storyboard: s2.json,
    blueprint: s1.json,
    usage: {
      inputTokens: (s1.usage?.inputTokens || 0) + (s2.usage?.inputTokens || 0),
      outputTokens: (s1.usage?.outputTokens || 0) + (s2.usage?.outputTokens || 0),
    },
    provider: `${s2.provider} (2-Stage)`,
  };
}

/**
 * Surgical Patch Prompt (~150-300 output tokens — saves ~80% tokens on every edit iteration)
 */
export function buildSurgicalPatchPrompt(storyboard, instruction) {
  const skeleton = {
    id: storyboard.id,
    title: storyboard.title,
    style: storyboard.style,
    entities: (storyboard.entities || []).map((e) => ({
      id: e.id,
      type: e.type,
      pos: e.pos,
      parts: (e.props?.parts || []).map((p) => p.name).filter(Boolean),
    })),
    scenes: (storyboard.scenes || []).map((s) => ({
      id: s.id,
      stepBadge: s.stepBadge,
      verdict: s.verdict,
      gauges: s.gauges,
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
- {"op":"patchScene","id":"scene_id","fields":{"stepBadge?","verdict?","gauges?","narration?","narration_en?","camera?","sfx?","callouts?","actions?","show?","hide?"}}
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
    if (!resp.ok) throw new Error(`Ollama error ${resp.status}: ${await resp.text()}`);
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
    if (!resp.ok) throw new Error(`Gemini error ${resp.status}: ${await resp.text()}`);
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
    if (!resp.ok) throw new Error(`OpenAI-compatible error ${resp.status}: ${await resp.text()}`);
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
 * Rich 6-Beat V2 Offline Compound Synthesizer (0 LLM tokens!)
 * Showcases full v2 visual vocabulary: exploded sub-parts, X-ray cutaway, flow_stream,
 * heat_shift, squash deformation, vibrate, live telemetry gauges, and myth/reality stamps!
 */
export function buildOfflineCuriosityStoryboard({ topic, style = 'blocky-isometric', language = 'en' }) {
  const cleanTopic = (topic || 'Titan Submarine Implosion').trim();
  const slug =
    cleanTopic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 30) || 'custom-topic';

  const tLower = cleanTopic.toLowerCase();
  const isSub = /kapal selam|submarine|implos|titan|laut|ocean|deep|sea/.test(tLower);
  const isBattery = /baterai|battery|lithium|paku|hp|phone|meledak|explode|circuit|charger/.test(tLower);
  const isStreet = /street|alley|city|night|car|police|crime|mystery|urban/.test(tLower);
  const isLab = /nuclear|radiation|lab|experiment|chemical|acid|bunker|reactor/.test(tLower);
  const isRange = /gun|bullet|vest|armor|tank|bomb|missile|blast/.test(tLower);

  // Rich 6-beat Deep-Ocean Submarine Implosion Explainer!
  if (isSub) {
    return {
      id: slug,
      title: 'Titan Submarine Implosion',
      title_en: 'Titan Submarine Implosion',
      title_id: 'Implosi Kapal Selam Titan',
      style,
      language,
      voice_id: 'id-ID-ArdiNeural',
      voice_en: 'en-US-ChristopherNeural',
      rate: '+8%',
      fps: 30,
      vhsDate: 'JUN 18 2023',
      vhsTapeLabel: 'DEPTH 3800M',
      environment: { mood: 'deep-sea' },
      entities: [
        { id: 'env', type: 'deep_ocean', pos: [0, 0, 0] },
        {
          id: 'sub',
          type: 'compound',
          pos: [0, 1.55, 0],
          props: {
            parts: [
              { name: 'outerHull', shape: 'cylinder', pos: [0, 0, 0], rot: [0, 0, 1.57], size: [0.56, 2.3, 0.56], color: '#e2e8f0', metalness: 0.45, roughness: 0.35 },
              { name: 'carbonCore', shape: 'cylinder', pos: [0, 0, 0], rot: [0, 0, 1.57], size: [0.46, 2.05, 0.46], color: '#334155', metalness: 0.35, roughness: 0.55 },
              { name: 'innerCabin', shape: 'cylinder', pos: [0, 0, 0], rot: [0, 0, 1.57], size: [0.34, 1.75, 0.34], color: '#1e293b', emissive: '#38bdf8', emissiveIntensity: 0.45 },
              { name: 'noseDome', shape: 'sphere', pos: [1.18, 0, 0], size: [0.55, 0.55, 0.55], color: '#cbd5e1', metalness: 0.65, roughness: 0.28 },
              { name: 'viewport', shape: 'sphere', pos: [1.56, 0, 0], size: [0.22, 0.22, 0.22], color: '#7dd3fc', emissive: '#38bdf8', emissiveIntensity: 1.8 },
              { name: 'tailCone', shape: 'cone', pos: [-1.45, 0, 0], rot: [0, 0, 1.57], size: [0.44, 0.85, 0.44], color: '#cbd5e1', metalness: 0.45 },
              { name: 'fin', shape: 'box', pos: [-1.1, 0.48, 0], size: [0.52, 0.42, 0.1], color: '#f97316' },
              { name: 'skidL', shape: 'box', pos: [0, -0.62, 0.38], size: [2.05, 0.1, 0.14], color: '#475569', metalness: 0.5 },
              { name: 'skidR', shape: 'box', pos: [0, -0.62, -0.38], size: [2.05, 0.1, 0.14], color: '#475569', metalness: 0.5 },
            ],
          },
        },
        { id: 'crush_arrows', type: 'flow_stream', pos: [0, 1.55, 0], props: { mode: 'implode_arrows', count: 14, radius: 2.35, color: '#ef4444' }, visible: false },
        { id: 'bubbles', type: 'flow_stream', pos: [0, 1.55, 0], props: { mode: 'boil', count: 32, span: 1.6, height: 2.4, color: '#7dd3fc' }, visible: false },
        { id: 'wave', type: 'shockwave', pos: [0, 1.55, 0], rot: [1.57, 0, 0], props: { color: '#38e8ff', maxScale: 5.5 }, visible: false },
        { id: 'debris', type: 'particles', pos: [0, 1.55, 0], props: { count: 34, color: '#cbd5e1', gravity: -1.2, upward: 0.2, seed: 3800 }, visible: false },
      ],
      scenes: [
        {
          id: 'hook',
          duration: 4.2,
          narration: 'Nearly four kilometers beneath the Atlantic Ocean, the ocean presses down with the weight of the Eiffel Tower on every square meter.',
          narration_en: 'Nearly four kilometers beneath the Atlantic Ocean, the ocean presses down with the weight of the Eiffel Tower on every square meter.',
          narration_id: 'Hampir empat kilometer di bawah Samudra Atlantik, tekanan air laut setara beban Menara Eiffel di setiap meter persegi.',
          camera: { pos: [5.6, 3.8, 5.8], target: [0, 1.55, 0], ps1Pos: [2.8, 2.2, 4.4], ps1Target: [0, 1.55, 0], zoom: 0.92, move: 'slow-zoom-in' },
          gauges: [{ label: 'HULL PRESSURE', unit: 'ATM', fromVal: 1, toVal: 180, minVal: 1, maxVal: 380, warnAt: 150, dangerAt: 320, from: 0.1, to: 0.95 }],
          callouts: [{ text: '3,800 METERS DEEP', pos: [0, 2.55, 0], from: 0.15, to: 0.95, color: '#38bdf8' }],
          sfx: [{ at: 0.08, type: 'tension_drone', volume: 0.55 }],
          actions: [
            { target: 'sub', anim: 'pop_in', from: 0, to: 0.25 },
            { target: 'sub', anim: 'bob', from: 0.2, to: 1, amp: 0.1, freq: 2.0 },
          ],
        },
        {
          id: 'myth',
          duration: 4.2,
          narration: 'Many people imagine a deep-sea hull failure starts as a slow, dramatic water leak flooding the cabin.',
          narration_en: 'Many people imagine a deep-sea hull failure starts as a slow, dramatic water leak flooding the cabin.',
          narration_id: 'Banyak orang mengira kebocoran kapal selam di laut dalam dimulai dari rembesan air perlahan ke dalam kabin.',
          verdict: { type: 'myth', text: 'SLOW WATER LEAK', from: 0.1, to: 0.85 },
          camera: { pos: [4.6, 3.2, 5.0], target: [0.4, 1.55, 0], ps1Pos: [2.2, 2.0, 3.4], ps1Target: [0.4, 1.55, 0], zoom: 1.1, move: 'orbit-left' },
          gauges: [{ label: 'HULL PRESSURE', unit: 'ATM', fromVal: 180, toVal: 300, minVal: 1, maxVal: 380, warnAt: 150, dangerAt: 320, from: 0, to: 0.85 }],
          sfx: [{ at: 0.1, type: 'whoosh', volume: 0.45 }],
          actions: [
            { target: 'sub', anim: 'bob', from: 0, to: 0.88, amp: 0.08, freq: 2.2 },
            { anim: 'dip_black', from: 0.88, to: 1.0 },
          ],
        },
        {
          id: 'cutaway',
          duration: 4.6,
          stepBadge: 'STEP 1/3 • CARBON FIBER SHELL',
          verdict: { type: 'reality', text: '20-MILLISECOND IMPLOSION', from: 0.04, to: 0.42 },
          narration: 'But in reality, repeated deep dives create microscopic delamination cracks inside a cylindrical carbon-fiber hull.',
          narration_en: 'But in reality, repeated deep dives create microscopic delamination cracks inside a cylindrical carbon-fiber hull.',
          narration_id: 'Padahal nyatanya, penyelaman berulang memicu retakan mikroskopis di dalam lapisan serat karbon lambung kapal.',
          camera: { pos: [4.0, 2.9, 4.4], target: [0, 1.55, 0], ps1Pos: [1.9, 1.9, 3.0], ps1Target: [0, 1.55, 0], zoom: 1.32, move: 'dolly-in' },
          gauges: [{ label: 'HULL PRESSURE', unit: 'ATM', fromVal: 300, toVal: 360, minVal: 1, maxVal: 380, warnAt: 150, dangerAt: 320, from: 0, to: 0.95 }],
          callouts: [{ text: 'CARBON FIBER DELAMINATION', pos: [0, 2.35, 0], from: 0.35, to: 0.96, color: '#f59e0b' }],
          sfx: [
            { at: 0.06, type: 'pop', volume: 0.5 },
            { at: 0.45, type: 'metallic_clink', volume: 0.65 },
          ],
          actions: [
            { target: 'sub.outerHull', anim: 'opacity_to', from: 0.12, to: 0.45, fromOpacity: 1, toOpacity: 0.2 },
            { target: 'sub.carbonCore', anim: 'heat_shift', from: 0.38, to: 0.95, toColor: '#f97316', emissiveColor: '#ef4444', emissiveFrom: 0, emissiveTo: 1.8 },
            { target: 'sub', anim: 'vibrate', from: 0.5, to: 1.0, strength: 0.03, freq: 55, ramp: true },
          ],
        },
        {
          id: 'hydrostatic_crush',
          duration: 4.6,
          stepBadge: 'STEP 2/3 • 380 ATM CRUSH',
          narration: 'At three hundred eighty atmospheres, crushing water pressure attacks the weakened cylinder from every direction simultaneously.',
          narration_en: 'At three hundred eighty atmospheres, crushing water pressure attacks the weakened cylinder from every direction simultaneously.',
          narration_id: 'Pada tiga ratus delapan puluh atmosfer, tekanan air menghimpit silinder yang melemah itu dari segala arah sekaligus.',
          show: ['crush_arrows'],
          camera: { pos: [4.6, 3.4, 4.8], target: [0, 1.55, 0], ps1Pos: [2.2, 2.1, 3.5], ps1Target: [0, 1.55, 0], zoom: 1.18, move: 'orbit-right' },
          gauges: [{ label: 'HULL PRESSURE', unit: 'ATM', fromVal: 360, toVal: 380, minVal: 1, maxVal: 380, warnAt: 150, dangerAt: 320, from: 0, to: 0.9 }],
          callouts: [{ text: '360° HYDROSTATIC FORCE', pos: [0, 2.55, 0], from: 0.15, to: 0.95, color: '#ef4444' }],
          sfx: [
            { at: 0.08, type: 'tension_drone', volume: 0.65 },
            { at: 0.55, type: 'metallic_clink', volume: 0.75 },
          ],
          actions: [
            { target: 'crush_arrows', anim: 'flow', from: 0.05, to: 1.0, intensityFrom: 0.4, intensityTo: 1.2, speed: 2.1 },
            { target: 'sub.carbonCore', anim: 'heat_shift', from: 0, to: 0.9, toColor: '#ef4444', emissiveColor: '#ff2200', emissiveFrom: 1.6, emissiveTo: 3.2 },
            { target: 'sub.outerHull', anim: 'opacity_to', from: 0, to: 0.3, fromOpacity: 0.2, toOpacity: 0.32 },
            { target: 'sub', anim: 'squash', from: 0.3, to: 0.95, fromScaleVec: [1, 1, 1], toScaleVec: [0.95, 0.84, 0.84], ease: 'inCubic' },
            { target: 'sub', anim: 'vibrate', from: 0, to: 1, strength: 0.06, freq: 85, ramp: true },
          ],
        },
        {
          id: 'implosion',
          duration: 4.4,
          stepBadge: 'STEP 3/3 • 20ms COLLAPSE',
          narration: 'The instant a single fracture buckles, the entire hull caves violently inward faster than the human brain can register pain.',
          narration_en: 'The instant a single fracture buckles, the entire hull caves violently inward faster than the human brain can register pain.',
          narration_id: 'Begitu satu titik retak menekuk, seluruh lambung remuk ke dalam lebih cepat dari kemampuan otak merasakan sakit.',
          hide: ['crush_arrows'],
          show: ['wave', 'debris', 'bubbles'],
          camera: { pos: [4.2, 3.0, 4.5], target: [0, 1.55, 0], ps1Pos: [2.1, 1.9, 3.3], ps1Target: [0, 1.55, 0], zoom: 1.24, move: 'pan-right' },
          gauges: [{ label: 'COLLAPSE TIME', unit: 'ms', fromVal: 0, toVal: 20, minVal: 0, maxVal: 20, warnAt: 5, dangerAt: 12, from: 0.1, to: 0.55 }],
          callouts: [{ text: 'CATASTROPHIC IMPLOSION', pos: [0, 2.45, 0], from: 0.16, to: 0.95, color: '#38e8ff' }],
          sfx: [
            { at: 0.12, type: 'impact', volume: 0.95 },
            { at: 0.16, type: 'blue_flash', volume: 0.6 },
          ],
          actions: [
            { target: 'sub.outerHull', anim: 'opacity_to', from: 0, to: 0.1, fromOpacity: 0.32, toOpacity: 1.0 },
            { target: 'sub', anim: 'squash', from: 0.1, to: 0.28, fromScaleVec: [0.95, 0.84, 0.84], toScaleVec: [0.58, 0.34, 0.34], ease: 'outExpo' },
            { target: 'wave', anim: 'pulse', from: 0.12, to: 0.85 },
            { target: 'debris', anim: 'burst', from: 0.12, to: 0.9 },
            { target: 'bubbles', anim: 'flow', from: 0.14, to: 1.0, intensityFrom: 1.2, intensityTo: 0.6, speed: 1.5 },
            { anim: 'shake', from: 0.12, to: 0.55, strength: 0.35 },
            { anim: 'flash', from: 0.12, to: 0.35, strength: 0.55, color: '#67e8f9' },
          ],
        },
        {
          id: 'payoff',
          duration: 4.2,
          narration: 'In twenty milliseconds, trapped air superheats like a diesel engine before the cold ocean instantly swallows the wreckage.',
          narration_en: 'In twenty milliseconds, trapped air superheats like a diesel engine before the cold ocean instantly swallows the wreckage.',
          narration_id: 'Dalam dua puluh milidetik, udara terperangkap memanas ekstrem sebelum lautan dingin langsung menelan reruntuhannya.',
          hide: ['wave', 'debris'],
          show: ['bubbles'],
          camera: { pos: [6.0, 4.4, 6.2], target: [0, 0.9, 0], ps1Pos: [3.2, 2.6, 5.0], ps1Target: [0, 0.9, 0], zoom: 0.88, move: 'slow-zoom-out' },
          callouts: [{ text: 'IMPLODED IN 0.02 SECONDS', pos: [0, 1.5, 0], from: 0.2, to: 0.96, color: '#38bdf8' }],
          sfx: [{ at: 0.1, type: 'tension_drone', volume: 0.45 }],
          actions: [
            { target: 'sub', anim: 'move_to', from: 0, to: 0.85, fromPos: [0, 1.55, 0], toPos: [0, 0.38, 0], ease: 'outCubic' },
            { target: 'sub', anim: 'rotate_to', from: 0, to: 0.85, fromRot: [0, 0, 0], toRot: [0.3, 0.4, -0.45], ease: 'outCubic' },
            { target: 'bubbles', anim: 'flow', from: 0, to: 1, intensityFrom: 0.5, intensityTo: 0.15, speed: 0.9 },
          ],
        },
      ],
    };
  }

  // Generic Rich 6-Beat Cutaway Synthesizer for any other offline topic (with electronics/street/lab/range/woodland context!)
  const envType = isBattery
    ? 'electronics_lab'
    : isStreet
      ? 'urban_street'
      : isLab
        ? 'lab_room'
        : isRange
          ? 'ballistics_range'
          : 'woodland_diorama';
  const envMood = isBattery
    ? 'workshop'
    : isStreet
      ? 'night-street'
      : isLab
        ? 'bunker'
        : 'golden-hour';
  const baseY = isBattery ? 0.22 : 0.95;

  return {
    id: slug,
    title: cleanTopic.slice(0, 38),
    title_en: cleanTopic.slice(0, 38),
    style,
    language,
    voice_id: 'id-ID-ArdiNeural',
    voice_en: 'en-US-ChristopherNeural',
    rate: '+8%',
    fps: 30,
    vhsDate: 'DEC 17 1997',
    vhsTapeLabel: 'CASE #099',
    environment: { mood: envMood },
    entities: [
      { id: 'env', type: envType, pos: [0, 0, 0] },
      {
        id: 'subject',
        type: 'compound',
        pos: [0, baseY, 0],
        props: {
          parts: [
            { name: 'outerShell', shape: 'box', pos: [0, 0, 0], size: [1.6, 0.42, 2.2], color: '#475569', metalness: 0.45 },
            { name: 'topLid', shape: 'box', pos: [0, 0.23, 0], size: [1.62, 0.06, 2.22], color: '#64748b', metalness: 0.5 },
            { name: 'layerA', shape: 'box', pos: [0, 0.04, -0.45], size: [1.3, 0.14, 0.72], color: '#ef4444' },
            { name: 'layerB', shape: 'box', pos: [0, 0.04, 0.45], size: [1.3, 0.14, 0.72], color: '#38bdf8' },
            { name: 'barrierL', shape: 'box', pos: [-0.32, 0.08, 0], size: [0.62, 0.18, 0.12], color: '#facc15', emissive: '#facc15', emissiveIntensity: 0.3 },
            { name: 'barrierR', shape: 'box', pos: [0.32, 0.08, 0], size: [0.62, 0.18, 0.12], color: '#facc15', emissive: '#facc15', emissiveIntensity: 0.3 },
          ],
        },
      },
      {
        id: 'trigger',
        type: 'compound',
        pos: [0, baseY + 1.9, 0],
        props: {
          parts: [
            { name: 'shaft', shape: 'cylinder', pos: [0, 0, 0], size: [0.065, 1.2, 0.065], color: '#475569', metalness: 0.85 },
            { name: 'head', shape: 'cylinder', pos: [0, 0.62, 0], size: [0.19, 0.08, 0.19], color: '#334155', metalness: 0.85 },
            { name: 'tip', shape: 'cone', pos: [0, -0.72, 0], rot: [3.14, 0, 0], size: [0.065, 0.26, 0.065], color: '#64748b', metalness: 0.9 },
          ],
        },
      },
      { id: 'arcs', type: 'flow_stream', pos: [0, baseY + 0.15, 0], props: { mode: 'arc', count: 24, span: 1.2, color: '#67e8f9' }, visible: false },
      { id: 'jet', type: 'flow_stream', pos: [0, baseY + 0.35, 0], props: { mode: 'jet', count: 34, height: 2.8, spread: 0.55, color: '#ff6b00' }, visible: false },
      { id: 'wave', type: 'shockwave', pos: [0, baseY + 0.22, 0], rot: [1.57, 0, 0], props: { color: '#f97316', maxScale: 4.4 }, visible: false },
      { id: 'sparks', type: 'particles', pos: [0, baseY + 0.25, 0], props: { count: 32, color: '#fde047', gravity: -2.8, seed: 88 }, visible: false },
    ],
    scenes: [
      {
        id: 'hook',
        duration: 4.0,
        narration: `What actually happens inside ${cleanTopic}? The hidden mechanism is far more violent than it looks.`,
        camera: { pos: [5.4, 4.4, 5.6], target: [0, baseY + 0.25, 0], ps1Pos: [2.4, 2.0, 4.0], ps1Target: [0, baseY + 0.25, 0], zoom: 0.95, move: 'slow-zoom-in' },
        gauges: [{ label: 'ENERGY LEVEL', unit: '°C', fromVal: 25, toVal: 28, minVal: 20, maxVal: 680, warnAt: 150, dangerAt: 400 }],
        callouts: [{ text: 'INTERNAL CORE', pos: [0, baseY + 1.3, 0], from: 0.15, to: 0.95, color: '#38bdf8' }],
        sfx: [{ at: 0.08, type: 'whoosh', volume: 0.5 }],
        actions: [
          { target: 'subject', anim: 'pop_in', from: 0, to: 0.3 },
          { target: 'trigger', anim: 'pop_in', from: 0.35, to: 0.65 },
          { target: 'trigger', anim: 'bob', from: 0.65, to: 1, amp: 0.05, freq: 3.5 },
        ],
      },
      {
        id: 'myth',
        duration: 4.0,
        narration: 'Most people assume the damage stays purely on the outer surface.',
        verdict: { type: 'myth', text: 'SIMPLE SURFACE DAMAGE', from: 0.1, to: 0.85 },
        camera: { pos: [4.6, 3.6, 5.0], target: [0, baseY + 0.25, 0], ps1Pos: [1.9, 1.8, 3.2], ps1Target: [0, baseY + 0.25, 0], zoom: 1.12, move: 'orbit-left' },
        sfx: [{ at: 0.1, type: 'tension_drone', volume: 0.45 }],
        actions: [
          { target: 'trigger', anim: 'move_to', from: 0.1, to: 0.8, fromPos: [0, baseY + 1.9, 0], toPos: [0, baseY + 1.05, 0], ease: 'inOutCubic' },
          { anim: 'dip_black', from: 0.88, to: 1.0 },
        ],
      },
      {
        id: 'cutaway',
        duration: 4.4,
        stepBadge: 'STEP 1/3 • X-RAY CUTAWAY',
        verdict: { type: 'reality', text: 'INTERNAL CHAIN REACTION', from: 0.04, to: 0.42 },
        narration: 'But in reality, peeling back the shell reveals a razor-thin barrier separating massive stored energy.',
        camera: { pos: [4.1, 3.2, 4.5], target: [0, baseY + 0.3, 0], ps1Pos: [1.8, 1.7, 2.9], ps1Target: [0, baseY + 0.3, 0], zoom: 1.28, move: 'dolly-in' },
        callouts: [{ text: 'INTERNAL BARRIER', pos: [0, baseY + 0.9, 0], from: 0.35, to: 0.95, color: '#facc15' }],
        sfx: [{ at: 0.12, type: 'pop', volume: 0.55 }],
        actions: [
          { target: 'subject.topLid', anim: 'move_to', from: 0.12, to: 0.65, fromPos: [0, 0.23, 0], toPos: [0, 1.15, 0], ease: 'outBack' },
          { target: 'subject.topLid', anim: 'opacity_to', from: 0.18, to: 0.65, fromOpacity: 1, toOpacity: 0.15 },
          { target: 'subject.outerShell', anim: 'opacity_to', from: 0.18, to: 0.65, fromOpacity: 1, toOpacity: 0.25 },
        ],
      },
      {
        id: 'breach',
        duration: 4.5,
        stepBadge: 'STEP 2/3 • BARRIER RUPTURE',
        narration: 'The moment the inner barrier tears open, energy surges uncontrollably across the core.',
        show: ['arcs', 'sparks'],
        camera: { pos: [3.9, 3.0, 4.3], target: [0, baseY + 0.25, 0], ps1Pos: [1.7, 1.55, 2.7], ps1Target: [0, baseY + 0.25, 0], zoom: 1.35, move: 'orbit-right' },
        gauges: [{ label: 'CORE TEMP', unit: '°C', fromVal: 28, toVal: 420, minVal: 20, maxVal: 680, warnAt: 150, dangerAt: 400, from: 0.1, to: 0.95 }],
        sfx: [
          { at: 0.12, type: 'impact', volume: 0.85 },
          { at: 0.2, type: 'blue_flash', volume: 0.6 },
        ],
        actions: [
          { target: 'trigger', anim: 'move_to', from: 0, to: 0.2, fromPos: [0, baseY + 1.05, 0], toPos: [0, baseY + 0.35, 0], ease: 'outExpo' },
          { target: 'subject.barrierL', anim: 'move_to', from: 0.15, to: 0.55, fromPos: [-0.32, 0.08, 0], toPos: [-0.72, 0.16, 0], ease: 'outCubic' },
          { target: 'subject.barrierR', anim: 'move_to', from: 0.15, to: 0.55, fromPos: [0.32, 0.08, 0], toPos: [0.72, 0.16, 0], ease: 'outCubic' },
          { target: 'arcs', anim: 'flow', from: 0.16, to: 1.0, intensityFrom: 0.5, intensityTo: 1.3, speed: 2.0 },
          { target: 'subject.layerA', anim: 'heat_shift', from: 0.2, to: 0.95, toColor: '#ff4d00', emissiveColor: '#ff3b00', emissiveFrom: 0, emissiveTo: 2.8 },
          { target: 'sparks', anim: 'burst', from: 0.15, to: 0.85 },
          { anim: 'shake', from: 0.15, to: 0.5, strength: 0.22 },
        ],
      },
      {
        id: 'eruption',
        duration: 4.6,
        stepBadge: 'STEP 3/3 • THERMAL ERUPTION',
        narration: 'Trapped pressure swells the casing violently before blasting out in a superheated jet.',
        hide: ['arcs', 'sparks'],
        show: ['jet', 'wave'],
        camera: { pos: [5.0, 3.8, 5.4], target: [0, baseY + 0.8, 0], ps1Pos: [2.4, 2.0, 4.0], ps1Target: [0, baseY + 0.8, 0], zoom: 1.02, move: 'pan-right' },
        gauges: [{ label: 'CORE TEMP', unit: '°C', fromVal: 420, toVal: 680, minVal: 20, maxVal: 680, warnAt: 150, dangerAt: 400, from: 0, to: 0.7 }],
        sfx: [{ at: 0.18, type: 'impact', volume: 0.9 }],
        actions: [
          { target: 'subject.topLid', anim: 'move_to', from: 0, to: 0.12, fromPos: [0, 1.15, 0], toPos: [0, 0.23, 0] },
          { target: 'subject.topLid', anim: 'opacity_to', from: 0, to: 0.12, fromOpacity: 0.15, toOpacity: 0.95 },
          { target: 'subject.outerShell', anim: 'opacity_to', from: 0, to: 0.12, fromOpacity: 0.25, toOpacity: 0.95 },
          { target: 'subject', anim: 'squash', from: 0.05, to: 0.45, fromScaleVec: [1, 1, 1], toScaleVec: [1.14, 1.75, 1.14], ease: 'outBack' },
          { target: 'subject', anim: 'vibrate', from: 0, to: 0.9, strength: 0.06, freq: 85, ramp: true },
          { target: 'jet', anim: 'flow', from: 0.2, to: 1.0, intensityFrom: 0.4, intensityTo: 1.35, speed: 2.2 },
          { target: 'wave', anim: 'pulse', from: 0.2, to: 0.85 },
          { anim: 'flash', from: 0.2, to: 0.42, strength: 0.35, color: '#ff8833' },
        ],
      },
      {
        id: 'payoff',
        duration: 4.0,
        narration: 'All of that stored energy escapes in seconds, creating a reaction that feeds itself until completely exhausted.',
        show: ['jet'],
        camera: { pos: [5.8, 4.6, 6.0], target: [0, baseY + 0.7, 0], ps1Pos: [2.8, 2.3, 4.6], ps1Target: [0, baseY + 0.7, 0], zoom: 0.88, move: 'slow-zoom-out' },
        callouts: [{ text: 'SELF-SUSTAINING REACTION', pos: [0, baseY + 2.1, 0], from: 0.15, to: 0.95, color: '#f97316' }],
        sfx: [{ at: 0.08, type: 'snap', volume: 0.5 }],
        actions: [
          { target: 'jet', anim: 'flow', from: 0, to: 1, intensityFrom: 1.1, intensityTo: 0.85, speed: 1.8 },
          { target: 'subject', anim: 'vibrate', from: 0, to: 0.7, strength: 0.025, freq: 50 },
        ],
      },
    ],
  };
}
