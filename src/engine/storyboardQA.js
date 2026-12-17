/**
 * Zero-Token Storyboard QA Gate, Token Cost Estimator & Surgical JSON Patch Applier
 * Reverse-engineered from:
 * - VG31OP/zack-d-3d-explainer-generator (ScriptQualityEvaluator)
 * - matinsizen/ai-3d-animator-skill (Phase 6 QA Gate & 10 Non-Negotiables)
 * - Anil-matcha/zack-d-films-ai-video-generator (Curiosity-Loop Pacing Rules)
 * - akhaliq/qwen35-3d-coder-studio (Surgical Patch Editing for 80%+ token savings)
 */

const WEAK_HOOK_PATTERNS = [
  'once upon a time',
  'one day',
  'there was a',
  'today we will talk about',
  'hello everyone',
  'pada suatu hari',
  'halo semuanya',
  'hari ini kita akan membahas',
];

export function estimateTokens(textOrObj) {
  const str = typeof textOrObj === 'string' ? textOrObj : JSON.stringify(textOrObj || '');
  // Standard BPE approximation for JSON/code (~3.7 chars per token)
  return Math.ceil(str.length / 3.7);
}

/**
 * Deterministic 0-token QA Gate that audits hook strength, camera variety,
 * animation polish, audio cues, and entity target validity BEFORE rendering.
 */
export function evaluateStoryboardQA(storyboard) {
  if (!storyboard || !Array.isArray(storyboard.scenes)) {
    return {
      score: 0,
      passed: false,
      issues: ['Storyboard is missing a "scenes" array.'],
      metrics: { tokens: 0, rawCodeRatio: 0, sceneCount: 0, entityCount: 0 },
    };
  }

  let score = 10.0;
  const issues = [];
  const entityIds = new Set((storyboard.entities || []).map((e) => e.id));
  const scenes = storyboard.scenes || [];

  // 1. Hook audit (VG31OP + Anil-matcha Curiosity Loop)
  const firstNarration = (scenes[0]?.narration || '').toLowerCase();
  if (!firstNarration) {
    score -= 1.5;
    issues.push('Beat #1 is missing a narration hook.');
  } else if (WEAK_HOOK_PATTERNS.some((p) => firstNarration.includes(p))) {
    score -= 2.0;
    issues.push('Hook is too generic ("Once upon a time") — start directly in media res with an action or question.');
  }

  // 2. Beat cadence audit (Shorts pacing: 4-8 fast beats)
  if (scenes.length < 3) {
    score -= 1.5;
    issues.push(`Only ${scenes.length} beats — aim for 4–6 fast beats (3–5s each).`);
  }

  // 3. Camera variety, animation density, SFX presence & target validation (matinsizen QA Gate)
  let prevCamMove = null;
  let duplicateCams = 0;
  let linearAnims = 0;
  let missingSfx = 0;
  let invalidTargets = 0;
  let totalActions = 0;

  for (const sc of scenes) {
    const move = sc.camera?.move || 'static';
    if (prevCamMove && move === prevCamMove && move !== 'handheld') {
      duplicateCams++;
    }
    prevCamMove = move;

    if (!sc.sfx || sc.sfx.length === 0) missingSfx++;

    const acts = sc.actions || [];
    totalActions += acts.length;
    for (const act of acts) {
      if (act.target && !entityIds.has(act.target)) {
        invalidTargets++;
      }
      if (act.ease === 'linear' && act.anim !== 'bullet_flight') {
        linearAnims++;
      }
    }
  }

  if (duplicateCams > 0) {
    score -= Math.min(1.5, duplicateCams * 0.5);
    issues.push(`${duplicateCams} consecutive scene transition(s) repeat the same camera motion.`);
  }
  if (missingSfx > 0) {
    score -= Math.min(1.5, missingSfx * 0.4);
    issues.push(`${missingSfx} beat(s) are missing SFX cues (sound sells animation).`);
  }
  if (invalidTargets > 0) {
    score -= Math.min(2.5, invalidTargets * 0.8);
    issues.push(`${invalidTargets} action(s) reference an entity ID not found in "entities".`);
  }
  if (totalActions < scenes.length) {
    score -= 1.2;
    issues.push('Too few 3D animations per beat — add object motions or character poses.');
  }
  if (linearAnims > 1) {
    score -= 0.5;
    issues.push(`${linearAnims} animation(s) use "linear" easing — prefer outCubic / outBack for livelier motion.`);
  }

  const finalScore = Math.max(0, Math.min(10, Number(score.toFixed(1))));
  const jsonTokens = estimateTokens(storyboard);
  // Raw Three.js/Blender equivalent for a multi-scene animated short is typically ~5,500-9,500 tokens
  const estimatedRawCodeTokens = Math.max(3800, scenes.length * 1450);
  const savingsMultiplier = jsonTokens > 0 ? Number((estimatedRawCodeTokens / jsonTokens).toFixed(1)) : 1;

  return {
    score: finalScore,
    passed: finalScore >= 7.5 && invalidTargets === 0,
    issues,
    metrics: {
      tokens: jsonTokens,
      estimatedRawCodeTokens,
      savingsMultiplier,
      sceneCount: scenes.length,
      entityCount: entityIds.size,
      totalActions,
    },
  };
}

