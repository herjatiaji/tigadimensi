import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import ffmpegPath from 'ffmpeg-static';
import {
  buildDirectorSystemPrompt,
  buildOfflineCuriosityStoryboard,
  buildSurgicalPatchPrompt,
  callLLM,
} from './promptEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const STORYBOARDS_DIR = path.join(ROOT_DIR, 'storyboards');
const EXPORTS_DIR = path.join(ROOT_DIR, 'exports');
const TTS_CACHE_DIR = path.join(__dirname, 'tts-cache');
const TMP_DIR = path.join(__dirname, 'tmp');

for (const dir of [STORYBOARDS_DIR, EXPORTS_DIR, TTS_CACHE_DIR, TMP_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/exports', express.static(EXPORTS_DIR));
app.use('/tts-cache', express.static(TTS_CACHE_DIR));

const VOICES = [
  { id: 'id-ID-ArdiNeural', label: 'Indonesia — Ardi (Male, Calm Narrator)', lang: 'id' },
  { id: 'id-ID-GadisNeural', label: 'Indonesia — Gadis (Female, Clear)', lang: 'id' },
  { id: 'en-US-ChristopherNeural', label: 'English — Christopher (ZackD Style Male)', lang: 'en' },
  { id: 'en-US-AndrewNeural', label: 'English — Andrew (Warm Narrator)', lang: 'en' },
  { id: 'en-US-GuyNeural', label: 'English — Guy (Documentary)', lang: 'en' },
  { id: 'en-US-AriaNeural', label: 'English — Aria (Female)', lang: 'en' },
];

// Active FFmpeg streaming export jobs
const exportJobs = new Map();

function runEdgeTts({ text, voice, rate, outMp3, outJson }) {
  return new Promise((resolve, reject) => {
    const py = spawn('python', [path.join(__dirname, 'tts_worker.py')], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    py.stdout.on('data', (d) => (stdout += d.toString('utf8')));
    py.stderr.on('data', (d) => (stderr += d.toString('utf8')));
    py.on('error', reject);
    py.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`edge-tts failed (code ${code}): ${stderr || stdout}`));
      }
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch (err) {
        reject(new Error(`Failed to parse TTS JSON: ${err.message}\n${stdout}`));
      }
    });
    py.stdin.write(
      JSON.stringify({
        text,
        voice,
        rate,
        out_mp3: outMp3,
        out_json: outJson,
      })
    );
    py.stdin.end();
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ffmpeg: Boolean(ffmpegPath),
    voices: VOICES,
  });
});

app.get('/api/prompt-spec', (req, res) => {
  const style = req.query.style === 'ps1-vhs' ? 'ps1-vhs' : 'blocky-isometric';
  const language = req.query.language === 'en' ? 'en' : 'id';
  const systemPrompt = buildDirectorSystemPrompt({ style, language });
  res.json({
    ok: true,
    style,
    language,
    systemPrompt,
    estimatedTokens: Math.ceil(systemPrompt.length / 3.7),
  });
});

