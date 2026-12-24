import { TeacherVoice } from "../types";
import bundledAudioManifest from "../data/bundledAudioManifest.json";

export type TtsProvider = "elevenlabs" | "gemini" | "none";

export interface AudioPlayResult {
  ok: boolean;
  source: "elevenlabs" | "gemini-tts" | "browser-speech" | "unavailable";
  message?: string;
  cancelled?: boolean;
}

export type AudioPlaybackStage = "loading" | "playing" | "idle";

export interface ManifestAudioEntry {
  key: string;
  text: string;
  provider: "elevenlabs" | "gemini";
  voice: string;
  model: string;
  normalUrl: string;
  slowUrl: string;
  packNormal?: string;
  packSlow?: string;
}

interface CachedClip {
  audioBase64: string;
  mimeType: string;
  source?: "elevenlabs" | "gemini-tts";
}

const DB_NAME = "finnish_first_steps_audio_v3";
const STORE_NAME = "clips";
const MEM_CACHE_MAX = 150;

const memoryCache = new Map<string, CachedClip>();
const manifestMap = new Map<string, ManifestAudioEntry>();
const packedClipMemory = new Map<string, string>();
const loadedPackUrls = new Set<string>();
const inFlightPackLoads = new Map<string, Promise<boolean>>();

let defaultVoice: TeacherVoice = "Kore";
let defaultAudioSpeed: "clear" | "gentle" = "clear";
let defaultTtsProvider: TtsProvider = "gemini";

let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeAbortController: AbortController | null = null;
let activeCancelFn: (() => void) | null = null;
let playbackToken = 0;

export function configureAudioDefaults(opts: {
  teacherVoice?: TeacherVoice;
  audioSpeed?: "clear" | "gentle";
  ttsProvider?: TtsProvider;
}): void {
  if (opts.teacherVoice) defaultVoice = opts.teacherVoice;
  if (opts.audioSpeed) defaultAudioSpeed = opts.audioSpeed;
  if (opts.ttsProvider) defaultTtsProvider = opts.ttsProvider;
}

function makeManifestKey(
  provider: "elevenlabs" | "gemini",
  voice: string,
  normalizedText: string
): string {
  return `${provider}:${voice}:${normalizedText}`;
}

function isSafeLocalAudioUrl(url: unknown): url is string {
  return typeof url === "string" && /^\/audio\/[a-f0-9]{16}(?:_slow)?\.mp3$/.test(url);
}

function isSafePackUrl(url: unknown): url is string {
  return typeof url === "string" && /^\/audio\/packs\/pack-[0-9]{1,3}\.json$/.test(url);
}

function clipKeyFromAudioUrl(url: string): string {
  const filename = url.split("/").pop() || "";
  return filename.replace(/\.mp3$/, "");
}

function resolveLocalAudioUrl(url: string): string {
  const base = (import.meta.env?.BASE_URL || "/").replace(/\/+$/, "/");
  return `${base}${url.replace(/^\/+/, "")}`;
}

function hydrateManifestEntries(entries: unknown): number {
  if (!entries || typeof entries !== "object") return 0;
  let loaded = 0;
  for (const [k, raw] of Object.entries(entries as Record<string, unknown>)) {
    const entry = raw as Partial<ManifestAudioEntry> | null;
    if (
      entry &&
      isSafeLocalAudioUrl(entry.normalUrl) &&
      isSafeLocalAudioUrl(entry.slowUrl) &&
      typeof entry.voice === "string" &&
      typeof entry.text === "string"
    ) {
      const provider: "elevenlabs" | "gemini" =
        entry.provider === "elevenlabs" ? "elevenlabs" : "gemini";
      manifestMap.set(k, {
        key: k,
        text: entry.text,
        provider,
        voice: entry.voice,
        model: typeof entry.model === "string" ? entry.model : "",
        normalUrl: entry.normalUrl,
        slowUrl: entry.slowUrl,
        packNormal: isSafePackUrl(entry.packNormal) ? entry.packNormal : undefined,
        packSlow: isSafePackUrl(entry.packSlow) ? entry.packSlow : undefined,
      });
      loaded += 1;
    }
  }
  return loaded;
}