/**
 * Applies a compact surgical patch object onto an existing storyboard (inspired by Qwen3.5 Patch Mode).
 * Saves ~75-85% output tokens vs regenerating the entire JSON storyboard on every tweak.
 *
 * Supported ops inside `patch.ops`:
 *  - { op: "setMeta", fields: { title?, style?, vhsDate?, environment? } }
 *  - { op: "upsertEntity", entity: { id, type, pos, ... } }
 *  - { op: "removeEntity", id }
 *  - { op: "patchScene", id, fields: { narration?, narration_en?, camera?, sfx?, callouts?, actions?, show?, hide? } }
 *  - { op: "addScene", scene: {...}, index? }
 *  - { op: "removeScene", id }
 */
export function applyStoryboardPatch(storyboard, patch) {
  const next = JSON.parse(JSON.stringify(storyboard));
  const ops = Array.isArray(patch) ? patch : patch?.ops || [];
  let applied = 0;

  for (const op of ops) {
    if (!op || !op.op) continue;
    switch (op.op) {
      case 'setMeta': {
        const f = op.fields || {};
        if (f.title !== undefined) next.title = f.title;
        if (f.title_en !== undefined) next.title_en = f.title_en;
        if (f.style !== undefined) next.style = f.style;
        if (f.vhsDate !== undefined) next.vhsDate = f.vhsDate;
        if (f.vhsTapeLabel !== undefined) next.vhsTapeLabel = f.vhsTapeLabel;
        if (f.environment) next.environment = { ...(next.environment || {}), ...f.environment };
        applied++;
        break;
      }
      case 'upsertEntity': {
        if (!op.entity?.id) break;
        next.entities = next.entities || [];
        const idx = next.entities.findIndex((e) => e.id === op.entity.id);
        if (idx >= 0) {
          next.entities[idx] = {
            ...next.entities[idx],
            ...op.entity,
            props: { ...(next.entities[idx].props || {}), ...(op.entity.props || {}) },
          };
        } else {
          next.entities.push(op.entity);
        }
        applied++;
        break;
      }
      case 'removeEntity': {
        next.entities = (next.entities || []).filter((e) => e.id !== op.id);
        applied++;
        break;
      }
      case 'patchScene': {
        const sc = (next.scenes || []).find((s) => s.id === op.id);
        if (sc && op.fields) {
          for (const [k, v] of Object.entries(op.fields)) {
            if (k === 'camera' && sc.camera) sc.camera = { ...sc.camera, ...v };
            else sc[k] = v;
          }
          applied++;
        }
        break;
      }
      case 'addScene': {
        if (!op.scene?.id) break;
        next.scenes = next.scenes || [];
        if (typeof op.index === 'number' && op.index >= 0 && op.index <= next.scenes.length) {
          next.scenes.splice(op.index, 0, op.scene);
        } else {
          next.scenes.push(op.scene);
        }
        applied++;
        break;
      }
      case 'removeScene': {
        next.scenes = (next.scenes || []).filter((s) => s.id !== op.id);
        applied++;
        break;
      }
      default:
        break;
    }
  }

  return { storyboard: next, applied };
}