app.post('/api/generate', async (req, res) => {
  try {
    const {
      topic = '',
      style = 'blocky-isometric',
      language = 'id',
      provider = 'offline',
      model = '',
      apiKey = '',
      baseUrl = '',
    } = req.body || {};

    if (!topic.trim()) {
      return res.status(400).json({ error: 'Topik tidak boleh kosong.' });
    }

    let storyboard;
    let usage = { inputTokens: 0, outputTokens: 0 };
    let usedProvider = 'Offline Compound Synth (0 Token)';

    if (provider === 'offline') {
      storyboard = buildOfflineCuriosityStoryboard({ topic, style, language });
    } else {
      const system = buildDirectorSystemPrompt({ style, language });
      const user = `Topic: "${topic.trim()}"\nCreate a viral 5-beat 3D explainer storyboard JSON in ${language === 'en' ? 'English' : 'Bahasa Indonesia'} using style "${style}".`;
      const llmRes = await callLLM({ provider, model, apiKey, baseUrl, system, user });
      storyboard = llmRes.json;
      usage = llmRes.usage;
      usedProvider = llmRes.provider;
    }

    // Ensure valid slug ID & defaults
    const safeId = (storyboard.id || topic)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || `story-${Date.now().toString().slice(-4)}`;
    storyboard.id = safeId;
    storyboard.style = storyboard.style || style;
    storyboard.language = storyboard.language || language;
    storyboard.fps = storyboard.fps || 30;
    storyboard.voice_id = storyboard.voice_id || 'id-ID-ArdiNeural';
    storyboard.voice_en = storyboard.voice_en || 'en-US-ChristopherNeural';

    const filePath = path.join(STORYBOARDS_DIR, `${safeId}.json`);
    fs.writeFileSync(filePath, JSON.stringify(storyboard, null, 2), 'utf8');

    res.json({
      ok: true,
      storyboard,
      usage,
      provider: usedProvider,
      filePath,
    });
  } catch (err) {
    console.error('[GENERATE ERROR]', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/patch', async (req, res) => {
  try {
    const {
      storyboard,
      instruction = '',
      provider = 'ollama',
      model = '',
      apiKey = '',
      baseUrl = '',
    } = req.body || {};

    if (!storyboard || !instruction.trim()) {
      return res.status(400).json({ error: 'Storyboard dan instruksi edit diperlukan.' });
    }

    const { system, user } = buildSurgicalPatchPrompt(storyboard, instruction.trim());
    const llmRes = await callLLM({ provider, model, apiKey, baseUrl, system, user });

    res.json({
      ok: true,
      patch: llmRes.json,
      usage: llmRes.usage,
      provider: llmRes.provider,
    });
  } catch (err) {
    console.error('[PATCH ERROR]', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects', (_req, res) => {
  try {
    const files = fs
      .readdirSync(STORYBOARDS_DIR)
      .filter((f) => f.endsWith('.json'))
      .sort();
    const projects = files.map((f) => {
      const full = path.join(STORYBOARDS_DIR, f);
      const data = JSON.parse(fs.readFileSync(full, 'utf8'));
      return data;
    });
    res.json({ projects });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id', (req, res) => {
  try {
    const safeId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) return res.status(400).json({ error: 'Invalid project id' });
    const filePath = path.join(STORYBOARDS_DIR, `${safeId}.json`);
    const body = { ...req.body, id: safeId };
    fs.writeFileSync(filePath, JSON.stringify(body, null, 2), 'utf8');
    res.json({ ok: true, id: safeId, filePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const { scenes = [], voice = 'id-ID-ArdiNeural', rate = '+8%' } = req.body || {};
    const results = [];

    for (const sc of scenes) {
      const text = (sc.narration || '').trim();
      if (!text) {
        results.push({
          id: sc.id,
          audioUrl: null,
          duration: sc.duration || 2.5,
          words: [],
        });
        continue;
      }

      const hash = crypto
        .createHash('sha256')
        .update(`${voice}|${rate}|${text}`)
        .digest('hex')
        .slice(0, 16);

      const mp3Name = `${hash}.mp3`;
      const jsonName = `${hash}.json`;
      const mp3Path = path.join(TTS_CACHE_DIR, mp3Name);
      const jsonPath = path.join(TTS_CACHE_DIR, jsonName);

      let meta;
      if (fs.existsSync(mp3Path) && fs.existsSync(jsonPath)) {
        meta = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      } else {
        meta = await runEdgeTts({
          text,
          voice,
          rate,
          outMp3: mp3Path,
          outJson: jsonPath,
        });
      }

      results.push({
        id: sc.id,
        audioUrl: `/tts-cache/${mp3Name}`,
        duration: meta.duration,
        words: meta.words || [],
      });
    }

    res.json({ ok: true, voice, rate, scenes: results });
  } catch (err) {
    console.error('[TTS ERROR]', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/export/start', (req, res) => {
  try {
    const {
      filename = 'tigadimensi-video',
      width = 1080,
      height = 1920,
      fps = 30,
      audioBase64 = null,
    } = req.body || {};

    if (!ffmpegPath) {
      return res.status(500).json({ error: 'ffmpeg-static binary not found' });
    }

    const jobId = crypto.randomBytes(6).toString('hex');
    const safeName = filename.replace(/[^a-zA-Z0-9_-]/g, '_');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const outFile = `${safeName}_${stamp}.mp4`;
    const outPath = path.join(EXPORTS_DIR, outFile);

    let wavPath = null;
    if (audioBase64) {
      wavPath = path.join(TMP_DIR, `${jobId}.wav`);
      fs.writeFileSync(wavPath, Buffer.from(audioBase64, 'base64'));
    }

    const args = [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(fps),
      '-i', 'pipe:0',
    ];

    if (wavPath) {
      args.push('-i', wavPath);
    }

    args.push(
      '-vf', `scale=${width}:${height}:flags=lanczos`,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '22',
      '-maxrate', '6M',
      '-bufsize', '12M',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart'
    );

    if (wavPath) {
      args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
    }

    args.push(outPath);

    const ff = spawn(ffmpegPath, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stderrLog = '';
    ff.stderr.on('data', (chunk) => {
      stderrLog += chunk.toString('utf8');
      if (stderrLog.length > 16000) stderrLog = stderrLog.slice(-16000);
    });

    const closePromise = new Promise((resolve, reject) => {
      ff.on('error', reject);
      ff.on('close', (code) => {
        if (wavPath && fs.existsSync(wavPath)) {
          try { fs.unlinkSync(wavPath); } catch {}
        }
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg exited with code ${code}: ${stderrLog.slice(-1200)}`));
      });
    });

    exportJobs.set(jobId, {
      ff,
      outFile,
      outPath,
      wavPath,
      framesWritten: 0,
      closePromise,
    });

    res.json({ ok: true, jobId, outFile });
  } catch (err) {
    console.error('[EXPORT START ERROR]', err);
    res.status(500).json({ error: err.message });
  }
});

app.post(
  '/api/export/frame/:jobId',
  express.raw({ type: 'application/octet-stream', limit: '25mb' }),
  async (req, res) => {
    const job = exportJobs.get(req.params.jobId);
    if (!job) return res.status(404).json({ error: 'Export job not found' });
    if (!req.body || !req.body.length) {
      return res.status(400).json({ error: 'Empty frame buffer' });
    }

    try {
      const ok = job.ff.stdin.write(req.body);
      job.framesWritten += 1;
      if (!ok) {
        await new Promise((resolve) => job.ff.stdin.once('drain', resolve));
      }
      res.json({ ok: true, framesWritten: job.framesWritten });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

app.post('/api/export/finish/:jobId', async (req, res) => {
  const job = exportJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Export job not found' });

  try {
    job.ff.stdin.end();
    await job.closePromise;
    exportJobs.delete(req.params.jobId);
    const stat = fs.statSync(job.outPath);
    res.json({
      ok: true,
      outFile: job.outFile,
      url: `/exports/${job.outFile}`,
      filePath: job.outPath,
      sizeBytes: stat.size,
      framesWritten: job.framesWritten,
    });
  } catch (err) {
    exportJobs.delete(req.params.jobId);
    console.error('[EXPORT FINISH ERROR]', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/export/cancel/:jobId', (req, res) => {
  const job = exportJobs.get(req.params.jobId);
  if (job) {
    try { job.ff.kill('SIGKILL'); } catch {}
    if (job.wavPath && fs.existsSync(job.wavPath)) {
      try { fs.unlinkSync(job.wavPath); } catch {}
    }
    exportJobs.delete(req.params.jobId);
  }
  res.json({ ok: true });
});

app.get('/api/exports', (_req, res) => {
  try {
    const files = fs
      .readdirSync(EXPORTS_DIR)
      .filter((f) => f.endsWith('.mp4'))
      .map((f) => {
        const full = path.join(EXPORTS_DIR, f);
        const st = fs.statSync(full);
        return {
          name: f,
          url: `/exports/${f}`,
          filePath: full,
          sizeBytes: st.size,
          modifiedAt: st.mtime.toISOString(),
        };
      })
      .sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : -1));
    res.json({ exports: files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, '127.0.0.1', () => {
  console.log(`Tigadimensi API running on http://127.0.0.1:${PORT}`);
  console.log(`FFmpeg binary: ${ffmpegPath}`);
});
