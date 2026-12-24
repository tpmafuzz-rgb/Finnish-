import express from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import {
  ALL_CURRICULUM_AUDIO_PHRASES,
  normalizeFinnishPhrase,
} from "./src/data/audioCatalog.ts";

dotenv.config();

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function hasValidGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "MY_GEMINI_API_KEY" && key.length > 10);
}

const ai = hasValidGeminiKey()
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

const ttsAi = hasValidGeminiKey()
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

function sanitizeText(value: unknown, maxLen = 500): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { status?: unknown; statusCode?: unknown; message?: unknown; error?: { code?: unknown; message?: unknown } };
  const status = Number(e.status ?? e.statusCode ?? 0);
  return status === 429 || e.error?.code === "too_many_requests" || String(e.message ?? "").includes("429");
}

function isDailyQuotaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const text = JSON.stringify(err).toLowerCase();
  return text.includes("per day") || text.includes("daily");
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const e = err as { status?: unknown; statusCode?: unknown };
      const status = Number(e?.status ?? e?.statusCode ?? 0);
      const isTransient = (status === 503 || status === 429) && !isDailyQuotaError(err);
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

// Track temporary cooldowns for models that returned HTTP 429 daily quota limits
const modelCooldownUntil = new Map<string, number>();

function isModelCoolingDown(model: string): boolean {
  const until = modelCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function recordModelRateLimitCooldown(model: string, err: unknown): void {
  const daily = isDailyQuotaError(err);
  // Pause daily-exhausted models for 15 minutes (re-checked after restart or cooldown)
  // and per-minute rate-limited models for 30 seconds.
  const durationMs = daily ? 15 * 60 * 1000 : 30 * 1000;
  modelCooldownUntil.set(model, Date.now() + durationMs);
}

function hasValidElevenLabsKey(): boolean {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  return Boolean(key && key.length > 10 && !key.startsWith("MY_"));
}

function getActiveTtsProvider(): "elevenlabs" | "gemini" | "none" {
  if (hasValidElevenLabsKey()) return "elevenlabs";
  if (hasValidGeminiKey()) return "gemini";
  return "none";
}

const ELEVENLABS_VOICE_MAP: Record<string, string> = {
  Kore: "EXAVITQu4vr4xnSDxMaL", // Sarah — warm & calm female
  Zephyr: "XB0fDUnXU5powFXDhCwa", // Charlotte — bright & crisp female
  Charon: "JBFqnCBsd6RMkjVDRZzb", // George — deep & steady male
  Puck: "TX3LPaxmHKxFdv7VOQHJ", // Liam — friendly & relaxed
};

function getElevenLabsVoiceId(voice: string): string {
  const custom = process.env.ELEVENLABS_VOICE_ID?.trim();
  if (voice === "Kore" && custom && /^[a-zA-Z0-9_-]{8,40}$/.test(custom)) {
    return custom;
  }
  return ELEVENLABS_VOICE_MAP[voice] || ELEVENLABS_VOICE_MAP.Kore;
}

const ALLOWED_TTS_VOICES = new Set(["Kore", "Zephyr", "Charon", "Puck"]);
const AUDIO_DIR = path.resolve(__dirname, "public", "audio");
const MANIFEST_PATH = path.join(AUDIO_DIR, "manifest.json");
const SAFE_AUDIO_FILENAME = /^[a-f0-9]{16}(?:_slow)?\.mp3$/;

const TEACHER_STYLE_PROMPT =
  "Speak as a warm, patient, supportive native Finnish-as-a-second-language teacher from Helsinki helping an absolute beginner understand every sound clearly. Articulate each word distinctly with tiny natural pauses between words so non-native ears can follow effortlessly: keep Finnish front vowels ä, ö, and y completely pure and unmistakable from a, o, and u; tap or lightly roll r; hold double vowels (aa, ää, ee, ii, oo, öö, uu, yy) and double consonants (kk, pp, tt, ss, ll, nn, mm, rr) noticeably longer than single sounds; place gentle, clear stress on the first syllable of every word. Avoid rushing, swallowing word endings, or sounding robotic.";

type DiskAudioEntry = {
  key: string;
  text: string;
  provider: "elevenlabs" | "gemini";
  voice: string;
  model: string;
  normalUrl: string;
  slowUrl: string;
  packNormal?: string;
  packSlow?: string;
  createdAt: string;
};

type ManifestData = {
  version: number;
  entries: Record<string, DiskAudioEntry>;
};

let audioManifest: ManifestData = { version: 1, entries: {} };
let ffmpegAvailable: boolean | null = null;

function ensureAudioDir(): void {
  if (!fs.existsSync(AUDIO_DIR)) {
    fs.mkdirSync(AUDIO_DIR, { recursive: true });
  }
}

function resolveSafeAudioFile(filename: string): string | null {
  if (!SAFE_AUDIO_FILENAME.test(filename)) return null;
  const resolved = path.resolve(AUDIO_DIR, filename);
  if (!resolved.startsWith(AUDIO_DIR + path.sep)) return null;
  return resolved;
}

function makeAudioKey(provider: "elevenlabs" | "gemini", voice: string, text: string): string {
  return `${provider}:${voice}:${normalizeFinnishPhrase(text)}`;
}

function makeAudioHash(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex").slice(0, 16);
}

function loadManifest(): void {
  ensureAudioDir();
  const valid: Record<string, DiskAudioEntry> = {};

  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      const raw = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as ManifestData;
      if (raw && typeof raw === "object" && raw.entries && typeof raw.entries === "object") {
        for (const [k, entry] of Object.entries(raw.entries)) {
          if (!entry || typeof entry.normalUrl !== "string" || typeof entry.slowUrl !== "string") continue;
          const normalFile = path.basename(entry.normalUrl);
          const slowFile = path.basename(entry.slowUrl);
          const normalPath = resolveSafeAudioFile(normalFile);
          const slowPath = resolveSafeAudioFile(slowFile);
          if (normalPath && slowPath && fs.existsSync(normalPath) && fs.existsSync(slowPath)) {
            valid[k] = entry;
          }
        }
      }
    } catch (err) {
      console.warn("Could not load audio manifest:", err instanceof Error ? err.message : "parse error");
    }
  }

  // Clean up stale temp files and reconcile any valid MP3 + slow MP3 pairs on disk
  let dirty = false;
  try {
    const fileList = fs.readdirSync(AUDIO_DIR);
    const fileSet = new Set(fileList);

    for (const file of fileList) {
      if (/\.input\.(wav|mp3)$/.test(file) || /^manifest\.\d+\.tmp$/.test(file)) {
        const tmpFile = path.resolve(AUDIO_DIR, file);
        if (tmpFile.startsWith(AUDIO_DIR + path.sep)) {
          try {
            fs.unlinkSync(tmpFile);
          } catch {
            // Safe cleanup
          }
        }
      }
    }

    for (const phrase of ALL_CURRICULUM_AUDIO_PHRASES) {
      const norm = normalizeFinnishPhrase(phrase);
      for (const provider of ["elevenlabs", "gemini"] as const) {
        for (const voice of ALLOWED_TTS_VOICES) {
          const key = makeAudioKey(provider, voice, norm);
          if (valid[key]) continue;
          const hash = makeAudioHash(key);
          const normalFile = `${hash}.mp3`;
          const slowFile = `${hash}_slow.mp3`;
          if (fileSet.has(normalFile) && fileSet.has(slowFile)) {
            valid[key] = {
              key,
              text: norm,
              provider,
              voice,
              model: provider === "elevenlabs" ? "eleven_multilingual_v2" : "gemini-3.8-flash-tts",
              normalUrl: `/audio/${normalFile}`,
              slowUrl: `/audio/${slowFile}`,
              createdAt: new Date().toISOString(),
            };
            dirty = true;
          }
        }
      }
    }
  } catch (err) {
    console.warn("Audio manifest reconciliation warning:", err instanceof Error ? err.message : "unknown error");
  }

  audioManifest = { version: 1, entries: valid };
  if (dirty) {
    try {
      saveManifest();
    } catch {
      // Safe no-op
    }
  }
}

