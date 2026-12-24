import { useEffect, useState } from "react";
import { CheckCircle2, Download, Info, Loader2, Pause, RotateCcw } from "lucide-react";
import { DailyMinutesOption, LearnerProfile, TeacherVoice } from "../types";
import { AudioButton } from "./AudioButton";
import {
  getBundledManifestCount,
  refreshAudioManifest,
  TtsProvider,
} from "../utils/audio";

const TEACHER_VOICES: { id: TeacherVoice; label: string; desc: string }[] = [
  { id: "Kore", label: "Kore", desc: "Warm & calm female voice" },
  { id: "Zephyr", label: "Zephyr", desc: "Bright & crisp female voice" },
  { id: "Charon", label: "Charon", desc: "Deep & steady male voice" },
  { id: "Puck", label: "Puck", desc: "Friendly & relaxed voice" },
];

interface SettingsViewProps {
  profile: LearnerProfile;
  aiAvailable: boolean;
  ttsProvider?: TtsProvider;
  onUpdateProfile: (next: LearnerProfile) => void;
  onResetAll: () => void;
}

interface AudioDownloadStatus {
  provider: TtsProvider;
  elevenLabsConfigured: boolean;
  geminiConfigured: boolean;
  voice: string;
  totalPhrases: number;
  cachedForVoice: number;
  cachedAnyVoice: number;
  inProgress: boolean;
  currentIndex: number;
  currentTotal: number;
  generatedThisRun: number;
  lastError: string | null;
  lastCompletedAt: string | null;
}