async function loadAudioPack(packUrl: string): Promise<boolean> {
  if (!isSafePackUrl(packUrl)) return false;
  if (loadedPackUrls.has(packUrl)) return true;

  const existing = inFlightPackLoads.get(packUrl);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(resolveLocalAudioUrl(packUrl), { cache: "force-cache" });
      if (!res.ok) return false;
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("json")) return false;
      const data = await res.json();
      if (!data || typeof data !== "object") return false;
      let count = 0;
      for (const [clipKey, b64] of Object.entries(data as Record<string, unknown>)) {
        if (
          /^[a-f0-9]{16}(?:_slow)?$/.test(clipKey) &&
          typeof b64 === "string" &&
          b64.length > 0
        ) {
          packedClipMemory.set(clipKey, b64);
          count += 1;
        }
      }
      if (count > 0) {
        loadedPackUrls.add(packUrl);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      inFlightPackLoads.delete(packUrl);
    }
  })();

  inFlightPackLoads.set(packUrl, promise);
  return promise;
}

export function prefetchAudioPack(packUrl = "/audio/packs/pack-0.json"): void {
  if (!isSafePackUrl(packUrl) || loadedPackUrls.has(packUrl)) return;
  void loadAudioPack(packUrl);
}

// Seed synchronously from the bundled manifest so ALL 193 studio phrases work
// immediately on static hosts (GitHub Pages, Vercel, Netlify), offline, and full-stack deployments.
hydrateManifestEntries(
  (bundledAudioManifest as { entries?: Record<string, unknown> })?.entries
);

export function getBundledManifestCount(voice?: string): {
  total: number;
  forVoice: number;
} {
  const uniqueTexts = new Set<string>();
  const voiceTexts = new Set<string>();
  for (const entry of manifestMap.values()) {
    uniqueTexts.add(entry.text);
    if (!voice || entry.voice === voice) {
      voiceTexts.add(entry.text);
    }
  }
  return { total: uniqueTexts.size, forVoice: voiceTexts.size };
}

export function getBundledTtsProvider(): TtsProvider {
  let hasElevenLabs = false;
  let hasGemini = false;
  for (const entry of manifestMap.values()) {
    if (entry.provider === "elevenlabs") hasElevenLabs = true;
    else hasGemini = true;
  }
  if (hasElevenLabs) return "elevenlabs";
  if (hasGemini) return "gemini";
  return "none";
}

export async function refreshAudioManifest(): Promise<number> {
  const staticManifestUrl = resolveLocalAudioUrl("/audio/manifest.json");
  const candidates = ["/api/audio/manifest", staticManifestUrl];

  for (const url of candidates) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) continue;
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("json")) continue;
      const data = await res.json();
      const loaded = hydrateManifestEntries(data?.entries);
      if (loaded > 0) return manifestMap.size;
    } catch {
      // Try next candidate or keep synchronously bundled manifest entries
    }
  }
  return manifestMap.size;
}

function findManifestEntry(
  voice: string,
  normalizedText: string
): ManifestAudioEntry | null {
  const elKey = makeManifestKey("elevenlabs", voice, normalizedText);
  const gmKey = makeManifestKey("gemini", voice, normalizedText);
  const bundledKoreEl = makeManifestKey("elevenlabs", "Kore", normalizedText);
  const bundledKoreGm = makeManifestKey("gemini", "Kore", normalizedText);

  if (defaultTtsProvider === "elevenlabs") {
    return manifestMap.get(elKey) || manifestMap.get(bundledKoreEl) || null;
  }
  return (
    manifestMap.get(elKey) ||
    manifestMap.get(gmKey) ||
    manifestMap.get(bundledKoreEl) ||
    manifestMap.get(bundledKoreGm) ||
    null
  );
}

