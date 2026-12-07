import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  RotateCcw,
  SkipForward,
  Play,
  BookOpen,
} from "lucide-react";
import { LearnerProfile, ProgressState } from "../types";
import { PLAN_DAYS, WEEK_META } from "../data/curriculumPlan";
import { LESSONS } from "../data/lessons";

interface LearningPlanViewProps {
  profile: LearnerProfile;
  progress: ProgressState;
  onOpenLesson: (lessonId: string, planDay?: number) => void;
  onOpenScenario: (scenarioId: string, planDay?: number) => void;
  onToggleSkipDay: (dayNumber: number) => void;
  onMoveDay: (dayNumber: number, direction: "up" | "down") => void;
  onResetPlanOrder: () => void;
}

export function LearningPlanView({
  profile,
  progress,
  onOpenLesson,
  onOpenScenario,
  onToggleSkipDay,
  onMoveDay,
  onResetPlanOrder,
}: LearningPlanViewProps) {
  const [viewTab, setViewTab] = useState<"schedule" | "topics">("schedule");
  const [selectedWeek, setSelectedWeek] = useState<1 | 2 | 3 | 4 | "all">("all");

  const orderedDays = progress.customPlanOrder
    .map((dayNum) => PLAN_DAYS.find((d) => d.day === dayNum))
    .filter((d): d is (typeof PLAN_DAYS)[number] => Boolean(d));

  const visibleDays =
    selectedWeek === "all"
      ? orderedDays
      : orderedDays.filter((d) => d.week === selectedWeek);

  function scaledMinutes(base: number): number {
    if (profile.dailyMinutes === 15) return Math.max(15, Math.min(20, base - 5));
    if (profile.dailyMinutes === 30) return Math.min(30, base + 5);
    return base;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1E36]">
            28-Day Beginner Plan
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Designed for {profile.dailyMinutes}-minute daily sessions to build a strong beginner start toward practical A1 Finnish. Repeat, skip, or reorder any session at your own pace.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] p-1">
          <button
            type="button"
            onClick={() => setViewTab("schedule")}
            className={`min-h-[38px] rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewTab === "schedule"
                ? "bg-[#002F6C] text-white shadow-xs"
                : "text-slate-600 hover:text-[#002F6C]"
            }`}
          >
            28-Day Schedule
          </button>
          <button
            type="button"
            onClick={() => setViewTab("topics")}
            className={`min-h-[38px] rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewTab === "topics"
                ? "bg-[#002F6C] text-white shadow-xs"
                : "text-slate-600 hover:text-[#002F6C]"
            }`}
          >
            All 13 Lessons
          </button>
        </div>
      </div>

      {viewTab === "schedule" ? (
        <div className="space-y-5">
          {/* Week filter & reset order */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap gap-1 rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] p-1">
              {(["all", 1, 2, 3, 4] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setSelectedWeek(w)}
                  className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedWeek === w
                      ? "bg-[#002F6C] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#002F6C]"
                  }`}
                >
                  {w === "all" ? "All 4 weeks" : `Week ${w}`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onResetPlanOrder}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D9E2EE] bg-white px-3 text-xs font-medium text-[#0B1E36] hover:bg-[#EDF2F8] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#002F6C]" />
              <span>Reset order</span>
            </button>
          </div>

          {selectedWeek !== "all" && (
            <div className="nordic-cross-surface rounded-xl px-5 py-4 text-white">
              <p className="text-sm font-semibold text-white">
                {WEEK_META[selectedWeek].title}
              </p>
              <p className="text-xs text-blue-100 mt-0.5">
                {WEEK_META[selectedWeek].summary}
              </p>
            </div>
          )}

          {/* Plan list */}
          <div className="rounded-2xl border border-[#D9E2EE] bg-white divide-y divide-[#E7EEF6]">
            {visibleDays.map((item, idx) => {
              const completed = progress.completedPlanDays.includes(item.day);
              const skipped = progress.skippedPlanDays.includes(item.day);
              const mins = scaledMinutes(item.baseMinutes);

              return (
                <div
                  key={item.day}
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    skipped ? "bg-[#F5F8FC] opacity-75" : ""
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-nums font-semibold text-[#002F6C]">
                        Day {item.day}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Week {item.week}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{item.focusType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">{mins} min</span>
                      {completed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Done
                          </span>
                        </>
                      )}
                      {skipped && !completed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-600">Skipped</span>
                        </>
                      )}
                    </div>

                    <p className="text-base font-semibold text-[#0B1E36]">
                      {item.title}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (item.lessonId) {
                          onOpenLesson(item.lessonId, item.day);
                        } else if (item.practiceScenarioId) {
                          onOpenScenario(item.practiceScenarioId, item.day);
                        }
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#002F6C] px-3.5 text-xs font-semibold text-white hover:bg-[#002352] whitespace-nowrap shrink-0"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{completed ? "Repeat" : "Open"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSkipDay(item.day)}
                      title={skipped ? "Restore day" : "Skip day"}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#D9E2EE] bg-white px-2.5 text-xs font-medium text-[#0B1E36] hover:bg-[#EDF2F8] whitespace-nowrap shrink-0"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>{skipped ? "Unskip" : "Skip"}</span>
                    </button>

                    {selectedWeek === "all" && (
                      <>
                        <button
                          type="button"
                          onClick={() => onMoveDay(item.day, "up")}
                          disabled={idx === 0}
                          aria-label={`Move Day ${item.day} earlier`}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#D9E2EE] bg-white text-slate-600 hover:bg-[#EDF2F8] disabled:opacity-40"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveDay(item.day, "down")}
                          disabled={idx === visibleDays.length - 1}
                          aria-label={`Move Day ${item.day} later`}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#D9E2EE] bg-white text-slate-600 hover:bg-[#EDF2F8] disabled:opacity-40"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LESSONS.map((lesson) => {
            const done = progress.completedLessonIds.includes(lesson.id);
            return (
              <div
                key={lesson.id}
                className="rounded-2xl border border-[#D9E2EE] bg-white p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-[#002F6C]">
                      Lesson {lesson.number} · Week {lesson.week}
                    </span>
                    <span className="font-mono-nums">{lesson.estimatedMinutes} min</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#0B1E36]">
                    {lesson.title}
                  </h3>
                  <p className="text-sm text-slate-600">{lesson.subtitle}</p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E7EEF6]">
                  {done ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Completed
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {lesson.phrases.length} key phrases
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenLesson(lesson.id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#002F6C] px-3.5 text-xs font-semibold text-white hover:bg-[#002352] whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{done ? "Review lesson" : "Start lesson"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
