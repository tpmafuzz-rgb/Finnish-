export interface AudioPlayResult {
  ok: boolean;
  source: "gemini-tts" | "browser-speech" | "unavailable";
  message?: string;
}

const ttsAudioCache = new Map<string, string>();
let currentAudioEl: HTMLAudioElement | null = null;

export function stopCurrentAudio(): void {
  if (currentAudioEl) {
    currentAudioEl.pause();
    currentAudioEl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function playBrowserSpeech(text: string, slow: boolean): Promise<AudioPlayResult> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve({
        ok: false,
        source: "unavailable",
        message: "Browser audio is not supported here. Use the pronunciation aid and mouth-position tips.",
      });
      return;
    }

    try {
      const voices = window.speechSynthesis.getVoices();
      const finnishVoice = voices.find((v) => v.lang.toLowerCase().startsWith("fi"));

      if (!finnishVoice && voices.length > 0) {
        // Browser has voices loaded, none for Finnish—still attempt fi-FI if OS handles it,
        // or notify honestly if playback fails
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "fi-FI";
      if (finnishVoice) utterance.voice = finnishVoice;
      utterance.rate = slow ? 0.72 : 0.92;

      let settled = false;
      let started = false;
      let startGuard: ReturnType<typeof setTimeout> | null = null;
      let maxGuard: ReturnType<typeof setTimeout> | null = null;

      const finish = (result: AudioPlayResult) => {
        if (settled) return;
        settled = true;
        if (startGuard) clearTimeout(startGuard);
        if (maxGuard) clearTimeout(maxGuard);
        resolve(result);
      };

      utterance.onstart = () => {
        started = true;
      };

      utterance.onend = () => {
        finish({
          ok: true,
          source: "browser-speech",
          message: finnishVoice
            ? undefined
            : "Playing with your device's default speech voice (no Finnish voice installed).",
        });
      };

      utterance.onerror = () => {
        finish({
          ok: false,
          source: "unavailable",
          message: "Audio playback is unavailable on this device. Follow the written pronunciation guide.",
        });
      };

      window.speechSynthesis.speak(utterance);

      // If browser speech never starts within 1.2s, settle honestly instead of hanging
      startGuard = setTimeout(() => {
        if (!started && !window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          finish({
            ok: false,
            source: "unavailable",
            message: "Audio playback is unavailable on this browser. Use the pronunciation aid and mouth tips.",
          });
        }
      }, 1200);

      maxGuard = setTimeout(() => {
        finish({ ok: true, source: "browser-speech" });
      }, 5000);
    } catch {
      resolve({
        ok: false,
        source: "unavailable",
        message: "Audio playback is unavailable. Use the written pronunciation guide.",
      });
    }
  });
}

export async function playFinnishAudio(
  text: string,
  options: { slow?: boolean; preference?: "auto" | "browser" | "text-only" } = {}
): Promise<AudioPlayResult> {
  const { slow = false, preference = "auto" } = options;
  stopCurrentAudio();

  if (preference === "text-only") {
    return {
      ok: false,
      source: "unavailable",
      message: "Text-only mode is enabled in Settings. Read the pronunciation guide and mouth tips.",
    };
  }

  if (preference === "auto") {
    const cacheKey = `${slow ? "slow" : "normal"}:${text}`;
    let base64Audio = ttsAudioCache.get(cacheKey);

    if (!base64Audio) {
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, slow }),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.audioBase64 === "string" && data.audioBase64.length > 0) {
            base64Audio = data.audioBase64;
            ttsAudioCache.set(cacheKey, data.audioBase64);
          }
        }
      } catch {
        // Fall through to browser speech
      }
    }

    if (base64Audio) {
      try {
        const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
        currentAudioEl = audio;
        await new Promise<void>((resolve, reject) => {
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error("Audio decode failed"));
          audio.play().catch(reject);
        });
        return { ok: true, source: "gemini-tts" };
      } catch {
        // Fallback to browser speech
      }
    }
  }

  return playBrowserSpeech(text, slow);
}
