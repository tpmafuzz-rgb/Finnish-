import { useState } from "react";
import { Info, RotateCcw } from "lucide-react";
import { DailyMinutesOption, LearnerProfile } from "../types";

interface SettingsViewProps {
  profile: LearnerProfile;
  aiAvailable: boolean;
  onUpdateProfile: (next: LearnerProfile) => void;
  onResetAll: () => void;
}

export function SettingsView({
  profile,
  aiAvailable,
  onUpdateProfile,
  onResetAll,
}: SettingsViewProps) {
  const [confirmResetAll, setConfirmResetAll] = useState(false);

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