function saveManifest(): void {
  ensureAudioDir();
  const tmpPath = path.join(AUDIO_DIR, `manifest.${process.pid}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(audioManifest, null, 2), "utf8");
  fs.renameSync(tmpPath, MANIFEST_PATH);
}

async function checkFfmpegAvailable(): Promise<boolean> {
  if (ffmpegAvailable !== null) return ffmpegAvailable;
  try {
    await execFileAsync("ffmpeg", ["-version"], { timeout: 5000 });
    ffmpegAvailable = true;
  } catch {
    ffmpegAvailable = false;
  }
  return ffmpegAvailable;
}

async function masterAndSaveAudioFiles(
  key: string,
  text: string,
  provider: "elevenlabs" | "gemini",
  voice: string,
  model: string,
  rawBuffer: Buffer,
  rawExt: "mp3" | "wav"
): Promise<DiskAudioEntry | null> {
  const hasFfmpeg = await checkFfmpegAvailable();
  if (!hasFfmpeg) return null;

  ensureAudioDir();
  const hash = makeAudioHash(key);
  const normalFilename = `${hash}.mp3`;
  const slowFilename = `${hash}_slow.mp3`;
  const normalPath = resolveSafeAudioFile(normalFilename);
  const slowPath = resolveSafeAudioFile(slowFilename);
  const tmpInputPath = path.resolve(AUDIO_DIR, `${hash}.input.${rawExt}`);

  if (!normalPath || !slowPath || !tmpInputPath.startsWith(AUDIO_DIR + path.sep)) {
    return null;
  }

  try {
    fs.writeFileSync(tmpInputPath, rawBuffer);

    // Master normal clip: gentle low-cut + subtle presence clarity for Finnish consonants/vowels + loudness normalization
    const normalFilter =
      "highpass=f=80,equalizer=f=3000:t=q:w=1.2:g=2,loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.08";
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-i",
        tmpInputPath,
        "-vn",
        "-af",
        normalFilter,
        "-ar",
        "44100",
        "-ac",
        "1",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "96k",
        normalPath,
      ],
      { timeout: 20000 }
    );

    // Create dedicated pitch-preserved slow teacher clip (0.68x natural speed, works natively on all phones & browsers)
    const slowFilter =
      "atempo=0.68,highpass=f=80,equalizer=f=3000:t=q:w=1.2:g=2,loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.10";
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-i",
        tmpInputPath,
        "-vn",
        "-af",
        slowFilter,
        "-ar",
        "44100",
        "-ac",
        "1",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "96k",
        slowPath,
      ],
      { timeout: 20000 }
    );

    const entry: DiskAudioEntry = {
      key,
      text: normalizeFinnishPhrase(text),
      provider,
      voice,
      model,
      normalUrl: `/audio/${normalFilename}`,
      slowUrl: `/audio/${slowFilename}`,
      createdAt: new Date().toISOString(),
    };
    audioManifest.entries[key] = entry;
    saveManifest();
    return entry;
  } catch (err) {
    console.warn("ffmpeg audio mastering failed:", err instanceof Error ? err.message : "unknown error");
    return null;
  } finally {
    try {
      if (fs.existsSync(tmpInputPath)) fs.unlinkSync(tmpInputPath);
    } catch {
      // Safe cleanup
    }
  }
}

function findDiskAudioEntry(
  voice: string,
  normalizedText: string,
  preferElevenLabs: boolean
): DiskAudioEntry | null {
  if (preferElevenLabs) {
    const elKey = makeAudioKey("elevenlabs", voice, normalizedText);
    if (audioManifest.entries[elKey]) return audioManifest.entries[elKey];
    return null;
  }
  const elKey = makeAudioKey("elevenlabs", voice, normalizedText);
  if (audioManifest.entries[elKey]) return audioManifest.entries[elKey];
  const gmKey = makeAudioKey("gemini", voice, normalizedText);
  if (audioManifest.entries[gmKey]) return audioManifest.entries[gmKey];
  return null;
}

function countCachedPhrases(voice: string, activeProvider: "elevenlabs" | "gemini" | "none"): {
  cachedForVoice: number;
  cachedAnyVoice: number;
} {
  let cachedForVoice = 0;
  let cachedAnyVoice = 0;
  const allEntries = Object.values(audioManifest.entries);

  for (const phrase of ALL_CURRICULUM_AUDIO_PHRASES) {
    const normalized = normalizeFinnishPhrase(phrase);
    const hasForVoice =
      activeProvider === "elevenlabs"
        ? Boolean(audioManifest.entries[makeAudioKey("elevenlabs", voice, normalized)])
        : Boolean(
            audioManifest.entries[makeAudioKey("elevenlabs", voice, normalized)] ||
              audioManifest.entries[makeAudioKey("gemini", voice, normalized)]
          );
    if (hasForVoice) cachedForVoice++;

    const hasAny = allEntries.some((e) => e.text === normalized);
    if (hasAny) cachedAnyVoice++;
  }
  return { cachedForVoice, cachedAnyVoice };
}

loadManifest();

const TTS_CACHE_MAX = 300;
type TtsCacheEntry = {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  model: string;
  source: "elevenlabs" | "gemini-tts";
};
const ttsServerCache = new Map<string, TtsCacheEntry>();

function setTtsCache(key: string, val: TtsCacheEntry) {
  if (ttsServerCache.has(key)) {
    ttsServerCache.delete(key);
  } else if (ttsServerCache.size >= TTS_CACHE_MAX) {
    const oldestKey = ttsServerCache.keys().next().value;
    if (oldestKey) ttsServerCache.delete(oldestKey);
  }
  ttsServerCache.set(key, val);
}

function getWavDurationSeconds(buf: Buffer): number {
  try {
    if (buf.length < 44 || buf.subarray(0, 4).toString("ascii") !== "RIFF") {
      return 0;
    }
    const byteRate = buf.readUInt32LE(28);
    if (!byteRate) return 0;
    let off = 12;
    while (off + 8 <= buf.length) {
      const id = buf.subarray(off, off + 4).toString("ascii");
      const sz = buf.readUInt32LE(off + 4);
      if (id === "data") return Number((sz / byteRate).toFixed(2));
      off += 8 + sz + (sz % 2);
    }
  } catch {
    // Ignore parse errors safely
  }
  return 0;
}

let lastElevenLabsDiag: { status: number; code?: string; message?: string } | null = null;

async function synthesizeWithElevenLabs(
  normalizedText: string,
  voice: string
): Promise<{
  entry?: TtsCacheEntry;
  rawBuffer?: Buffer;
  rateLimited?: boolean;
  authFailed?: boolean;
  errorDetail?: string;
}> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) return {};

  const voiceId = getElevenLabsVoiceId(voice);
  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`;
  const attempts = [
    { model_id: "eleven_multilingual_v2", includeLanguageCode: false },
    { model_id: "eleven_flash_v2_5", includeLanguageCode: true },
  ];

  let rateLimited = false;
  let authFailed = false;
  let errorDetail: string | undefined;

  for (const attempt of attempts) {
    try {
      const body: Record<string, unknown> = {
        text: normalizedText,
        model_id: attempt.model_id,
        voice_settings: {
          stability: 0.72,
          similarity_boost: 0.8,
          style: 0.08,
          use_speaker_boost: true,
          speed: 0.85,
        },
      };
      if (attempt.includeLanguageCode) {
        body.language_code = "fi";
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Accept: "audio/mpeg",
          "Content-Type": "application/json",
          "xi-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });

      if (response.ok) {
        lastElevenLabsDiag = { status: 200 };
        const arrBuf = await response.arrayBuffer();
        if (arrBuf.byteLength > 256) {
          const rawBuffer = Buffer.from(arrBuf);
          return {
            rawBuffer,
            entry: {
              audioBase64: rawBuffer.toString("base64"),
              mimeType: "audio/mpeg",
              durationSec: 0,
              model: attempt.model_id,
              source: "elevenlabs",
            },
          };
        }
      } else {
        let code: string | undefined;
        let msg: string | undefined;
        try {
          const raw = (await response.json()) as {
            detail?: { status?: string; message?: string; code?: string } | string;
          };
          if (typeof raw?.detail === "string") {
            msg = raw.detail.slice(0, 180);
          } else if (raw?.detail && typeof raw.detail === "object") {
            code = typeof raw.detail.status === "string" ? raw.detail.status.slice(0, 60) : raw.detail.code?.slice(0, 60);
            msg = typeof raw.detail.message === "string" ? raw.detail.message.slice(0, 180) : undefined;
          }
        } catch {
          // Ignore non-JSON body safely
        }
        lastElevenLabsDiag = { status: response.status, code, message: msg };
        errorDetail = msg || code || `HTTP ${response.status}`;
        console.warn(`ElevenLabs TTS HTTP ${response.status} (${code || "error"}) on ${attempt.model_id}: ${msg || ""}`);

        if (response.status === 401 || response.status === 403) {
          authFailed = true;
          break; // Do not retry second model with an unauthorized/restricted key
        }
        if (response.status === 429) {
          rateLimited = true;
          break;
        }
      }
    } catch (err) {
      errorDetail = err instanceof Error ? err.message : "network error";
      console.warn(
        `ElevenLabs TTS request failed on ${attempt.model_id}:`,
        errorDetail
      );
    }
  }

  return { rateLimited, authFailed, errorDetail };
}

async function generateAndPersistSpeech(
  normalizedText: string,
  voice: string,
  options: { strictElevenLabs?: boolean } = {}
): Promise<{
  diskEntry?: DiskAudioEntry;
  fallback?: TtsCacheEntry;
  rateLimited?: boolean;
  authFailed?: boolean;
  errorDetail?: string;
  unavailable?: boolean;
}> {
  const useElevenLabs = hasValidElevenLabsKey();
  if (!useElevenLabs && !ttsAi) {
    return { unavailable: true };
  }

  // Always check disk manifest first so pre-downloaded clips never hit API quota
  const existing = findDiskAudioEntry(voice, normalizedText, useElevenLabs);
  if (existing) {
    return { diskEntry: existing };
  }

  let sawRateLimit = false;

  if (useElevenLabs) {
    const elResult = await synthesizeWithElevenLabs(normalizedText, voice);
    if (elResult.entry && elResult.rawBuffer) {
      const key = makeAudioKey("elevenlabs", voice, normalizedText);
      const diskEntry = await masterAndSaveAudioFiles(
        key,
        normalizedText,
        "elevenlabs",
        voice,
        elResult.entry.model,
        elResult.rawBuffer,
        "mp3"
      );
      if (diskEntry) return { diskEntry };
      setTtsCache(`fi-v3:${key}`, elResult.entry);
      return { fallback: elResult.entry };
    }
    if (options.strictElevenLabs) {
      return {
        rateLimited: elResult.rateLimited,
        authFailed: elResult.authFailed,
        errorDetail: elResult.errorDetail,
      };
    }
    if (elResult.rateLimited) sawRateLimit = true;

    // Seamless fallback to an already-saved Gemini disk clip before calling Gemini API
    const existingGemini = audioManifest.entries[makeAudioKey("gemini", voice, normalizedText)];
    if (existingGemini) {
      return { diskEntry: existingGemini };
    }
  }

  if (ttsAi) {
    const modelsToTry = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"] as const;
    for (const model of modelsToTry) {
      if (isModelCoolingDown(model)) {
        sawRateLimit = true;
        continue;
      }
      try {
        const interaction = await withRetry(
          () =>
            withTimeout(
              ttsAi.interactions.create(
                {
                  model,
                  input: [
                    {
                      type: "text",
                      text: normalizedText,
                      annotations: [
                        {
                          type: "speech_metadata",
                          style: TEACHER_STYLE_PROMPT,
                        },
                      ],
                    },
                  ],
                  response_format: { type: "audio" },
                  generation_config: {
                    speech_config: [
                      {
                        language: "fi-FI",
                        voice,
                      },
                    ],
                  },
                  store: false,
                },
                {
                  retries: { strategy: "none" },
                  timeout_ms: 35000,
                }
              ),
              40000,
              `Gemini TTS (${model})`
            ),
          1
        );

        const audio = interaction.output_audio;
        if (audio?.data) {
          const mimeType = audio.mime_type || "audio/wav";
          const rawBuf = Buffer.from(audio.data, "base64");
          const key = makeAudioKey("gemini", voice, normalizedText);
          const diskEntry = await masterAndSaveAudioFiles(
            key,
            normalizedText,
            "gemini",
            voice,
            model,
            rawBuf,
            "wav"
          );
          if (diskEntry) return { diskEntry };

          const entry: TtsCacheEntry = {
            audioBase64: audio.data,
            mimeType,
            durationSec: getWavDurationSeconds(rawBuf),
            model,
            source: "gemini-tts",
          };
          setTtsCache(`fi-v3:${key}`, entry);
          return { fallback: entry };
        }
      } catch (err) {
        if (isRateLimitError(err)) {
          sawRateLimit = true;
          recordModelRateLimitCooldown(model, err);
          console.warn(
            `Gemini TTS rate limited on ${model}${isDailyQuotaError(err) ? " (daily quota)" : ""}, skipping temporarily.`
          );
          continue;
        }
        console.warn(
          `Gemini TTS unavailable on ${model}:`,
          err instanceof Error ? err.message : "unknown error"
        );
      }
    }
  }

  return { rateLimited: sawRateLimit };
}

type PredownloadJobState = {
  inProgress: boolean;
  stopRequested: boolean;
  voice: string;
  currentIndex: number;
  currentTotal: number;
  generatedThisRun: number;
  lastError: string | null;
  lastCompletedAt: string | null;
};

const predownloadState: PredownloadJobState = {
  inProgress: false,
  stopRequested: false,
  voice: "Kore",
  currentIndex: 0,
  currentTotal: ALL_CURRICULUM_AUDIO_PHRASES.length,
  generatedThisRun: 0,
  lastError: null,
  lastCompletedAt: null,
};

async function runPredownloadJob(voice: string): Promise<void> {
  const activeProvider = getActiveTtsProvider();
  const useElevenLabs = activeProvider === "elevenlabs";
  const missing = ALL_CURRICULUM_AUDIO_PHRASES.filter(
    (phrase) => !findDiskAudioEntry(voice, normalizeFinnishPhrase(phrase), useElevenLabs)
  );

  predownloadState.inProgress = true;
  predownloadState.stopRequested = false;
  predownloadState.voice = voice;
  predownloadState.currentIndex = ALL_CURRICULUM_AUDIO_PHRASES.length - missing.length;
  predownloadState.currentTotal = ALL_CURRICULUM_AUDIO_PHRASES.length;
  predownloadState.generatedThisRun = 0;
  predownloadState.lastError = null;

  try {
    for (const phrase of missing) {
      if (predownloadState.stopRequested) {
        predownloadState.lastError = "Download paused by user. Saved clips remain available offline.";
        break;
      }

      const result = await generateAndPersistSpeech(normalizeFinnishPhrase(phrase), voice, {
        strictElevenLabs: useElevenLabs,
      });
      if (result.diskEntry || result.fallback) {
        predownloadState.currentIndex += 1;
        predownloadState.generatedThisRun += 1;
      } else if (result.authFailed) {
        predownloadState.lastError = `ElevenLabs rejected the API key or permissions (${result.errorDetail || "check key & Text-to-Speech permission"}). Existing saved phrases continue playing normally.`;
        break;
      } else if (result.rateLimited) {
        predownloadState.lastError = useElevenLabs
          ? `ElevenLabs limit reached (${result.errorDetail || "rate limit or quota"}). All downloaded phrases are saved permanently.`
          : "Daily Free Tier Gemini TTS limit reached. Add ELEVENLABS_API_KEY in Settings > Secrets to download all 193 phrases at once, or resume after the daily reset.";
        break;
      } else if (result.unavailable) {
        predownloadState.lastError = "No TTS provider is configured in Settings > Secrets.";
        break;
      } else {
        predownloadState.lastError = result.errorDetail
          ? `Audio service error: ${result.errorDetail}. Saved clips remain ready.`
          : "Audio service returned an error. Saved clips remain ready; try again shortly.";
        break;
      }

      // Gentle pacing so APIs never spike
      await new Promise((r) => setTimeout(r, useElevenLabs ? 200 : 350));
    }

    if (!predownloadState.lastError && !predownloadState.stopRequested) {
      predownloadState.lastCompletedAt = new Date().toISOString();
    }
  } finally {
    predownloadState.inProgress = false;
    predownloadState.stopRequested = false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "6mb" }));

  // Serve pre-downloaded & dynamically mastered Finnish teacher MP3s with byte-range support (iOS Safari safe)
  ensureAudioDir();
  app.use(
    "/audio",
    express.static(AUDIO_DIR, {
      maxAge: "30d",
      acceptRanges: true,
      index: false,
      dotfiles: "ignore",
    })
  );
  const distAudioDir = path.resolve(__dirname, "dist", "audio");
  if (fs.existsSync(distAudioDir)) {
    app.use(
      "/audio",
      express.static(distAudioDir, {
        maxAge: "30d",
        acceptRanges: true,
        index: false,
        dotfiles: "ignore",
      })
    );
  }

  // Health & AI availability check (never exposes secrets)
  app.get("/api/health", (_req, res) => {
    const activeProvider = getActiveTtsProvider();
    const { cachedAnyVoice } = countCachedPhrases("Kore", activeProvider);
    res.json({
      ok: true,
      aiAvailable: Boolean(ai),
      ttsProvider: activeProvider,
      elevenLabsConfigured: hasValidElevenLabsKey(),
      totalCurriculumPhrases: ALL_CURRICULUM_AUDIO_PHRASES.length,
      cachedCurriculumPhrases: cachedAnyVoice,
    });
  });

  // Static manifest for instant zero-API-call playback of pre-downloaded MP3 + slow MP3 pairs
  app.get("/api/audio/manifest", (_req, res) => {
    const activeProvider = getActiveTtsProvider();
    res.setHeader("Cache-Control", "no-store");
    res.json({
      provider: activeProvider,
      totalCurriculumPhrases: ALL_CURRICULUM_AUDIO_PHRASES.length,
      entries: audioManifest.entries,
    });
  });

  // Progress & status for offline curriculum audio pre-download
  app.get("/api/audio/status", (req, res) => {
    const requestedVoice = sanitizeText(req.query?.voice, 24);
    const voice = ALLOWED_TTS_VOICES.has(requestedVoice) ? requestedVoice : "Kore";
    const activeProvider = getActiveTtsProvider();
    const { cachedForVoice, cachedAnyVoice } = countCachedPhrases(voice, activeProvider);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      provider: activeProvider,
      elevenLabsConfigured: hasValidElevenLabsKey(),
      geminiConfigured: hasValidGeminiKey(),
      voice,
      totalPhrases: ALL_CURRICULUM_AUDIO_PHRASES.length,
      cachedForVoice,
      cachedAnyVoice,
      inProgress: predownloadState.inProgress,
      currentIndex: predownloadState.currentIndex,
      currentTotal: predownloadState.currentTotal,
      generatedThisRun: predownloadState.generatedThisRun,
      lastError: predownloadState.lastError,
      lastCompletedAt: predownloadState.lastCompletedAt,
      elevenLabsDiag: lastElevenLabsDiag,
    });
  });

  // Start background sequential pre-download for all curriculum phrases
  app.post("/api/audio/predownload", (req, res) => {
    const requestedVoice = sanitizeText(req.body?.voice, 24);
    const voice = ALLOWED_TTS_VOICES.has(requestedVoice) ? requestedVoice : "Kore";
    const activeProvider = getActiveTtsProvider();

    if (activeProvider === "none") {
      return res.status(503).json({
        error: "No voice API key is configured in Settings > Secrets.",
      });
    }

    if (predownloadState.inProgress) {
      return res.json({
        started: false,
        inProgress: true,
        message: "A pre-download job is already running.",
      });
    }

    void runPredownloadJob(voice);
    return res.json({
      started: true,
      inProgress: true,
      provider: activeProvider,
      voice,
      totalPhrases: ALL_CURRICULUM_AUDIO_PHRASES.length,
    });
  });

  app.post("/api/audio/predownload/stop", (_req, res) => {
    if (predownloadState.inProgress) {
      predownloadState.stopRequested = true;
    }
    return res.json({ ok: true, stopping: predownloadState.inProgress });
  });

  // Guided Finnish conversation practice partner
  app.post("/api/practice/chat", async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: "AI practice partner is currently unavailable. You can continue using the prepared beginner dialogues.",
      });
    }

    const scenarioTitle = sanitizeText(req.body?.scenarioTitle, 120);
    const learnerGoal = sanitizeText(req.body?.learnerGoal, 240);
    const userMessage = sanitizeText(req.body?.userMessage, 400);
    const rawHistory = Array.isArray(req.body?.messages) ? req.body.messages.slice(-8) : [];

    if (!scenarioTitle || !userMessage) {
      return res.status(400).json({ error: "Scenario title and message are required." });
    }

    const formattedHistory = rawHistory
      .map((m: unknown) => {
        if (!m || typeof m !== "object") return null;
        const role = (m as { role?: unknown }).role === "user" ? "Learner" : "Partner";
        const text = sanitizeText((m as { text?: unknown }).text, 300);
        return text ? `${role}: ${text}` : null;
      })
      .filter(Boolean)
      .join("\n");

    const systemInstruction = `You are a warm, patient Finnish language practice partner for an international university student who speaks IELTS 6 English and is an absolute beginner in Finnish (working toward practical A1 communication).
Scenario: ${scenarioTitle}
Goal: ${learnerGoal || "Practice simple everyday Finnish politely."}

Rules:
1. Respond in natural, short, beginner-level Finnish (1 to 2 simple sentences, accurate spelling including ä and ö).
2. Explain any feedback gently in clear English. Never shame the learner for mistakes, spelling, or trying English words—encourage their effort and give 1 helpful correction or tip if needed.
3. Provide a simple beginner pronunciation guide for English speakers as a rough aid (never claim it is exact).
4. Provide 2-3 short, natural Finnish reply ideas with English meanings so the learner never feels stuck.
5. Never invent official Finnish government, immigration, university policy, or emergency/healthcare rules.`;

    const prompt = `${formattedHistory ? `Recent conversation:\n${formattedHistory}\n\n` : ""}Learner's new message: "${userMessage}"

Respond as the Finnish conversation partner in this scenario and return structured JSON.`;

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                finnishReply: {
                  type: Type.STRING,
                  description: "The partner's short, natural beginner Finnish reply.",
                },
                englishTranslation: {
                  type: Type.STRING,
                  description: "Accurate English translation of finnishReply.",
                },
                pronunciationGuide: {
                  type: Type.STRING,
                  description: "Approximate beginner pronunciation aid for English speakers.",
                },
                feedback: {
                  type: Type.STRING,
                  description: "Warm, gentle English feedback on the learner's message (1-2 short sentences).",
                },
                suggestedReplies: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      fi: { type: Type.STRING },
                      en: { type: Type.STRING },
                    },
                    required: ["fi", "en"],
                  },
                  description: "2 to 3 simple Finnish reply options for the learner.",
                },
              },
              required: [
                "finnishReply",
                "englishTranslation",
                "pronunciationGuide",
                "feedback",
                "suggestedReplies",
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json(parsed);
    } catch (err) {
      console.error("Gemini practice chat error:", err);
      return res.status(503).json({
        error: "The AI practice partner is temporarily busy. You can switch to Guided Dialogue mode right away or try again in a moment.",
      });
    }
  });

  // Phrase / grammar breakdown helper
  app.post("/api/practice/explain", async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: "AI explanations are unavailable right now.",
      });
    }

    const finnishText = sanitizeText(req.body?.finnishText, 240);
    const context = sanitizeText(req.body?.context, 200);

    if (!finnishText) {
      return res.status(400).json({ error: "Finnish phrase is required." });
    }

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Explain this Finnish phrase for an absolute beginner moving to Finland as a student: "${finnishText}". ${context ? `Context: ${context}.` : ""} Keep explanations concise, practical, and encouraging.`,
          config: {
            systemInstruction:
              "Explain Finnish words and simple grammar in clear IELTS-6-friendly English. Highlight vowel/consonant length or ä/ö sounds if relevant. Do not overwhelm with linguistic jargon.",
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                literalMeaning: { type: Type.STRING },
                wordByWord: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      meaning: { type: Type.STRING },
                      note: { type: Type.STRING },
                    },
                    required: ["word", "meaning", "note"],
                  },
                },
                pronunciationTip: { type: Type.STRING },
                usageTip: { type: Type.STRING },
              },
              required: ["literalMeaning", "wordByWord", "pronunciationTip", "usageTip"],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json(parsed);
    } catch (err) {
      console.error("Gemini explain error:", err);
      return res.status(503).json({
        error: "Extra phrase explanations are temporarily busy. Check the English translation and pronunciation guide below, or try again in a moment.",
      });
    }
  });

  // Finnish Teacher Text-to-Speech (Disk-cached MP3 + dedicated 0.68x slow MP3, with ElevenLabs -> Gemini TTS fallback)
  app.post("/api/tts", async (req, res) => {
    const text = sanitizeText(req.body?.text, 240);
    const requestedVoice = sanitizeText(req.body?.voice, 24);
    const voice = ALLOWED_TTS_VOICES.has(requestedVoice) ? requestedVoice : "Kore";

    if (!text) {
      return res.status(400).json({ error: "Text is required." });
    }

    const normalizedText = normalizeFinnishPhrase(text);
    const useElevenLabs = hasValidElevenLabsKey();
    const existingDisk = findDiskAudioEntry(voice, normalizedText, useElevenLabs);
    if (existingDisk) {
      return res.json({
        normalUrl: existingDisk.normalUrl,
        slowUrl: existingDisk.slowUrl,
        source: existingDisk.provider === "elevenlabs" ? "elevenlabs" : "gemini-tts",
        model: existingDisk.model,
        voice: existingDisk.voice,
        cached: true,
      });
    }

    // Check in-memory fallback cache (only hit when ffmpeg wasn't available)
    const activeProvider = useElevenLabs ? "elevenlabs" : "gemini";
    const memKey = `fi-v3:${makeAudioKey(activeProvider, voice, normalizedText)}`;
    const memCached = ttsServerCache.get(memKey);
    if (memCached) {
      setTtsCache(memKey, memCached);
      return res.json({
        ...memCached,
        voice,
        cached: true,
      });
    }

    const result = await generateAndPersistSpeech(normalizedText, voice);
    if (result.diskEntry) {
      return res.json({
        normalUrl: result.diskEntry.normalUrl,
        slowUrl: result.diskEntry.slowUrl,
        source: result.diskEntry.provider === "elevenlabs" ? "elevenlabs" : "gemini-tts",
        model: result.diskEntry.model,
        voice: result.diskEntry.voice,
        cached: false,
      });
    }

    if (result.fallback) {
      return res.json({
        ...result.fallback,
        voice,
        cached: false,
      });
    }

    if (result.unavailable) {
      return res.status(503).json({
        code: "unavailable",
        error: "AI teacher audio is unavailable right now.",
      });
    }

    if (result.rateLimited) {
      return res.status(429).json({
        code: "rate_limited",
        error:
          "Daily AI teacher audio limit reached on the current key. Pre-downloaded phrases continue playing normally. Add ELEVENLABS_API_KEY or a billing-enabled Gemini key in Settings > Secrets to generate more phrases.",
      });
    }

    return res.status(503).json({
      code: "tts_failed",
      error: "AI teacher audio could not be generated right now. Please try again in a moment.",
    });
  });

  // Optional recorded audio transcription & gentle pronunciation check
  app.post("/api/pronunciation/check", async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: "Speech assessment is unavailable right now. You can replay your own recording and compare it with the guide.",
      });
    }

    const audioBase64 = typeof req.body?.audioBase64 === "string" ? req.body.audioBase64 : "";
    const mimeType = sanitizeText(req.body?.mimeType, 50);
    const targetFinnish = sanitizeText(req.body?.targetFinnish, 160);

    const allowedMimeTypes = ["audio/webm", "audio/mp4", "audio/wav", "audio/ogg", "audio/mpeg"];
    const baseMime = mimeType.split(";")[0].trim();

    if (!audioBase64 || audioBase64.length > 5_000_000 || !allowedMimeTypes.includes(baseMime) || !targetFinnish) {
      return res.status(400).json({ error: "Valid audio recording and target phrase are required." });
    }

    try {
      const transcribeInteraction = await withRetry(() =>
        ttsAi!.interactions.create(
          {
            model: "gemini-3.5-transcribe",
            input: [
              {
                type: "audio",
                mime_type: baseMime,
                data: audioBase64,
              },
              {
                type: "text",
                text: `Transcribe the spoken Finnish audio accurately. Expected beginner target phrase: "${targetFinnish}". If there is only silence or unclear noise, reply with "[unclear]".`,
              },
            ],
            store: false,
          },
          {
            retries: { strategy: "none" },
            timeout_ms: 25000,
          }
        )
      );

      const heardText = (transcribeInteraction.output_text ?? "").trim();

      if (!heardText || heardText.toLowerCase().includes("[unclear]") || heardText.length > 180) {
        return res.json({
          reliable: false,
          heardText: "",
          feedback:
            "The recording was too quiet or unclear to assess reliably. Try replaying your recording and listening to the model audio, or try again in a quiet space.",
        });
      }

      const evalResponse = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `A beginner Finnish learner tried saying: "${targetFinnish}".
