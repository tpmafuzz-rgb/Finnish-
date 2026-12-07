import { useState } from "react";
import { CheckCircle2, Info, RotateCcw } from "lucide-react";
import { DailyMinutesOption, LearnerProfile, ProgressState } from "../types";
import { LESSONS } from "../data/lessons";
import { PRACTICE_SCENARIOS } from "../data/practiceScenarios";
import { ALL_VOCABULARY } from "../data/vocabulary";

interface ProgressViewProps {
  profile: LearnerProfile;
  progress: ProgressState;
  onChangeDailyMinutes: (mins: DailyMinutesOption) => void;
  onResetProgress: () => void;
}

export function ProgressView({
  profile,
  progress,
  onChangeDailyMinutes,
  onResetProgress,
}: ProgressViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const savedVocab = Object.values(progress.vocabRecords).filter((r) => r.saved).length;
  const reviewedVocab = Object.values(progress.vocabRecords).filter(
    (r) => r.reviewCount > 0
  ).length;
  const confidentVocab = Object.values(progress.vocabRecords).filter(
    (r) => r.status === "confident"
  ).length;

  const planPercent = Math.round((progress.completedPlanDays.length / 28) * 100);
  const lessonPercent = Math.round(
    (progress.completedLessonIds.length / LESSONS.length) * 100
  );

  const skillRows = [
    { label: "Pronunciation & audio", count: progress.skillsPracticed.pronunciation },
    { label: "Listening checks", count: progress.skillsPracticed.listening },
    { label: "Speaking & typing", count: progress.skillsPracticed.speakingOrTyping },
    { label: "Dialogue turns", count: progress.skillsPracticed.dialogues },
    { label: "Vocabulary quizzes", count: progress.skillsPracticed.vocabQuizzes },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1E36]">
          Your Progress
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Every small step counts—steady daily contact with Finnish builds real confidence for arrival day.
        </p>
      </div>

      {/* Private local storage note */}
      <div className="rounded-xl border border-[#D9E2EE] bg-white p-4 flex items-start gap-2.5 text-xs text-slate-600">
        <Info className="h-4 w-4 text-[#002F6C] shrink-0 mt-0.5" />
        <span>
          Your progress is private and saved automatically in this browser on this device—no account or personal details are sent anywhere.
        </span>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#D9E2EE] bg-white p-5 space-y-2">
          <p className="text-xs font-medium text-slate-600">28-Day Plan</p>
          <p className="font-mono-nums text-2xl font-semibold text-[#002F6C]">
            {progress.completedPlanDays.length} / 28 days
          </p>
          <div className="h-2 rounded-full bg-[#EDF2F8] overflow-hidden">
            <div
              className="h-full bg-[#002F6C] rounded-full"
              style={{ width: `${planPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#D9E2EE] bg-white p-5 space-y-2">
          <p className="text-xs font-medium text-slate-600">Core Lessons</p>
          <p className="font-mono-nums text-2xl font-semibold text-[#002F6C]">
            {progress.completedLessonIds.length} / {LESSONS.length}
          </p>
          <div className="h-2 rounded-full bg-[#EDF2F8] overflow-hidden">
            <div
              className="h-full bg-emerald-700 rounded-full"
              style={{ width: `${lessonPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#D9E2EE] bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-600">Vocabulary Reviewed</p>
          <p className="font-mono-nums text-2xl font-semibold text-[#002F6C]">
            {reviewedVocab} / {ALL_VOCABULARY.length}
          </p>
          <p className="text-xs text-slate-500">
            {savedVocab} saved · {confidentVocab} confident
          </p>
        </div>

        <div className="rounded-2xl border border-[#D9E2EE] bg-white p-5 space-y-1">
          <p className="text-xs font-medium text-slate-600">Practice Scenarios</p>
          <p className="font-mono-nums text-2xl font-semibold text-[#002F6C]">
            {progress.completedScenarioIds.length} / {PRACTICE_SCENARIOS.length}
          </p>
          <p className="text-xs text-slate-500">
            Est. {progress.totalMinutesPracticed} min practiced
          </p>
        </div>
      </div>

      {/* Skills practiced + daily target */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#0B1E36]">Skills Practiced</h2>
          <div className="divide-y divide-[#E7EEF6]">
            {skillRows.map((row) => (
              <div
                key={row.label}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
              >
                <span className="text-sm text-slate-700">{row.label}</span>
                <span className="font-mono-nums text-sm font-semibold text-[#002F6C]">
                  {row.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-[#0B1E36]">
              Daily Study Target
            </h2>
            <p className="text-xs text-slate-600">
              Adjust your daily pace anytime—your 28-day schedule adapts smoothly.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {([15, 20, 30] as DailyMinutesOption[]).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => onChangeDailyMinutes(mins)}
                  className={`min-h-[44px] rounded-lg border font-mono-nums text-sm font-semibold transition-colors ${
                    profile.dailyMinutes === mins
                      ? "border-[#002F6C] bg-[#002F6C] text-white"
                      : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]"
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E7EEF6] space-y-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D9E2EE] bg-white px-3.5 text-xs font-medium text-[#0B1E36] hover:bg-[#EDF2F8]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#002F6C]" />
                <span>Reset lesson & vocabulary progress</span>
              </button>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
                <p className="text-xs font-medium text-amber-950">
                  Reset completed lessons, plan days, and vocabulary reviews on this device?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="min-h-[38px] rounded-lg bg-amber-800 px-3 text-xs font-semibold text-white hover:bg-amber-900"
                  >
                    Yes, reset progress
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Completed lessons checklist */}
      <div className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#0B1E36]">Lesson Checklist</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {LESSONS.map((lesson) => {
            const done = progress.completedLessonIds.includes(lesson.id);
            return (
              <div
                key={lesson.id}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2 text-xs ${
                  done
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                    : "border-[#D9E2EE] bg-[#F5F8FC] text-slate-600"
                }`}
              >
                <span className="truncate font-medium">
                  {lesson.number}. {lesson.title}
                </span>
                {done ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                ) : (
                  <span className="text-slate-400 shrink-0">Pending</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
