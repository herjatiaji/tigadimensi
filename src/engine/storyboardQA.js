/**
 * Zero-Token Storyboard QA Gate v2, Token Cost Estimator & Surgical JSON Patch Applier
 * Audits hook strength, beat depth, camera variety, animation density, visual explainer richness,
 * and sub-part target validity ("entityId.partName") BEFORE rendering.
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

const RICH_EXPLAINER_ANIMS = new Set([
  'opacity_to',
  'heat_shift',
  'squash',
  'vibrate',
  'bob',
  'flow',
  'kevlar_impact',
  'demon_core',
  'geiger',
  'bullet_flight',
]);

export function estimateTokens(textOrObj) {
  const str = typeof textOrObj === 'string' ? textOrObj : JSON.stringify(textOrObj || '');
  return Math.ceil(str.length / 3.7);
}

/**
 * Deterministic 0-token QA Gate v2 that audits narrative depth, animation density,
 * explainer visual richness (cutaways, flows, heat, gauges, verdicts), and target validity.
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
  const entityMap = new Map();
  for (const e of storyboard.entities || []) {
    const partNames = new Set(
      (e.props?.parts || []).map((p, idx) => p.name || `part_${idx}`)
    );
    entityMap.set(e.id, { entity: e, partNames });
  }
  const scenes = storyboard.scenes || [];

  // 1. Hook audit
  const firstNarration = (scenes[0]?.narration || '').toLowerCase();
  if (!firstNarration) {
    score -= 1.5;
    issues.push('Beat #1 is missing a narration hook.');
  } else if (WEAK_HOOK_PATTERNS.some((p) => firstNarration.includes(p))) {
    score -= 2.0;
    issues.push('Hook is too generic — start directly in media res with an action or question.');
  }

  // 2. Beat cadence audit (Informative Shorts pacing: 5-8 fast causal beats)
  if (scenes.length < 4) {
    score -= 1.5;
    issues.push(`Only ${scenes.length} beats — aim for 5–7 fast causal beats for an informative explainer.`);
  }

  // 3. Camera variety, animation density, explainer richness & sub-part target validation
  let prevCamMove = null;
  let duplicateCams = 0;
  let linearAnims = 0;
  let missingSfx = 0;
  let invalidTargets = 0;
  let totalActions = 0;
  let richSignals = 0;

  for (const sc of scenes) {
    const move = sc.camera?.move || 'static';
    if (prevCamMove && move === prevCamMove && move !== 'handheld') {
      duplicateCams++;
    }
    prevCamMove = move;

    if (!sc.sfx || sc.sfx.length === 0) missingSfx++;
    if (sc.gauges?.length) richSignals++;
    if (sc.verdict) richSignals++;
    if (sc.stepBadge) richSignals++;

    const acts = sc.actions || [];
    totalActions += acts.length;
    for (const act of acts) {
      if (act.target) {
        if (act.target.includes('.')) {
          const [entId, partName] = act.target.split('.');
          const info = entityMap.get(entId);
          if (!info || !info.partNames.has(partName)) {
            invalidTargets++;
          } else {
            richSignals++;
          }
        } else if (!entityMap.has(act.target)) {
          invalidTargets++;
        }
      }
      if (RICH_EXPLAINER_ANIMS.has(act.anim)) {
        richSignals++;
      }
      if (act.ease === 'linear' && act.anim !== 'bullet_flight') {
        linearAnims++;
      }
    }
  }

  const avgActionsPerBeat = scenes.length > 0 ? totalActions / scenes.length : 0;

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
    issues.push(`${invalidTargets} action(s) reference an invalid entity or sub-part ID.`);
  }
  if (avgActionsPerBeat < 2.2) {
    score -= 1.2;
    issues.push(`Low animation density (${avgActionsPerBeat.toFixed(1)} actions/beat) — aim for 3–6 concurrent motions per beat.`);
  }
  if (richSignals < 2) {
    score -= 1.0;
    issues.push('Add informative visualizers (sub-part cutaway, flow_stream, heat_shift, live gauges, or myth/reality verdict).');
  }
  if (linearAnims > 1) {
    score -= 0.4;
    issues.push(`${linearAnims} animation(s) use "linear" easing — prefer outCubic / outBack for livelier motion.`);
  }

  const finalScore = Math.max(0, Math.min(10, Number(score.toFixed(1))));
  const jsonTokens = estimateTokens(storyboard);
  const estimatedRawCodeTokens = Math.max(4800, scenes.length * 1650);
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
      entityCount: entityMap.size,
      totalActions,
      avgActionsPerBeat: Number(avgActionsPerBeat.toFixed(1)),
      richSignals,
    },
  };
}

/**
 * Applies a compact surgical patch object onto an existing storyboard (~80% token savings).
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
        if (f.title_id !== undefined) next.title_id = f.title_id;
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
