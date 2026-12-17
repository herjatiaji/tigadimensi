import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Languages,
  Layers,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Subtitles,
  Tv,
  Undo2,
  Volume2,
  Wand2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { TigadimensiEngine } from './engine/TigadimensiEngine.js';
import { audioBufferToWavBase64, renderMixedAudioBuffer } from './engine/sfxEngine.js';
import { applyStoryboardPatch, estimateTokens, evaluateStoryboardQA } from './engine/storyboardQA.js';

const COMPACT_PROMPT_FALLBACK = `You are a viral 3D Explainer Shorts Director outputting compact JSON for Tigadimensi.
Return ONLY valid raw JSON (no markdown, no explanation).

STYLES:
- "blocky-isometric" (orthographic isometric diorama, beveled blocks, bloom + tilt-shift DoF)
- "ps1-vhs" (perspective camera, low-res 216x384 aliased PS1 pixels, smooth bloom, optional VHS OSD)

ENTITY TYPES:
- diorama_stage, lab_room, cubic_tree, blocky_human (props: shirt, vest, labCoat, glasses)
- pistol, bullet, kevlar_weave, demon_core, geiger_counter, compound (props: { parts: [...] })
- shockwave, arrow_3d, particles, box, cylinder, sphere, cone, glb_model (props: { url })

ANIMATIONS (from/to in 0.0 - 1.0 scene progress):
- show, hide, pop_in, move_to (fromPos/toPos), rotate_to, scale_to
- pose (idle | aim | recoil | hold_screwdriver | slip_panic | shield_eyes | present)
- muzzle_flash, bullet_flight (fromPos/toPos, flatten), kevlar_impact (depthFrom/To, waveFrom/To)
- demon_core (gapFrom/To, slipFrom/To, critFrom/To), geiger (fromLevel/toLevel)
- pulse, burst, shake (strength), glitch (strength), flash (strength, color), dip_black

SFX TYPES:
- whoosh, pop, snap, gunshot, impact, metallic_clink, geiger, blue_flash, tension_drone`;

function resolveLocalizedStoryboard(sb, lang) {
  if (!sb) return null;
  const isEn = lang === 'en';
  return {
    ...sb,
    title: isEn ? (sb.title_en || sb.title) : (sb.title_id || sb.title),
    scenes: (sb.scenes || []).map((sc) => ({
      ...sc,
      narration: isEn ? (sc.narration_en || sc.narration) : (sc.narration_id || sc.narration),
    })),
  };
}

