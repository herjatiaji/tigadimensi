import { clamp, easeOutBack } from './easing.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function formatTimecode(sec, fps = 30) {
  const totalSec = Math.max(0, sec);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const frames = Math.floor((totalSec % 1) * fps);
  return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

/**
 * Splits a scene's word timings into punchy 3-4 word Shorts caption chunks.
 */
function getActiveCaptionChunk(sceneWords, localTime, fallbackNarration, sceneDuration) {
  let words = sceneWords;
  if (!words || words.length === 0) {
    const raw = (fallbackNarration || '').trim().split(/\s+/).filter(Boolean);
    if (!raw.length) return null;
    const totalChars = raw.reduce((s, w) => s + Math.max(1, w.length), 0);
    let cursor = 0.08;
    const span = Math.max(0.5, (sceneDuration || 3) - 0.16);
    words = raw.map((w) => {
      const d = span * (Math.max(1, w.length) / totalChars);
      const item = { word: w, start: cursor, end: cursor + d };
      cursor += d;
      return item;
    });
  }

  // Group into chunks of max 3 words (or <= 22 chars) for crisp vertical video readability
  const chunks = [];
  let cur = [];
  let chars = 0;
  for (const w of words) {
    if (cur.length >= 3 || (cur.length > 0 && chars + w.word.length > 20)) {
      chunks.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(w);
    chars += w.word.length + 1;
  }
  if (cur.length) chunks.push(cur);

  // Pick active chunk
  let activeChunk = chunks[0];
  let activeWordIdx = -1;
  for (const ch of chunks) {
    const chStart = ch[0].start - 0.08;
    const chEnd = ch[ch.length - 1].end + 0.18;
    if (localTime >= chStart && localTime <= chEnd) {
      activeChunk = ch;
      break;
    }
    if (localTime > chEnd) activeChunk = ch;
  }

  for (let i = 0; i < activeChunk.length; i++) {
    if (localTime >= activeChunk[i].start - 0.04) {
      activeWordIdx = i;
    }
  }

  return { chunk: activeChunk, activeWordIdx };
}

export function renderOverlay(ctx, width, height, state) {
  ctx.clearRect(0, 0, width, height);
  const scale = width / 1080; // Everything designed cleanly for 1080x1920 vertical Shorts
  const {
    style,
    globalTime,
    totalDuration,
    fps = 30,
    title,
    vhsDate = 'MAY 21 1946',
    vhsTapeLabel = 'ARCHIVE #046',
    scene,
    localTime,
    sceneDuration,
    sceneWords,
    projectedCallouts = [],
    glitch = 0,
    dipBlack = 0,
    showSubtitles = true,
    showVhsOsd = false,
  } = state;

  const isPs1 = style === 'ps1-vhs';

  // ==========================================================
  // 1. 3D-ANCHORED CALLOUT BADGES
  // ==========================================================
  for (const c of projectedCallouts) {
    if (!c.visible) continue;
    const pop = easeOutBack(clamp((localTime - (c.from ?? 0)) / 0.25, 0, 1));
    if (pop <= 0.01) continue;

    const px = c.x * width;
    const py = c.y * height;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(pop, pop);

    if (isPs1) {
      // Retro CRT amber/cyan technical bracket callout
      const fontSize = Math.round(36 * scale);
      ctx.font = `600 ${fontSize}px "VT323", "JetBrains Mono", monospace`;
      const label = `[ ${c.text.toUpperCase()} ]`;
      const tw = ctx.measureText(label).width;
      const padX = 16 * scale;
      const boxH = 48 * scale;
      const boxW = tw + padX * 2;

      // Leader dot & stem
      ctx.strokeStyle = c.color || '#5eead4';
      ctx.lineWidth = Math.max(2, 3 * scale);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -34 * scale);
      ctx.stroke();

      ctx.fillStyle = 'rgba(8, 14, 12, 0.84)';
      ctx.fillRect(-boxW / 2, -34 * scale - boxH, boxW, boxH);
      ctx.strokeRect(-boxW / 2, -34 * scale - boxH, boxW, boxH);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = c.color || '#67e8f9';
      ctx.fillText(label, 0, -34 * scale - boxH / 2 + 2 * scale);
    } else {
      // Crisp Blocky Isometric pill callout with pointer stem
      const fontSize = Math.round(28 * scale);
      ctx.font = `800 ${fontSize}px "Montserrat", "Inter", sans-serif`;
      const label = c.text.toUpperCase();
      const tw = ctx.measureText(label).width;
      const padX = 22 * scale;
      const boxH = 54 * scale;
      const boxW = tw + padX * 2;
      const accent = c.color || '#38bdf8';

      // Anchor dot
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, 7 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * scale;
      ctx.stroke();

      // Stem line
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.moveTo(0, -8 * scale);
      ctx.lineTo(0, -40 * scale);
      ctx.stroke();

      // Pill card
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      drawRoundedRect(ctx, -boxW / 2, -40 * scale - boxH, boxW, boxH, 12 * scale);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3 * scale;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, 0, -40 * scale - boxH / 2 + 1 * scale);
    }
    ctx.restore();
  }

  // ==========================================================
  // 2. TOP HUD / OPTIONAL VHS CAMCORDER OSD
  // ==========================================================
  if (isPs1) {
    if (showVhsOsd) {
      ctx.save();
      const osdSize = Math.round(52 * scale);
      const smallOsd = Math.round(40 * scale);
      const pad = 54 * scale;
      const jitterY = glitch > 0.1 ? (Math.sin(globalTime * 90) * 6 * glitch * scale) : 0;

      ctx.font = `400 ${osdSize}px "VT323", monospace`;
      ctx.textBaseline = 'top';

      const drawVhsText = (txt, x, y, align = 'left', color = '#e8f5e9') => {
        ctx.textAlign = align;
        ctx.fillStyle = 'rgba(255, 40, 40, 0.55)';
        ctx.fillText(txt, x + 2.5 * scale, y);
        ctx.fillStyle = 'rgba(40, 210, 255, 0.55)';
        ctx.fillText(txt, x - 2.5 * scale, y);
        ctx.fillStyle = color;
        ctx.fillText(txt, x, y);
      };

      const blink = Math.floor(globalTime * 2) % 2 === 0;
      drawVhsText(blink ? '▶ PLAY' : '  PLAY', pad, pad + jitterY, 'left', '#f1f5f9');

      ctx.font = `400 ${smallOsd}px "VT323", monospace`;
      drawVhsText('SP', pad, pad + 54 * scale + jitterY, 'left', '#cbd5e1');
      drawVhsText(vhsTapeLabel, width - pad, pad + jitterY, 'right', '#cbd5e1');

      const bottomY = height - 150 * scale;
      drawVhsText(vhsDate, pad, bottomY, 'left', '#e2e8f0');
      drawVhsText(formatTimecode(globalTime, fps), width - pad, bottomY, 'right', '#e2e8f0');
      ctx.restore();
    }
  } else {
    // Clean Blocky Isometric header pill + top timeline bar
    ctx.save();
    const pad = 44 * scale;
    const pct = totalDuration > 0 ? clamp(globalTime / totalDuration, 0, 1) : 0;

    // Subtle top progress track
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, 0, width, 8 * scale);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 0, width * pct, 8 * scale);

    if (title) {
      const fSize = Math.round(28 * scale);
      ctx.font = `800 ${fSize}px "Montserrat", "Inter", sans-serif`;
      const label = title.toUpperCase();
      const tw = ctx.measureText(label).width;
      const bw = Math.min(width - pad * 2, tw + 46 * scale);
      const bh = 56 * scale;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      drawRoundedRect(ctx, (width - bw) / 2, pad, bw, bh, 28 * scale);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2.5 * scale;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, width / 2, pad + bh / 2 + 1 * scale, bw - 30 * scale);
    }
    ctx.restore();
  }

  // ==========================================================
  // 3. DYNAMIC KINETIC WORD-BY-WORD SUBTITLES
  // ==========================================================
  if (showSubtitles && scene && scene.narration) {
    const caption = getActiveCaptionChunk(sceneWords, localTime, scene.narration, sceneDuration);
    if (caption && caption.chunk.length > 0) {
      ctx.save();
      const { chunk, activeWordIdx } = caption;
      const subY = isPs1 ? height * 0.77 : height * 0.75;

      if (isPs1) {
        // Retro VHS Subtitle Bar
        const fontSize = Math.round(64 * scale);
        ctx.font = `400 ${fontSize}px "VT323", monospace`;
        const wordsText = chunk.map((w) => w.word.toUpperCase());
        const spaceW = ctx.measureText(' ').width;
        const widths = wordsText.map((w) => ctx.measureText(w).width);
        const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * (widths.length - 1);

        const padX = 28 * scale;
        const boxH = 82 * scale;
        ctx.fillStyle = 'rgba(6, 10, 8, 0.76)';
        ctx.fillRect((width - totalW) / 2 - padX, subY - boxH / 2, totalW + padX * 2, boxH);

        let curX = (width - totalW) / 2;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        wordsText.forEach((w, idx) => {
          const isActive = idx === activeWordIdx;
          const color = isActive ? '#fef08a' : '#e2e8f0';
          ctx.fillStyle = 'rgba(255, 30, 30, 0.45)';
          ctx.fillText(w, curX + 2.5 * scale, subY + 2 * scale);
          ctx.fillStyle = 'rgba(0, 220, 255, 0.45)';
          ctx.fillText(w, curX - 2.5 * scale, subY + 2 * scale);
          ctx.fillStyle = color;
          ctx.fillText(w, curX, subY + 2 * scale);
          curX += widths[idx] + spaceW;
        });
      } else {
        // Punchy Bold Center Subtitles with Active Word Pop!
        const baseFont = Math.round(58 * scale);
        ctx.font = `900 ${baseFont}px "Montserrat", "Inter", sans-serif`;
        const wordsText = chunk.map((w) => w.word.toUpperCase());
        // Generous gap to account for 14px outline stroke + 1.18x active pop scale
        const spaceW = Math.max(ctx.measureText(' ').width * 2.1, 28 * scale);
        const widths = wordsText.map((w) => ctx.measureText(w).width);
        const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * (widths.length - 1);

        // Shrink slightly if chunk is wide
        const maxW = width * 0.86;
        const fitScale = totalW > maxW ? maxW / totalW : 1;

        ctx.translate(width / 2, subY);
        ctx.scale(fitScale, fitScale);

        let curX = -totalW / 2;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';

        wordsText.forEach((w, idx) => {
          const isActive = idx === activeWordIdx;
          const wordCenterX = curX + widths[idx] / 2;

          ctx.save();
          ctx.translate(wordCenterX, 0);
          if (isActive) {
            const wordAge = clamp((localTime - chunk[idx].start) / 0.12, 0, 1);
            const popS = 1 + (1 - wordAge) * 0.12 + 0.06;
            ctx.scale(popS, popS);
          }

          // Drop shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
          ctx.fillText(w, 0, 7 * scale);

          // Heavy dark outline
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 14 * scale;
          ctx.strokeText(w, 0, 0);

          // Fill
          ctx.fillStyle = isActive ? '#fde047' : '#ffffff';
          ctx.fillText(w, 0, 0);
          ctx.restore();

          curX += widths[idx] + spaceW;
        });
      }

      ctx.restore();
    }
  }

  // Dramatic twist dip-to-black transition
  if (dipBlack > 0.01) {
    ctx.save();
    ctx.fillStyle = '#05070c';
    ctx.globalAlpha = clamp(dipBlack, 0, 0.96);
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