The audio transcription heard: "${heardText}".
Give kind, practical, non-judgmental feedback in 2 short English sentences. Never shame them for an accent. Note if the words came through clearly or give 1 gentle tip (like holding a double vowel/consonant or placing stress on the first syllable).`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isClearMatch: { type: Type.BOOLEAN },
                feedback: { type: Type.STRING },
              },
              required: ["isClearMatch", "feedback"],
            },
          },
        })
      );

      const evalJson = JSON.parse((evalResponse.text ?? "{}").trim());
      return res.json({
        reliable: true,
        heardText,
        isClearMatch: Boolean(evalJson.isClearMatch),
        feedback: evalJson.feedback || "Good effort! Compare your recording with the model audio and focus on clear vowel sounds.",
      });
    } catch (err) {
      console.error("Pronunciation check error:", err);
      return res.status(502).json({
        error: "Could not assess the recording right now. You can still replay your recording and compare it with the pronunciation guide.",
      });
    }
  });

  // Dev vs Production static/Vite serving
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Finnish First Steps server running on http://localhost:${PORT}`);
    // Automatically pre-download missing default teacher clips in the background
    // so first-time learners get instant Listen & Slow MP3s without manual setup.
    setTimeout(() => {
      const activeProvider = getActiveTtsProvider();
      if (activeProvider === "none" || predownloadState.inProgress) return;
      const { cachedForVoice } = countCachedPhrases("Kore", activeProvider);
      if (cachedForVoice < ALL_CURRICULUM_AUDIO_PHRASES.length) {
        console.log(
          `Auto-pre-downloading ${ALL_CURRICULUM_AUDIO_PHRASES.length - cachedForVoice} Finnish teacher clips (${activeProvider})...`
        );
        void runPredownloadJob("Kore");
      }
    }, 1500);
  });
}

startServer();