function setMemoryCache(key: string, value: CachedClip): void {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MEM_CACHE_MAX) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
  memoryCache.set(key, value);
}

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readPersistentCache(key: string): Promise<CachedClip | null> {
  const mem = memoryCache.get(key);
  if (mem) {
    setMemoryCache(key, mem);
    return mem;
  }
  const db = await openAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const val = req.result as CachedClip | undefined;
        if (val && typeof val.audioBase64 === "string" && val.audioBase64.length > 0) {
          setMemoryCache(key, val);
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writePersistentCache(key: string, clip: CachedClip): Promise<void> {
  setMemoryCache(key, clip);
  const db = await openAudioDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(clip, key);
  } catch {
    // Ignore storage errors safely
  }
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || "audio/mpeg" });
}

function applyPitchPreservedRate(audio: HTMLAudioElement, rate: number): void {
  const ext = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
    mozPreservesPitch?: boolean;
  };
  if ("preservesPitch" in ext) ext.preservesPitch = true;
  if ("webkitPreservesPitch" in ext) ext.webkitPreservesPitch = true;
  if ("mozPreservesPitch" in ext) ext.mozPreservesPitch = true;
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
}

export function stopCurrentAudio(): void {
  playbackToken += 1;

  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }

  if (activeAudioEl) {
    const el = activeAudioEl;
    activeAudioEl = null;
    el.onended = null;
    el.onerror = null;
    el.onplaying = null;
    el.onloadedmetadata = null;
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      // Safe cleanup
    }
  }

  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  if (activeCancelFn) {
    const cancel = activeCancelFn;
    activeCancelFn = null;
    cancel();
  }
}

async function getBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
      resolve(window.speechSynthesis.getVoices());
    };
    const onVoices = () => finish();
    window.speechSynthesis.addEventListener("voiceschanged", onVoices);
    setTimeout(finish, 350);
  });
}

async function playBrowserSpeech(
  text: string,
  slow: boolean,
  options: {
    myToken: number;
    requireFinnishVoice: boolean;
    fallbackReason?: string;
    onStage?: (stage: AudioPlaybackStage) => void;
  }
): Promise<AudioPlayResult> {
  const { myToken, requireFinnishVoice, fallbackReason, onStage } = options;

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return {
      ok: false,
      source: "unavailable",
      message:
        fallbackReason ||
        "Audio playback is not supported in this browser. Use the pronunciation aid and mouth-position tips.",
    };
  }

  const voices = await getBrowserVoices();
  if (myToken !== playbackToken) {
    return { ok: true, source: "unavailable", cancelled: true };
  }

  const finnishVoice = voices.find((v) => {
    const lang = (v.lang || "").toLowerCase().replace("_", "-");
    return lang === "fi-fi" || lang.startsWith("fi-");
  });

  // Never silently mispronounce Finnish with an English robot voice in auto mode
  if (requireFinnishVoice && !finnishVoice) {
    return {
      ok: false,
      source: "unavailable",
      message:
        fallbackReason ||
        "No Finnish voice is installed on this device yet. Follow the written sound guide and mouth tips.",
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    let started = false;
    let startGuard: ReturnType<typeof setTimeout> | null = null;
    let maxGuard: ReturnType<typeof setTimeout> | null = null;

    const finish = (result: AudioPlayResult) => {
      if (settled) return;
      settled = true;
      if (startGuard) clearTimeout(startGuard);
      if (maxGuard) clearTimeout(maxGuard);
      if (activeCancelFn === cancelHandler) activeCancelFn = null;
      if (myToken === playbackToken) onStage?.("idle");
      resolve(result);
    };

    const cancelHandler = () => {
      finish({ ok: true, source: "browser-speech", cancelled: true });
    };
    activeCancelFn = cancelHandler;

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "fi-FI";
      if (finnishVoice) utterance.voice = finnishVoice;
      utterance.pitch = 1.0;
      utterance.rate = slow ? 0.62 : defaultAudioSpeed === "gentle" ? 0.78 : 0.88;

      utterance.onstart = () => {
        started = true;
        if (myToken === playbackToken) onStage?.("playing");
      };

      utterance.onend = () => {
        const msg = finnishVoice
          ? fallbackReason
            ? "Playing your device's Finnish voice (AI teacher quota paused)."
            : undefined
          : "Playing your device's default voice (no Finnish voice installed—pronunciation may sound accented).";
        finish({
          ok: true,
          source: "browser-speech",
          message: msg,
        });
      };

      utterance.onerror = () => {
        finish({
          ok: false,
          source: "unavailable",
          message:
            fallbackReason ||
            "Device audio playback is unavailable here. Follow the written pronunciation guide.",
        });
      };

      window.speechSynthesis.speak(utterance);

      startGuard = setTimeout(() => {
        if (!started && !window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          finish({
            ok: false,
            source: "unavailable",
            message:
              fallbackReason ||
              "Audio playback is unavailable in this browser. Use the pronunciation aid and mouth tips.",
          });
        }
      }, 1500);

      maxGuard = setTimeout(() => {
        finish({ ok: true, source: "browser-speech" });
      }, 14000);
    } catch {
      finish({
        ok: false,
        source: "unavailable",
        message:
          fallbackReason ||
          "Audio playback is unavailable. Use the written pronunciation guide.",
      });
    }
  });
}