export function SettingsView({
  profile,
  aiAvailable,
  ttsProvider = "gemini",
  onUpdateProfile,
  onResetAll,
}: SettingsViewProps) {
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [audioStatus, setAudioStatus] = useState<AudioDownloadStatus | null>(null);
  const [downloadStarting, setDownloadStarting] = useState(false);
  const activeVoice = profile.teacherVoice || "Kore";

  useEffect(() => {
    let active = true;
    const fetchStatus = async () => {
      try {
        const res = await fetch(
          `/api/audio/status?voice=${encodeURIComponent(activeVoice)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as AudioDownloadStatus;
        if (!active) return;
        setAudioStatus(data);
        if (!data.inProgress && data.generatedThisRun > 0) {
          void refreshAudioManifest();
        }
      } catch {
        // Ignore transient status fetch errors
      }
    };

    void fetchStatus();
    return () => {
      active = false;
    };
  }, [activeVoice]);

  const isDownloading = Boolean(audioStatus?.inProgress);
  useEffect(() => {
    if (!isDownloading) return;
    let active = true;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/audio/status?voice=${encodeURIComponent(activeVoice)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as AudioDownloadStatus;
        if (!active) return;
        setAudioStatus(data);
        if (!data.inProgress) {
          void refreshAudioManifest();
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 1500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeVoice, isDownloading]);

  async function handleStartPredownload() {
    setDownloadStarting(true);
    try {
      const res = await fetch("/api/audio/predownload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice: activeVoice }),
      });
      if (res.ok) {
        const statusRes = await fetch(
          `/api/audio/status?voice=${encodeURIComponent(activeVoice)}`,
          { cache: "no-store" }
        );
        if (statusRes.ok) {
          setAudioStatus((await statusRes.json()) as AudioDownloadStatus);
        }
      }
    } finally {
      setDownloadStarting(false);
    }
  }

  async function handleStopPredownload() {
    try {
      await fetch("/api/audio/predownload/stop", { method: "POST" });
      const statusRes = await fetch(
        `/api/audio/status?voice=${encodeURIComponent(activeVoice)}`,
        { cache: "no-store" }
      );
      if (statusRes.ok) {
        setAudioStatus((await statusRes.json()) as AudioDownloadStatus);
      }
      void refreshAudioManifest();
    } catch {
      // Safe no-op
    }
  }

  const bundledCounts = getBundledManifestCount(activeVoice);
  const totalPhrases = audioStatus?.totalPhrases || bundledCounts.total || 193;
  const cachedCount = audioStatus
    ? audioStatus.inProgress
      ? Math.max(audioStatus.cachedForVoice, audioStatus.currentIndex, bundledCounts.forVoice)
      : Math.max(audioStatus.cachedForVoice, bundledCounts.forVoice)
    : bundledCounts.forVoice || bundledCounts.total;
  const missingCount = Math.max(0, totalPhrases - cachedCount);
  const progressPct = Math.min(100, Math.round((cachedCount / totalPhrases) * 100));

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1E36]">
          Settings
        </h1>
        <p className="text-sm text-slate-600">
          Customize your study target, move timeline, and audio preferences.
        </p>
      </div>

      {/* Study Preferences */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-6">
        <div className="space-y-2.5">
          <h2 className="text-base font-semibold text-[#0B1E36]">
            Daily study target
          </h2>
          <div className="grid grid-cols-3 gap-2.5">
            {([15, 20, 30] as DailyMinutesOption[]).map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() =>
                  onUpdateProfile({ ...profile, dailyMinutes: mins })
                }
                className={`min-h-[44px] rounded-xl border font-mono-nums text-sm font-semibold transition-colors ${
                  profile.dailyMinutes === mins
                    ? "border-[#002F6C] bg-[#002F6C] text-white"
                    : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]"
                }`}
              >
                {mins} min/day
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-[#E7EEF6]">
          <h2 className="text-base font-semibold text-[#0B1E36]">
            Target move date
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              aria-label="Target move date"
              value={profile.moveDate || ""}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  moveDate: e.target.value || null,
                })
              }
              className="min-h-[44px] rounded-lg border border-[#C6D4E5] bg-white px-3.5 text-sm text-[#0B1E36] focus:border-[#002F6C] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onUpdateProfile({ ...profile, moveDate: null })}
              className={`min-h-[44px] rounded-lg border px-4 text-sm font-medium transition-colors ${
                profile.moveDate === null
                  ? "border-[#002F6C] bg-[#002F6C] text-white"
                  : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]"
              }`}
            >
              I’m not sure yet
            </button>
          </div>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-[#E7EEF6]">
          <h2 className="text-base font-semibold text-[#0B1E36]">
            Audio & pronunciation aids
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: "auto",
                  label: "Auto audio",
                  desc: "AI Finnish voice + browser fallback",
                },
                {
                  id: "browser",
                  label: "Device voice",
                  desc: "Uses your browser's speech engine",
                },
                {
                  id: "text-only",
                  label: "Text & guides only",
                  desc: "Silent mode with mouth tips",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdateProfile({ ...profile, audioPreference: opt.id })
                }
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  profile.audioPreference === opt.id
                    ? "border-[#002F6C] bg-[#EDF2F8] text-[#002F6C]"
                    : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]/60"
                }`}
              >
                <span className="block text-sm font-semibold">{opt.label}</span>
                <span className="block text-xs text-slate-600 mt-0.5">
                  {opt.desc}
                </span>
              </button>
            ))}
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <p className="text-sm font-semibold text-[#0B1E36]">
                Finnish teacher voice
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {ttsProvider === "elevenlabs"
                  ? "Studio multilingual voice active with automatic fallback. "
                  : "Natural Finnish teacher voice active. "}
                Every saved phrase includes a dedicated <span className="font-medium text-[#0B1E36]">0.68× Slow</span> MP3 recording with natural pitch that works smoothly on every phone and browser.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TEACHER_VOICES.map((v) => {
                const selected = (profile.teacherVoice || "Kore") === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      onUpdateProfile({ ...profile, teacherVoice: v.id })
                    }
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-[#002F6C] bg-[#EDF2F8] text-[#002F6C]"
                        : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]/60"
                    }`}
                  >
                    <span className="block text-sm font-semibold">{v.label}</span>
                    <span className="block text-xs text-slate-600 mt-0.5">
                      {v.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-3.5">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#0B1E36]">
                  Preview: “Hyvää huomenta! Puhun vähän suomea.”
                </p>
                <p className="text-xs text-slate-600">
                  Good morning! I speak a little Finnish.
                </p>
              </div>
              <AudioButton
                text="Hyvää huomenta! Puhun vähän suomea."
                preference={profile.audioPreference}
                voice={profile.teacherVoice || "Kore"}
                compact
              />
            </div>

            {/* Pre-downloaded offline teacher audio library */}
            <div className="rounded-xl border border-[#D9E2EE] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#0B1E36]">
                    Pre-downloaded teacher audio ({activeVoice})
                  </p>
                  <p className="text-xs text-slate-600">
                    Downloads automatically in the background by default so Listen and 0.68× Slow MP3s play instantly with zero setup.
                  </p>
                </div>
                <span className="font-mono-nums text-xs font-semibold text-[#002F6C] bg-[#EDF2F8] rounded-md px-2.5 py-1 whitespace-nowrap">
                  {cachedCount} / {totalPhrases}
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#EDF2F8] overflow-hidden">
                <div
                  className="h-full bg-[#002F6C] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {audioStatus?.inProgress ? (
                  <button
                    type="button"
                    onClick={handleStopPredownload}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#002F6C] bg-[#002F6C] px-3.5 text-xs font-semibold text-white hover:bg-[#002352]"
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Auto-downloading ({cachedCount}/{totalPhrases})</span>
                    <Pause className="h-3.5 w-3.5 ml-1" />
                  </button>
                ) : missingCount === 0 && (audioStatus || bundledCounts.total > 0) ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#002F6C]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>All {totalPhrases} phrases and slow versions are saved and ready!</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={downloadStarting || ttsProvider === "none"}
                    onClick={handleStartPredownload}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#002F6C] bg-[#002F6C] px-3.5 text-xs font-semibold text-white hover:bg-[#002352] disabled:opacity-60"
                  >
                    {downloadStarting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {cachedCount > 0
                        ? `Download remaining (${missingCount})`
                        : `Pre-download all ${totalPhrases} phrases`}
                    </span>
                  </button>
                )}

                {audioStatus && !audioStatus.elevenLabsConfigured && missingCount > 0 && (
                  <span className="text-xs text-slate-600">
                    Tip: Add <span className="font-medium text-[#0B1E36]">ELEVENLABS_API_KEY</span> in Settings &gt; Secrets to download all {totalPhrases} studio clips at once.
                  </span>
                )}
              </div>

              {audioStatus?.lastError && (
                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                  {audioStatus.lastError}
                </p>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-sm font-semibold text-[#0B1E36]">
                Default “Listen” speed
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      id: "clear",
                      label: "Clear teacher pace (1.0×)",
                      desc: "Unhurried native Finnish rhythm",
                    },
                    {
                      id: "gentle",
                      label: "Gentle slower (0.88×)",
                      desc: "Easier for catching vowel length",
                    },
                  ] as const
                ).map((sp) => {
                  const selected = (profile.audioSpeed || "clear") === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() =>
                        onUpdateProfile({ ...profile, audioSpeed: sp.id })
                      }
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? "border-[#002F6C] bg-[#EDF2F8] text-[#002F6C]"
                          : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]/60"
                      }`}
                    >
                      <span className="block text-xs sm:text-sm font-semibold">
                        {sp.label}
                      </span>
                      <span className="block text-xs text-slate-600 mt-0.5">
                        {sp.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <label className="flex items-center gap-3 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={profile.showPronunciationAids}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  showPronunciationAids: e.target.checked,
                })
              }
              className="h-4 w-4 rounded border-[#C6D4E5] accent-[#002F6C]"
            />
            <span className="text-sm text-slate-700">
              Show approximate English-style pronunciation guides alongside Finnish text
            </span>
          </label>
        </div>
      </section>

      {/* AI & Official Sources Notice */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#0B1E36] flex items-center gap-2">
          <Info className="h-4 w-4 text-[#002F6C]" />
          <span>About AI features & official information</span>
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          {aiAvailable
            ? "The AI conversation partner and audio playback are active for beginner Finnish practice. All core lessons, vocabulary quizzes, and guided dialogues also work without AI."
            : "The AI conversation partner is currently unavailable in this environment. All 13 lessons, pronunciation guides, vocabulary quizzes, and guided dialogues work normally."}
        </p>
        <p className="text-xs text-slate-600 leading-relaxed">
          For official Finnish residence permits, student healthcare (FSHS/YTHS), university rules, local transit pricing, or emergency procedures, always check official Finnish portals (such as your university's international student guide, <span className="font-medium text-[#0B1E36]">migri.fi</span>, <span className="font-medium text-[#0B1E36]">suomi.fi</span>, or <span className="font-medium text-[#0B1E36]">112.fi</span>).
        </p>
      </section>

      {/* Reset all */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#0B1E36]">
          Start fresh
        </h2>
        <p className="text-xs text-slate-600">
          Re-run the initial setup and clear saved progress from this device.
        </p>

        {!confirmResetAll ? (
          <button
            type="button"
            onClick={() => setConfirmResetAll(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D9E2EE] bg-white px-4 text-sm font-medium text-[#0B1E36] hover:bg-[#EDF2F8]"
          >
            <RotateCcw className="h-4 w-4 text-[#002F6C]" />
            <span>Reset setup & progress</span>
          </button>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
            <p className="text-xs font-medium text-amber-950">
              This will clear your saved lessons, vocabulary status, and setup preferences on this device.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmResetAll(false);
                  onResetAll();
                }}
                className="min-h-[40px] rounded-lg bg-amber-800 px-3.5 text-xs font-semibold text-white hover:bg-amber-900"
              >
                Confirm reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetAll(false)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