function formatSec(s) {
  const sec = Math.max(0, s || 0);
  const m = Math.floor(sec / 60);
  const rem = (sec % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${rem}`;
}

export default function App() {
  const webglCanvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const engineRef = useRef(null);
  const audioCtxRef = useRef(null);
  const audioSourceRef = useRef(null);
  const rafRef = useRef(null);
  const cancelExportRef = useRef(false);

  const [projects, setProjects] = useState([]);
  const [voices, setVoices] = useState([]);
  const [exportsList, setExportsList] = useState([]);

  const [rawStoryboard, setRawStoryboard] = useState(null);
  const [jsonDraft, setJsonDraft] = useState('');
  const [style, setStyle] = useState('blocky-isometric');
  const [language, setLanguage] = useState('en');
  const [voice, setVoice] = useState('en-US-ChristopherNeural');
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showVhsOsd, setShowVhsOsd] = useState(false);
  const [exportRes, setExportRes] = useState('1080');

  const [ttsMap, setTtsMap] = useState({});
  const [decodedVoices, setDecodedVoices] = useState({});
  const [mixedAudioBuffer, setMixedAudioBuffer] = useState(null);
  const [ttsReadyKey, setTtsReadyKey] = useState('');

  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(20);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [rightTab, setRightTab] = useState('ai');
  const [status, setStatus] = useState(null); // { type: 'info'|'success'|'error', text, url? }
  const [isGeneratingTts, setIsGeneratingTts] = useState(false);
  const [exportProgress, setExportProgress] = useState(null); // { pct, frame, total }

  // Reverse-Engineered AI Director & Surgical Patch state
  const [topicInput, setTopicInput] = useState('');
  const [aiProvider, setAiProvider] = useState('offline');
  const [aiModel, setAiModel] = useState('');
  const [aiApiKey, setAiApiKey] = useState('');
  const [aiBaseUrl, setAiBaseUrl] = useState('');
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [patchInput, setPatchInput] = useState('');
  const [isPatching, setIsPatching] = useState(false);
  const [undoStack, setUndoStack] = useState([]);
  const [livePromptSpec, setLivePromptSpec] = useState({ text: COMPACT_PROMPT_FALLBACK, tokens: 0 });
  const [lastTokenUsage, setLastTokenUsage] = useState(null);

  const activeStoryboard = useMemo(
    () => resolveLocalizedStoryboard(rawStoryboard, language),
    [rawStoryboard, language]
  );

  const qaReport = useMemo(() => evaluateStoryboardQA(activeStoryboard), [activeStoryboard]);

  // Fetch exact reverse-engineered compact system prompt when style/language changes
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/prompt-spec?style=${encodeURIComponent(style)}&language=${encodeURIComponent(language)}`);
        const d = await r.json();
        if (!cancelled && d.ok) {
          setLivePromptSpec({ text: d.systemPrompt, tokens: d.estimatedTokens });
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [style, language]);

  // ==========================================================
  // 1. INITIALIZE ENGINE & LOAD PROJECTS / VOICES
  // ==========================================================
  useEffect(() => {
    const engine = new TigadimensiEngine(webglCanvasRef.current, overlayCanvasRef.current);
    engineRef.current = engine;
    return () => {
      cancelAnimationFrame(rafRef.current);
      engine.dispose();
    };
  }, []);

  const refreshExports = useCallback(async () => {
    try {
      const r = await fetch('/api/exports');
      const d = await r.json();
      setExportsList(d.exports || []);
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [hRes, pRes] = await Promise.all([fetch('/api/health'), fetch('/api/projects')]);
        const hData = await hRes.json();
        const pData = await pRes.json();
        setVoices(hData.voices || []);
        const list = pData.projects || [];
        setProjects(list);
        if (list.length > 0) {
          selectProject(list[0]);
        }
        refreshExports();
      } catch (err) {
        setStatus({ type: 'error', text: `API connection failed: ${err.message}` });
      }
    })();
  }, [refreshExports]);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    cancelAnimationFrame(rafRef.current);
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {}
      audioSourceRef.current = null;
    }
  }, []);

  const selectProject = useCallback(
    (proj) => {
      stopPlayback();
      setRawStoryboard(proj);
      setJsonDraft(JSON.stringify(proj, null, 2));
      setStyle(proj.style || 'blocky-isometric');
      const lang = proj.language || 'en';
      setLanguage(lang);
      setVoice(lang === 'en' ? proj.voice_en || 'en-US-ChristopherNeural' : proj.voice_id || 'id-ID-ArdiNeural');
      setTtsMap({});
      setDecodedVoices({});
      setMixedAudioBuffer(null);
      setTtsReadyKey('');
      setCurrentTime(0);
      setStatus(null);
    },
    [stopPlayback]
  );

  // Sync storyboard & style into Three.js Engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !activeStoryboard) return;
    engine.loadStoryboard({ ...activeStoryboard, style });
    engine.showSubtitles = showSubtitles;
    engine.showVhsOsd = showVhsOsd;
    const tl = engine.computeTimeline(ttsMap, activeStoryboard);
    setTotalDuration(tl.totalDuration);
    const info = engine.renderAtTime(Math.min(currentTime, Math.max(0, tl.totalDuration - 0.01)), ttsMap);
    if (info) setActiveSceneIdx(info.activeSceneIndex);
  }, [activeStoryboard, style, ttsMap, showSubtitles, showVhsOsd]);

  // Render whenever scrubbing while paused
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !activeStoryboard || isPlaying) return;
    const info = engine.renderAtTime(currentTime, ttsMap);
    if (info) setActiveSceneIdx(info.activeSceneIndex);
  }, [currentTime, isPlaying, activeStoryboard, ttsMap]);

  // Switch language helper (updates default voice cleanly)
  const handleLanguageChange = (newLang) => {
    stopPlayback();
    setLanguage(newLang);
    if (newLang === 'en') {
      setVoice(rawStoryboard?.voice_en || 'en-US-ChristopherNeural');
    } else {
      setVoice(rawStoryboard?.voice_id || 'id-ID-ArdiNeural');
    }
    setTtsMap({});
    setDecodedVoices({});
    setMixedAudioBuffer(null);
    setTtsReadyKey('');
  };

  // ==========================================================
  // 2. GENERATE EDGE-TTS VOICEOVER + MIX WITH PROCEDURAL SFX
  // ==========================================================
  const ensureAudioContext = () => {
    if (!audioCtxRef.current) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtxRef.current = new AC();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const generateVoiceAndMix = useCallback(async () => {
    if (!activeStoryboard || !engineRef.current) return null;
    stopPlayback();
    setIsGeneratingTts(true);
    setStatus({ type: 'info', text: `Synthesizing neural voiceover (${voice}) & syncing subtitles...` });

    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: activeStoryboard.scenes.map((s) => ({
            id: s.id,
            narration: s.narration,
            duration: s.duration,
          })),
          voice,
          rate: activeStoryboard.rate || '+8%',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || 'TTS failed');

      const ac = ensureAudioContext();
      const nextTtsMap = {};
      const nextDecoded = {};

      for (const item of data.scenes) {
        let exactDur = item.duration;
        if (item.audioUrl) {
          const audioResp = await fetch(item.audioUrl);
          const arrBuf = await audioResp.arrayBuffer();
          const decoded = await ac.decodeAudioData(arrBuf.slice(0));
          nextDecoded[item.id] = decoded;
          exactDur = decoded.duration;
        }
        nextTtsMap[item.id] = {
          audioUrl: item.audioUrl,
          duration: exactDur,
          words: item.words || [],
        };
      }

      const tl = engineRef.current.computeTimeline(nextTtsMap);
      const mixed = await renderMixedAudioBuffer({
        segments: tl.segments,
        totalDuration: tl.totalDuration,
        style,
        decodedVoices: nextDecoded,
      });

      const key = `${activeStoryboard.id}|${language}|${voice}|${style}`;
      setTtsMap(nextTtsMap);
      setDecodedVoices(nextDecoded);
      setMixedAudioBuffer(mixed);
      setTotalDuration(tl.totalDuration);
      setTtsReadyKey(key);
      setStatus({
        type: 'success',
        text: `Voiceover & SFX ready! Total duration ${tl.totalDuration.toFixed(1)}s. Click Play or Export MP4.`,
      });
      return { ttsMap: nextTtsMap, decodedVoices: nextDecoded, mixed, timeline: tl };
    } catch (err) {
      setStatus({ type: 'error', text: `TTS synthesis failed: ${err.message}` });
      return null;
    } finally {
      setIsGeneratingTts(false);
    }
  }, [activeStoryboard, voice, language, style, stopPlayback]);

  // Re-mix audio when style toggles (adds/removes VHS lo-fi tape filter!) if voices already decoded
  useEffect(() => {
    if (!engineRef.current || !activeStoryboard || Object.keys(decodedVoices).length === 0) return;
    let cancelled = false;
    (async () => {
      const tl = engineRef.current.computeTimeline(ttsMap);
      const mixed = await renderMixedAudioBuffer({
        segments: tl.segments,
        totalDuration: tl.totalDuration,
        style,
        decodedVoices,
      });
      if (!cancelled) {
        setMixedAudioBuffer(mixed);
        setTtsReadyKey(`${activeStoryboard.id}|${language}|${voice}|${style}`);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [style]);

  // ==========================================================
  // 3. PLAYBACK ENGINE (LOCKSTEP AUDIO + 3D + SUBTITLES)
  // ==========================================================
  const handleTogglePlay = async () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    if (!engineRef.current || !activeStoryboard) return;

    const ac = ensureAudioContext();
    const tl = engineRef.current.computeTimeline(ttsMap);
    let bufferToPlay = mixedAudioBuffer;

    // Even before TTS is generated, play with procedural SFX immediately!
    if (!bufferToPlay) {
      bufferToPlay = await renderMixedAudioBuffer({
        segments: tl.segments,
        totalDuration: tl.totalDuration,
        style,
        decodedVoices,
      });
      setMixedAudioBuffer(bufferToPlay);
    }

    const startOffset = currentTime >= tl.totalDuration - 0.1 ? 0 : currentTime;
    const src = ac.createBufferSource();
    src.buffer = bufferToPlay;
    src.connect(ac.destination);
    src.start(0, startOffset);
    audioSourceRef.current = src;

    const anchorCtxTime = ac.currentTime;
    setIsPlaying(true);

    const tick = () => {
      const elapsed = ac.currentTime - anchorCtxTime;
      const t = startOffset + elapsed;
      if (t >= tl.totalDuration) {
        setCurrentTime(tl.totalDuration);
        engineRef.current?.renderAtTime(tl.totalDuration - 0.005, ttsMap);
        stopPlayback();
        return;
      }
      setCurrentTime(t);
      const info = engineRef.current?.renderAtTime(t, ttsMap);
      if (info) setActiveSceneIdx(info.activeSceneIndex);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  // ==========================================================
  // 4. DETERMINISTIC GPU -> FFMPEG MP4 EXPORTER
  // ==========================================================
  const handleExportMp4 = async () => {
    const engine = engineRef.current;
    if (!engine || !activeStoryboard) return;

    stopPlayback();
    cancelExportRef.current = false;

    const expectedKey = `${activeStoryboard.id}|${language}|${voice}|${style}`;
    let activeTtsMap = ttsMap;
    let activeMixed = mixedAudioBuffer;

    // Auto-generate TTS voiceover if not generated yet for current language/voice
    if (ttsReadyKey !== expectedKey || !activeMixed) {
      const res = await generateVoiceAndMix();
      if (res) {
        activeTtsMap = res.ttsMap;
        activeMixed = res.mixed;
      } else {
        // Fallback to procedural SFX-only if TTS fails
        const tl = engine.computeTimeline(activeTtsMap);
        activeMixed = await renderMixedAudioBuffer({
          segments: tl.segments,
          totalDuration: tl.totalDuration,
          style,
          decodedVoices,
        });
      }
    }

    const tl = engine.computeTimeline(activeTtsMap);
    const fps = activeStoryboard.fps || 30;
    const width = exportRes === '720' ? 720 : 1080;
    const height = exportRes === '720' ? 1280 : 1920;
    const totalFrames = Math.ceil(tl.totalDuration * fps);

    setExportProgress({ pct: 0, frame: 0, total: totalFrames });
    setStatus({ type: 'info', text: `Rendering ${totalFrames} frames (${width}×${height} @ ${fps}fps) on local GPU...` });

    let jobId = null;
    try {
      const audioBase64 = activeMixed ? audioBufferToWavBase64(activeMixed) : null;
      const startRes = await fetch('/api/export/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: `${activeStoryboard.id}_${style}_${language}`,
          width,
          height,
          fps,
          audioBase64,
        }),
      });
      const startData = await startRes.json();
      if (!startRes.ok || !startData.ok) throw new Error(startData.error || 'Failed to start FFmpeg');
      jobId = startData.jobId;

      // Switch engine cleanly to exact export resolution
      engine.resize(width, height);
      const compCanvas = document.createElement('canvas');
      compCanvas.width = width;
      compCanvas.height = height;
      const compCtx = compCanvas.getContext('2d');

      const BATCH_SIZE = 8;
      let batchChunks = [];

      const flushBatch = async () => {
        if (!batchChunks.length) return;
        const totalLen = batchChunks.reduce((s, u) => s + u.byteLength, 0);
        const merged = new Uint8Array(totalLen);
        let offset = 0;
        for (const u of batchChunks) {
          merged.set(u, offset);
          offset += u.byteLength;
        }
        batchChunks = [];
        const fRes = await fetch(`/api/export/frame/${jobId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: merged,
        });
        if (!fRes.ok) {
          const err = await fRes.json().catch(() => ({}));
          throw new Error(err.error || 'Frame upload failed');
        }
      };

      for (let f = 0; f < totalFrames; f++) {
        if (cancelExportRef.current) {
          await fetch(`/api/export/cancel/${jobId}`, { method: 'POST' });
          throw new Error('Export cancelled');
        }

        const t = f / fps;
        engine.renderAtTime(t, activeTtsMap);

        compCtx.drawImage(webglCanvasRef.current, 0, 0, width, height);
        compCtx.drawImage(overlayCanvasRef.current, 0, 0, width, height);

        const blob = await new Promise((resolve) => compCanvas.toBlob(resolve, 'image/jpeg', 0.93));
        const bytes = new Uint8Array(await blob.arrayBuffer());
        batchChunks.push(bytes);

        if (batchChunks.length >= BATCH_SIZE || f === totalFrames - 1) {
          await flushBatch();
          const pct = Math.round(((f + 1) / totalFrames) * 100);
          setExportProgress({ pct, frame: f + 1, total: totalFrames });
        }
      }

      setStatus({ type: 'info', text: 'Muxing H.264 video & AAC audio with FFmpeg...' });
      const finRes = await fetch(`/api/export/finish/${jobId}`, { method: 'POST' });
      const finData = await finRes.json();
      if (!finRes.ok || !finData.ok) throw new Error(finData.error || 'FFmpeg finish failed');

      const sizeMb = (finData.sizeBytes / (1024 * 1024)).toFixed(2);
      setStatus({
        type: 'success',
        text: `MP4 export complete! (${sizeMb} MB • ${finData.outFile})`,
        url: finData.url,
        outFile: finData.outFile,
      });
      refreshExports();
    } catch (err) {
      setStatus({ type: 'error', text: `Export failed: ${err.message}` });
    } finally {
      // Restore fast live preview resolution
      engine.resize(540, 960);
      engine.renderAtTime(currentTime, activeTtsMap);
      setExportProgress(null);
    }
  };

  // ==========================================================
  // 5. JSON STORYBOARD SAVE & NEW PROJECT
  // ==========================================================
  const handleApplyAndSaveJson = async () => {
    try {
      const parsed = JSON.parse(jsonDraft);
      if (!parsed.id || !Array.isArray(parsed.scenes)) {
        throw new Error('JSON must include an "id" field and a "scenes" array');
      }
      stopPlayback();
      const resp = await fetch(`/api/projects/${encodeURIComponent(parsed.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Save failed');

      setRawStoryboard(parsed);
      setStyle(parsed.style || style);
      setTtsMap({});
      setDecodedVoices({});
      setMixedAudioBuffer(null);
      setTtsReadyKey('');

      // Refresh project list
      const pRes = await fetch('/api/projects');
      const pData = await pRes.json();
      setProjects(pData.projects || []);
      setStatus({ type: 'success', text: `Storyboard "${parsed.id}" applied & saved!` });
    } catch (err) {
      setStatus({ type: 'error', text: `JSON Error: ${err.message}` });
    }
  };

  const handleCreateTemplate = () => {
    const id = `custom-${Date.now().toString().slice(-4)}`;
    const tpl = {
      id,
      title: 'New Low-Poly Topic',
      title_en: 'New Low-Poly Topic',
      title_id: 'Topik Baru Low-Poly',
      style,
      language,
      voice_id: 'id-ID-ArdiNeural',
      voice_en: 'en-US-ChristopherNeural',
      fps: 30,
      vhsDate: 'DEC 17 1997',
      vhsTapeLabel: 'TAPE #001',
      entities: [
        { id: 'stage', type: 'diorama_stage', pos: [0, 0, 0] },
        { id: 'hero', type: 'blocky_human', pos: [0, 0, 0], props: { shirt: '#38bdf8' } },
        { id: 'ring', type: 'shockwave', pos: [0, 1.2, 0], props: { color: '#fde047', maxScale: 3.5 }, visible: false },
      ],
      scenes: [
        {
          id: 'scene_1',
          duration: 4.0,
          narration: 'This is a token-efficient storyboard template ready for any topic.',
          narration_en: 'This is a token-efficient storyboard template ready for any topic.',
          narration_id: 'Ini adalah contoh storyboard hemat token yang siap kamu ubah ke topik apa saja.',
          camera: { pos: [5, 4.5, 5], target: [0, 1.1, 0], zoom: 1.1, move: 'slow-zoom-in' },
          sfx: [{ at: 0.1, type: 'pop' }],
          callouts: [{ text: 'READY TO EDIT', pos: [0, 2.3, 0], from: 0.1, color: '#38bdf8' }],
          actions: [
            { target: 'hero', anim: 'pop_in', from: 0, to: 0.35 },
            { target: 'hero', anim: 'pose', pose: 'present', from: 0.35, to: 1 },
            { target: 'ring', anim: 'pulse', from: 0.3, to: 0.9 },
          ],
        },
      ],
    };
    setRawStoryboard(tpl);
    setJsonDraft(JSON.stringify(tpl, null, 2));
    setRightTab('json');
    setStatus({ type: 'info', text: 'New template created. Edit JSON on the right panel and click Apply & Save.' });
  };

  // ==========================================================
  // 6. AI STORYBOARD GENERATOR & SURGICAL PATCH ENGINE
  // ==========================================================
  const handleGenerateStoryboard = async () => {
    if (!topicInput.trim()) {
      setStatus({ type: 'error', text: 'Enter a video topic first (e.g. Punctured Lithium Battery).' });
      return;
    }
    stopPlayback();
    setIsGeneratingStory(true);
    setStatus({ type: 'info', text: `Generating Curiosity-Loop 3D storyboard (${aiProvider})...` });
    try {
      const resp = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topicInput.trim(),
          style,
          language,
          provider: aiProvider,
          model: aiModel.trim(),
          apiKey: aiApiKey.trim(),
          baseUrl: aiBaseUrl.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || 'Generate failed');

      const pRes = await fetch('/api/projects');
      const pData = await pRes.json();
      setProjects(pData.projects || []);

      selectProject(data.storyboard);
      setLastTokenUsage({
        mode: 'full',
        provider: data.provider,
        input: data.usage?.inputTokens || 0,
        output: data.usage?.outputTokens || 0,
      });
      const qa = evaluateStoryboardQA(resolveLocalizedStoryboard(data.storyboard, language));
      setStatus({
        type: 'success',
        text: `Storyboard "${data.storyboard.title}" generated via ${data.provider}! QA ${qa.score}/10 • ~${qa.metrics.tokens} tok.`,
      });
    } catch (err) {
      setStatus({ type: 'error', text: `Generation failed: ${err.message}` });
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const handleApplySurgicalPatch = async () => {
    if (!rawStoryboard || !patchInput.trim()) return;
    stopPlayback();
    setIsPatching(true);
    try {
      let patchObj = null;
      let usage = null;
      let usedProvider = 'Manual JSON Patch (0 API Token)';

      const trimmed = patchInput.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        patchObj = JSON.parse(trimmed);
      } else {
        if (aiProvider === 'offline') {
          throw new Error(
            'For natural-language edits, choose Ollama / Gemini / OpenAI — or paste a JSON patch {"ops":[...]} directly from any AI chat.'
          );
        }
        setStatus({ type: 'info', text: `Requesting Surgical Patch (~150-300 tok) from ${aiProvider}...` });
        const resp = await fetch('/api/patch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyboard: rawStoryboard,
            instruction: trimmed,
            provider: aiProvider,
            model: aiModel.trim(),
            apiKey: aiApiKey.trim(),
            baseUrl: aiBaseUrl.trim(),
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) throw new Error(data.error || 'Patch failed');
        patchObj = data.patch;
        usage = data.usage;
        usedProvider = data.provider;
      }

      const { storyboard: patched, applied } = applyStoryboardPatch(rawStoryboard, patchObj);
      if (applied === 0) throw new Error('No patch operations matched the current storyboard.');

      // Push receipt to undo stack (CozyClay pattern)
      setUndoStack((prev) => [...prev.slice(-8), rawStoryboard]);

      await fetch(`/api/projects/${encodeURIComponent(patched.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patched),
      });

      setRawStoryboard(patched);
      setJsonDraft(JSON.stringify(patched, null, 2));
      setStyle(patched.style || style);
      setTtsMap({});
      setDecodedVoices({});
      setMixedAudioBuffer(null);
      setTtsReadyKey('');
      setPatchInput('');

      const patchTok = usage?.outputTokens || estimateTokens(patchObj);
      setLastTokenUsage({
        mode: 'patch',
        provider: usedProvider,
        input: usage?.inputTokens || 0,
        output: patchTok,
      });
      setStatus({
        type: 'success',
        text: `Surgical Patch applied (${applied} change${applied > 1 ? 's' : ''}, ~${patchTok} output tokens — saves ~80% tokens!).`,
      });
    } catch (err) {
      setStatus({ type: 'error', text: `Patch error: ${err.message}` });
    } finally {
      setIsPatching(false);
    }
  };

  const handleUndoPatch = async () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRawStoryboard(prev);
    setJsonDraft(JSON.stringify(prev, null, 2));
    setStyle(prev.style || style);
    await fetch(`/api/projects/${encodeURIComponent(prev.id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prev),
    });
    setStatus({ type: 'info', text: 'Reverted last patch (Undo Receipt).' });
  };

  const timeline = useMemo(() => {
    if (!engineRef.current || !activeStoryboard) return { segments: [], totalDuration: 0 };
    return engineRef.current.computeTimeline(ttsMap, activeStoryboard);
  }, [activeStoryboard, ttsMap]);

  return (
    <div className="studio-shell">
      {/* HEADER */}
      <header className="studio-header">
        <div className="brand">
          <div className="brand-icon">
            <Box size={18} />
          </div>
          <div>
            <h1>Tigadimensi</h1>
            <span>Local Low-Poly 3D Shorts Studio • Three.js + Edge-TTS + FFmpeg</span>
          </div>
        </div>

        <div className="header-controls">
          {/* Project Switcher */}
          <select
            id="project-select"
            name="project"
            className="select-input"
            value={rawStoryboard?.id || ''}
            onChange={(e) => {
              const found = projects.find((p) => p.id === e.target.value);
              if (found) selectProject(found);
            }}
            title="Select Storyboard"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {language === 'en' ? (p.title_en || p.title) : (p.title_id || p.title)} ({p.style === 'ps1-vhs' ? 'PS1 VHS' : 'Blocky Iso'})
              </option>
            ))}
          </select>

          {/* Dual-Style Switcher */}
          <div className="segmented" title="Switch 3D Style Live">
            <button
              className={style === 'blocky-isometric' ? 'active' : ''}
              onClick={() => setStyle('blocky-isometric')}
            >
              <Layers size={14} /> Blocky Isometric
            </button>
            <button
              className={style === 'ps1-vhs' ? 'active ps1' : ''}
              onClick={() => setStyle('ps1-vhs')}
            >
              <Tv size={14} /> PS1 VHS
            </button>
          </div>

          {/* Language Toggle */}
          <div className="segmented" title="Narration & Subtitle Language">
            <button className={language === 'en' ? 'active' : ''} onClick={() => handleLanguageChange('en')}>
              <Languages size={13} /> EN
            </button>
            <button className={language === 'id' ? 'active' : ''} onClick={() => handleLanguageChange('id')}>
              ID
            </button>
          </div>

          {/* Voice Selector */}
          <select
            id="voice-select"
            name="voice"
            className="select-input"
            value={voice}
            onChange={(e) => {
              setVoice(e.target.value);
              setTtsReadyKey('');
            }}
            style={{ maxWidth: 195 }}
            title="Edge-TTS Narrator Voice"
          >
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          {/* Generate TTS Button */}
          <button
            className="btn"
            onClick={generateVoiceAndMix}
            disabled={isGeneratingTts || Boolean(exportProgress)}
          >
            <Mic size={14} /> {isGeneratingTts ? 'Synthesizing...' : 'Generate Voice'}
          </button>

          {/* Export Resolution & MP4 Button */}
          <select
            id="resolution-select"
            name="resolution"
            className="select-input"
            value={exportRes}
            onChange={(e) => setExportRes(e.target.value)}
            disabled={Boolean(exportProgress)}
          >
            <option value="1080">1080×1920 HD</option>
            <option value="720">720×1280 Fast</option>
          </select>

          {exportProgress ? (
            <button
              className="btn btn-danger"
              onClick={() => {
                cancelExportRef.current = true;
              }}
            >
              <X size={14} /> Cancel ({exportProgress.pct}%)
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={handleExportMp4}
              disabled={isGeneratingTts || !activeStoryboard}
            >
              <Film size={14} /> Export MP4
            </button>
          )}
        </div>
      </header>

      {/* BODY */}
      <div className="studio-body">
        {/* LEFT PANEL: SCENE BEATS & EXPORTS */}
        <aside className="panel">
          <div className="panel-header">
            <span>Beats ({timeline.segments.length})</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {style === 'ps1-vhs' && (
                <button
                  className="btn"
                  style={{ padding: '4px 8px', fontSize: 11 }}
                  onClick={() => setShowVhsOsd((v) => !v)}
                  title="Toggle VHS Camcorder OSD & Scanlines"
                >
                  <Tv size={12} /> {showVhsOsd ? 'VHS OSD' : 'Clean PS1'}
                </button>
              )}
              <button
                className="btn"
                style={{ padding: '4px 8px', fontSize: 11 }}
                onClick={() => setShowSubtitles((s) => !s)}
                title="Toggle Subtitles"
              >
                <Subtitles size={13} /> {showSubtitles ? 'Sub ON' : 'Sub OFF'}
              </button>
            </div>
          </div>

          <div className="panel-scroll">
            {timeline.segments.map((seg, idx) => (
              <div
                key={seg.scene.id}
                className={`scene-card ${idx === activeSceneIdx ? 'active' : ''}`}
                onClick={() => {
                  stopPlayback();
                  setCurrentTime(seg.start + 0.05);
                }}
              >
                <div className="scene-card-top">
                  <span className="scene-badge">
                    #{idx + 1} {seg.scene.id}
                  </span>
                  <span className="scene-dur">
                    {seg.start.toFixed(1)}s – {seg.end.toFixed(1)}s
                  </span>
                </div>
                <p className="scene-text">{seg.scene.narration}</p>
                <div className="tag-row">
                  <span className="tag">{seg.scene.camera?.move || 'static'}</span>
                  {(seg.scene.sfx || []).map((fx, i) => (
                    <span key={i} className="tag sfx">
                      ♪ {fx.type}
                    </span>
                  ))}
                  {seg.words?.length > 0 && <span className="tag">TTS synced</span>}
                </div>
              </div>
            ))}
          </div>

          <div className="exports-list">
            <div className="mini-label" style={{ fontWeight: 700, marginBottom: 2 }}>
              <Download size={12} /> Rendered MP4 Exports ({exportsList.length})
            </div>
            {exportsList.length === 0 ? (
              <div className="mini-label">No exports yet. Click Export MP4 above.</div>
            ) : (
              exportsList.slice(0, 6).map((ex) => (
                <div key={ex.name} className="export-item">
                  <a href={ex.url} target="_blank" rel="noreferrer" title={ex.name}>
                    {ex.name}
                  </a>
                  <span style={{ color: '#94a3b8', flexShrink: 0 }}>
                    {(ex.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                  </span>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* CENTER STAGE: 9:16 VERTICAL LIVE VIEWPORT */}
        <main className="stage-column">
          <div className={`viewport-frame ${style === 'ps1-vhs' ? 'ps1-border' : ''}`}>
            <canvas ref={webglCanvasRef} className="viewport-canvas" />
            <canvas ref={overlayCanvasRef} className="viewport-canvas" />
          </div>

          {/* Transport Bar */}
          <div className="transport-bar">
            <div className="transport-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button className="btn btn-primary" onClick={handleTogglePlay} disabled={Boolean(exportProgress)}>
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    stopPlayback();
                    setCurrentTime(0);
                  }}
                  title="Restart"
                >
                  <RotateCcw size={14} />
                </button>
                <span className="mini-label">
                  <Volume2 size={13} /> {ttsReadyKey ? 'Voice + SFX Ready' : 'SFX Ready (Click Generate Voice for TTS)'}
                </span>
              </div>
              <div className="time-readout">
                {formatSec(currentTime)} / {formatSec(totalDuration)}
              </div>
            </div>

            <div className="scrubber-wrap">
              <input
                id="timeline-scrubber"
                name="timeline"
                type="range"
                className="scrubber"
                min={0}
                max={Math.max(0.1, totalDuration)}
                step={0.033}
                value={currentTime}
                disabled={Boolean(exportProgress)}
                onChange={(e) => {
                  if (isPlaying) stopPlayback();
                  setCurrentTime(parseFloat(e.target.value));
                }}
              />
            </div>

            {exportProgress && (
              <div>
                <div className="mini-label" style={{ justifyContent: 'space-between' }}>
                  <span>Rendering GPU → FFmpeg MP4</span>
                  <span>
                    Frame {exportProgress.frame}/{exportProgress.total} ({exportProgress.pct}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${exportProgress.pct}%` }} />
                </div>
              </div>
            )}
          </div>

          {status && (
            <div className={`status-banner ${status.type}`}>
              <span>{status.text}</span>
              {status.url && (
                <a href={status.url} download={status.outFile} target="_blank" rel="noreferrer">
                  Download MP4
                </a>
              )}
            </div>
          )}
        </main>

        {/* RIGHT PANEL: AI DIRECTOR, SURGICAL PATCH, QA GATE & JSON EDITOR */}
        <aside className="panel right">
          <div className="tab-bar">
            <button className={rightTab === 'ai' ? 'active' : ''} onClick={() => setRightTab('ai')}>
              <Zap size={12} style={{ verticalAlign: -1, marginRight: 3 }} />
              AI Gen
            </button>
            <button className={rightTab === 'json' ? 'active' : ''} onClick={() => setRightTab('json')}>
              Scene JSON
            </button>
            <button className={rightTab === 'prompt' ? 'active' : ''} onClick={() => setRightTab('prompt')}>
              <Sparkles size={12} style={{ verticalAlign: -1, marginRight: 3 }} />
              Prompt ({livePromptSpec.tokens || 460}t)
            </button>
          </div>

          {/* Zero-Token QA Gate & Token Efficiency Meter */}
          <div className="qa-bar">
            <div className="qa-row">
              <span className={`qa-pill ${qaReport.passed ? 'pass' : 'warn'}`}>
                <CheckCircle2 size={11} /> QA {qaReport.score}/10
              </span>
              <span className="token-pill" title="Estimated JSON size vs. writing raw Three.js / Blender code from scratch">
                ~{qaReport.metrics.tokens} tok ({qaReport.metrics.savingsMultiplier}× savings)
              </span>
            </div>
            {qaReport.issues.length > 0 && (
              <div className="qa-issues">• {qaReport.issues[0]}</div>
            )}
            {lastTokenUsage && (
              <div className="mini-label" style={{ fontSize: 10, color: '#94a3b8' }}>
                Last {lastTokenUsage.mode}: {lastTokenUsage.provider} ({lastTokenUsage.input} in / {lastTokenUsage.output} out tok)
              </div>
            )}
          </div>

          {rightTab === 'ai' ? (
            <div className="panel-scroll">
              {/* 1. Topic to 3D Storyboard Generator */}
              <div className="ai-card">
                <div className="ai-card-title">
                  <span>
                    <Wand2 size={13} style={{ verticalAlign: -2, marginRight: 5, color: '#38bdf8' }} />
                    Generate New Video (Curiosity-Loop)
                  </span>
                </div>
                <input
                  id="topic-input"
                  name="topic"
                  className="text-input"
                  placeholder="e.g. Punctured Lithium Battery..."
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                />
                <div className="chip-row">
                  <button className="chip-btn" onClick={() => setTopicInput('Punctured Lithium Battery')}>
                    Punctured Lithium Battery
                  </button>
                  <button className="chip-btn" onClick={() => setTopicInput('Titan Submarine Implosion')}>
                    Titan Submarine Implosion
                  </button>
                </div>

                <select
                  id="ai-provider-select"
                  name="aiProvider"
                  className="select-input"
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value)}
                >
                  <option value="offline">Offline Compound Synth (0 Tokens / Instant)</option>
                  <option value="ollama">Ollama Local (Free on Device)</option>
                  <option value="gemini">Google Gemini API (BYOK)</option>
                  <option value="openai">OpenAI / OpenRouter / Groq (BYOK)</option>
                </select>

                {aiProvider !== 'offline' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <input
                      id="ai-model-input"
                      name="aiModel"
                      className="text-input"
                      placeholder={
                        aiProvider === 'ollama'
                          ? 'Model (default: qwen2.5:7b)'
                          : aiProvider === 'gemini'
                            ? 'Model (default: gemini-2.5-flash)'
                            : 'Model (default: gpt-4o-mini)'
                      }
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                    />
                    {aiProvider !== 'ollama' && (
                      <input
                        id="ai-apikey-input"
                        name="aiApiKey"
                        type="password"
                        className="text-input"
                        placeholder="API Key (or set GEMINI_API_KEY / OPENAI_API_KEY env)"
                        value={aiApiKey}
                        onChange={(e) => setAiApiKey(e.target.value)}
                      />
                    )}
                    {(aiProvider === 'ollama' || aiProvider === 'openai') && (
                      <input
                        id="ai-baseurl-input"
                        name="aiBaseUrl"
                        className="text-input"
                        placeholder={
                          aiProvider === 'ollama'
                            ? 'Base URL (default: http://127.0.0.1:11434)'
                            : 'Base URL (default: https://api.openai.com/v1)'
                        }
                        value={aiBaseUrl}
                        onChange={(e) => setAiBaseUrl(e.target.value)}
                      />
                    )}
                  </div>
                )}

                <button
                  className="btn btn-primary"
                  style={{ justifyContent: 'center' }}
                  onClick={handleGenerateStoryboard}
                  disabled={isGeneratingStory}
                >
                  <Zap size={14} /> {isGeneratingStory ? 'Generating...' : 'Generate 3D Storyboard'}
                </button>
              </div>

              {/* 2. Surgical Patch Mode (Qwen3.5 + CozyClay pattern: ~80% token savings) */}
              <div className="ai-card">
                <div className="ai-card-title">
                  <span>
                    <Wrench size={13} style={{ verticalAlign: -2, marginRight: 5, color: '#4ade80' }} />
                    Surgical Patch Edit (~80% Token Savings)
                  </span>
                  {undoStack.length > 0 && (
                    <button
                      className="chip-btn"
                      onClick={handleUndoPatch}
                      title="Revert last patch (Undo Receipt)"
                    >
                      <Undo2 size={10} style={{ verticalAlign: -1, marginRight: 3 }} />
                      Undo ({undoStack.length})
                    </button>
                  )}
                </div>
                <textarea
                  id="surgical-patch-input"
                  name="surgicalPatch"
                  className="json-editor"
                  style={{ minHeight: 95, flex: 'none' }}
                  spellCheck={false}
                  placeholder={
                    'Type a short revision (via Ollama/Gemini) OR paste a JSON Patch:\n{"ops":[{"op":"setMeta","fields":{"title":"New Title"}}]}'
                  }
                  value={patchInput}
                  onChange={(e) => setPatchInput(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-success"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={handleApplySurgicalPatch}
                    disabled={isPatching || !patchInput.trim()}
                  >
                    <Wrench size={13} /> {isPatching ? 'Patching...' : 'Apply Surgical Patch'}
                  </button>
                </div>
              </div>
            </div>
          ) : rightTab === 'json' ? (
            <div className="panel-scroll" style={{ overflow: 'hidden' }}>
              <textarea
                id="storyboard-json"
                name="storyboardJson"
                className="json-editor"
                spellCheck={false}
                value={jsonDraft}
                onChange={(e) => setJsonDraft(e.target.value)}
              />
              <div className="editor-actions">
                <button className="btn btn-success" style={{ flex: 1 }} onClick={handleApplyAndSaveJson}>
                  <Save size={14} /> Apply &amp; Save JSON
                </button>
                <button className="btn" onClick={handleCreateTemplate} title="Create New Storyboard Template">
                  <Plus size={14} /> New
                </button>
              </div>
            </div>
          ) : (
            <div className="panel-scroll" style={{ overflow: 'hidden' }}>
              <div className="prompt-box">{livePromptSpec.text}</div>
              <div className="editor-actions">
                <button
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    navigator.clipboard?.writeText(livePromptSpec.text);
                    setStatus({
                      type: 'success',
                      text: `Compact prompt (~${livePromptSpec.tokens} tokens) copied! Paste into any AI chat.`,
                    });
                  }}
                >
                  <Copy size={14} /> Copy Compact Prompt (~{livePromptSpec.tokens} tok)
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