async function playAudioElement(
  src: string,
  rate: number,
  source: "elevenlabs" | "gemini-tts",
  myToken: number,
  options: { revokeOnFinish?: boolean; onStage?: (stage: AudioPlaybackStage) => void } = {}
): Promise<AudioPlayResult> {
  const { revokeOnFinish = false, onStage } = options;

  if (myToken !== playbackToken) {
    if (revokeOnFinish) URL.revokeObjectURL(src);
    return { ok: true, source, cancelled: true };
  }

  return new Promise((resolve, reject) => {
    const audio = new Audio(src);
    audio.preload = "auto";
    if (rate !== 1.0) {
      applyPitchPreservedRate(audio, rate);
    }

    activeAudioEl = audio;
    if (revokeOnFinish) {
      activeObjectUrl = src;
    }

    let settled = false;

    const cleanup = () => {
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      audio.onloadedmetadata = null;
      if (activeAudioEl === audio) activeAudioEl = null;
      if (revokeOnFinish) {
        if (activeObjectUrl === src) activeObjectUrl = null;
        URL.revokeObjectURL(src);
      }
      if (activeCancelFn === cancelHandler) activeCancelFn = null;
    };

    const finishOk = (cancelled = false) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (myToken === playbackToken) onStage?.("idle");
      resolve({ ok: true, source, cancelled });
    };

    const cancelHandler = () => {
      finishOk(true);
    };
    activeCancelFn = cancelHandler;

    audio.onloadedmetadata = () => {
      if (rate !== 1.0) applyPitchPreservedRate(audio, rate);
    };
    audio.onplaying = () => {
      if (rate !== 1.0) applyPitchPreservedRate(audio, rate);
      if (myToken === playbackToken) onStage?.("playing");
    };
    audio.onended = () => finishOk(false);
    audio.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Audio playback failed"));
    };

    audio.play().catch((err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    });
  });
}

export async function playFinnishAudio(
  text: string,
  options: {
    slow?: boolean;
    preference?: "auto" | "browser" | "text-only";
    voice?: TeacherVoice;
    onStageChange?: (stage: AudioPlaybackStage) => void;
  } = {}
): Promise<AudioPlayResult> {
  const {
    slow = false,
    preference = "auto",
    voice = defaultVoice,
    onStageChange,
  } = options;

  stopCurrentAudio();
  const myToken = playbackToken;
  const normalizedText = text.replace(/\s+/g, " ").trim();

  if (!normalizedText) {
    return { ok: false, source: "unavailable", message: "No phrase to play." };
  }

  if (preference === "text-only") {
    return {
      ok: false,
      source: "unavailable",
      message: "Text-only mode is enabled in Settings. Read the pronunciation guide and mouth tips.",
    };
  }

  // Fallback playbackRate when only a single base64 clip is available (server-mastered slow MP3s always play at 1.0x!)
  const fallbackRate = slow
    ? 0.68
    : defaultAudioSpeed === "gentle"
    ? 0.88
    : 1.0;

  if (preference === "auto") {
    onStageChange?.("loading");

    // 1. Instant path: play pre-downloaded studio ElevenLabs clip from bundled JSON audio pack
    // (works identically on Netlify/GitHub Pages/Vercel even when binary MP3 files are stripped!)
    const manifestEntry = findManifestEntry(voice, normalizedText);
    if (manifestEntry) {
      const rawUrl = slow ? manifestEntry.slowUrl : manifestEntry.normalUrl;
      const packUrl = slow ? manifestEntry.packSlow : manifestEntry.packNormal;
      const source: "elevenlabs" | "gemini-tts" =
        manifestEntry.provider === "elevenlabs" ? "elevenlabs" : "gemini-tts";
      const rate = slow ? 1.0 : defaultAudioSpeed === "gentle" ? 0.88 : 1.0;

      if (packUrl) {
        const clipKey = clipKeyFromAudioUrl(rawUrl);
        let clipBase64 = packedClipMemory.get(clipKey);
        if (!clipBase64) {
          await loadAudioPack(packUrl);
          if (myToken !== playbackToken) {
            return { ok: true, source, cancelled: true };
          }
          clipBase64 = packedClipMemory.get(clipKey);
        }
        if (clipBase64) {
          try {
            const blob = base64ToBlob(clipBase64, "audio/mpeg");
            const objectUrl = URL.createObjectURL(blob);
            return await playAudioElement(objectUrl, rate, source, myToken, {
              revokeOnFinish: true,
              onStage: onStageChange,
            });
          } catch (err) {
            if (myToken !== playbackToken) {
              return { ok: true, source, cancelled: true };
            }
            const errName = err instanceof Error ? err.name : "";
            if (errName === "NotAllowedError") {
              onStageChange?.("idle");
              return {
                ok: false,
                source,
                message: "Audio is ready — tap Listen again to play the ElevenLabs teacher voice.",
              };
            }
            onStageChange?.("idle");
            return {
              ok: false,
              source,
              message: "Could not play the teacher recording in this browser.",
            };
          }
        }
      }

      // Secondary path: direct server-mastered MP3 (used for newly generated live clips without a pack)
      const targetUrl = resolveLocalAudioUrl(rawUrl);
      try {
        return await playAudioElement(targetUrl, rate, source, myToken, {
          onStage: onStageChange,
        });
      } catch {
        // Fall through to live API if the static MP3 could not be fetched
      }
    }

    // 2. Local IndexedDB cache (fallback path for dynamic phrases / no ffmpeg)
    const activeProviderKey =
      defaultTtsProvider === "elevenlabs" ? "elevenlabs" : "gemini";
    const cacheKey = `fi-v3:${activeProviderKey}:${voice}:${normalizedText}`;
    let clip = await readPersistentCache(cacheKey);

    if (myToken !== playbackToken) {
      return { ok: true, source: "gemini-tts", cancelled: true };
    }

    let apiErrorMessage: string | undefined;

    // 3. Server TTS API (generates & saves both normal.mp3 and _slow.mp3 permanently on disk!)
    if (!clip) {
      const controller = new AbortController();
      activeAbortController = controller;
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: normalizedText, voice }),
          signal: controller.signal,
        });

        if (activeAbortController === controller) {
          activeAbortController = null;
        }

        const data = await res.json().catch(() => null);
        if (myToken !== playbackToken) {
          return { ok: true, source: "gemini-tts", cancelled: true };
        }

        if (res.ok && isSafeLocalAudioUrl(data?.normalUrl) && isSafeLocalAudioUrl(data?.slowUrl)) {
          const provider: "elevenlabs" | "gemini" =
            data.source === "elevenlabs" ? "elevenlabs" : "gemini";
          const source: "elevenlabs" | "gemini-tts" =
            provider === "elevenlabs" ? "elevenlabs" : "gemini-tts";
          const key = makeManifestKey(provider, voice, normalizedText);
          manifestMap.set(key, {
            key,
            text: normalizedText,
            provider,
            voice,
            model: typeof data.model === "string" ? data.model : "",
            normalUrl: data.normalUrl,
            slowUrl: data.slowUrl,
          });
          const targetUrl = resolveLocalAudioUrl(
            slow ? data.slowUrl : data.normalUrl
          );
          const rate = slow ? 1.0 : defaultAudioSpeed === "gentle" ? 0.88 : 1.0;
          try {
            return await playAudioElement(targetUrl, rate, source, myToken, {
              onStage: onStageChange,
            });
          } catch {
            apiErrorMessage = "Could not play the teacher recording in this browser.";
          }
        } else if (res.ok && typeof data?.audioBase64 === "string" && data.audioBase64.length > 0) {
          const source: "elevenlabs" | "gemini-tts" =
            data.source === "elevenlabs" ? "elevenlabs" : "gemini-tts";
          clip = {
            audioBase64: data.audioBase64,
            mimeType:
              typeof data.mimeType === "string"
                ? data.mimeType
                : source === "elevenlabs"
                ? "audio/mpeg"
                : "audio/wav",
            source,
          };
          const storeProvider = source === "elevenlabs" ? "elevenlabs" : "gemini";
          void writePersistentCache(`fi-v3:${storeProvider}:${voice}:${normalizedText}`, clip);
        } else if (data?.error && typeof data.error === "string") {
          apiErrorMessage = data.error;
        }
      } catch (err) {
        if (activeAbortController === controller) {
          activeAbortController = null;
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          onStageChange?.("idle");
          return { ok: true, source: "gemini-tts", cancelled: true };
        }
        apiErrorMessage =
          "Could not reach the AI teacher audio service right now.";
      }
    }

    if (myToken !== playbackToken) {
      return { ok: true, source: "gemini-tts", cancelled: true };
    }

    if (clip) {
      try {
        const blob = base64ToBlob(clip.audioBase64, clip.mimeType);
        const objectUrl = URL.createObjectURL(blob);
        const source: "elevenlabs" | "gemini-tts" =
          clip.source === "elevenlabs" ? "elevenlabs" : "gemini-tts";
        return await playAudioElement(objectUrl, fallbackRate, source, myToken, {
          revokeOnFinish: true,
          onStage: onStageChange,
        });
      } catch {
        apiErrorMessage = "Could not play the teacher recording in this browser.";
      }
    }

    // 4. Fallback to device Finnish voice ONLY if one is installed on the device
    onStageChange?.("loading");
    const fallbackResult = await playBrowserSpeech(normalizedText, slow, {
      myToken,
      requireFinnishVoice: true,
      fallbackReason: apiErrorMessage,
      onStage: onStageChange,
    });
    if (myToken === playbackToken) onStageChange?.("idle");
    return fallbackResult;
  }

  // Explicit "Device voice" preference in Settings
  onStageChange?.("loading");
  const result = await playBrowserSpeech(normalizedText, slow, {
    myToken,
    requireFinnishVoice: false,
    onStage: onStageChange,
  });
  if (myToken === playbackToken) onStageChange?.("idle");
  return result;
}
