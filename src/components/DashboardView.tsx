import { ArrowRight, BookOpen, MessageSquare, Volume2, Bookmark } from "lucide-react";
import { LearnerProfile, NavSection, PlanDayItem, ProgressState } from "../types";
import { LESSONS } from "../data/lessons";
import { ALL_VOCABULARY } from "../data/vocabulary";
import { PRACTICE_SCENARIOS } from "../data/practiceScenarios";
import { PLAN_DAYS, WEEK_META } from "../data/curriculumPlan";
import { FinnishFlagMark } from "./FinnishFlagMark";

interface DashboardViewProps {
  profile: LearnerProfile;
  progress: ProgressState;
  onNavigate: (section: NavSection) => void;
  onOpenLesson: (lessonId: string, planDay?: number) => void;
  onOpenScenario: (scenarioId: string, planDay?: number) => void;
  onOpenPronunciationLab: () => void;
}

export function DashboardView({
  profile,
  progress,
  onNavigate,
  onOpenLesson,
  onOpenScenario,
  onOpenPronunciationLab,
}: DashboardViewProps) {
  const orderedDays: PlanDayItem[] = progress.customPlanOrder
    .map((dayNum) => PLAN_DAYS.find((d) => d.day === dayNum))
    .filter((d): d is PlanDayItem => Boolean(d));

  const nextPendingDay = orderedDays.find(
    (d) =>
      !progress.completedPlanDays.includes(d.day) &&
      !progress.skippedPlanDays.includes(d.day)
  );
  const allDaysDone = !nextPendingDay;
  const nextDay = nextPendingDay || orderedDays[orderedDays.length - 1] || orderedDays[0];

  const savedCount = Object.values(progress.vocabRecords).filter((r) => r.saved).length;
  const dueCount = Object.values(progress.vocabRecords).filter(
    (r) => r.saved && r.nextReviewAt <= Date.now()
  ).length;

  const daysUntilMove = (() => {
    if (!profile.moveDate) return null;
    const [y, m, d] = profile.moveDate.split("-").map(Number);
    if (!y || !m || !d) return null;
    const targetLocal = new Date(y, m - 1, d).getTime();
    const now = new Date();
    const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return Math.max(0, Math.round((targetLocal - todayLocal) / (1000 * 60 * 60 * 24)));
  })();

  return (
    <div className="space-y-8">
      {/* Hero / Today's Session Split — Siniristilippu Blue & Snow White */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl nordic-cross-surface text-white p-6 sm:p-8 flex flex-col justify-between space-y-6 overflow-hidden">
          <div className="relative z-10 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
              <span>{WEEK_META[nextDay.week].title}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">{profile.dailyMinutes} min/day target</span>
              {daysUntilMove !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-nums">
                    {daysUntilMove === 0 ? "Move day!" : `${daysUntilMove} days until move`}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-semibold text-white leading-tight">
              {allDaysDone
                ? "You finished the 28-day beginner plan!"
                : `Day ${nextDay.day}: ${nextDay.title}`}
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-xl">
              {allDaysDone
                ? "Great work building your Finnish foundation. You can repeat any lesson, review saved vocabulary, or keep practicing real-life dialogues."
                : nextDay.description}
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                if (allDaysDone) {
                  onNavigate("plan");
                } else if (nextDay.lessonId) {
                  onOpenLesson(nextDay.lessonId, nextDay.day);
                } else if (nextDay.practiceScenarioId) {
                  onOpenScenario(nextDay.practiceScenarioId, nextDay.day);
                }
              }}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#002F6C] hover:bg-[#EDF2F8] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{allDaysDone ? "Review 28-day plan" : "Start today’s session"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenPronunciationLab}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
            >
              <Volume2 className="h-4 w-4 text-white" />
              <span>Pronunciation Lab</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#D9E2EE] bg-white overflow-hidden flex flex-col">
          <div className="h-44 sm:h-48 lg:flex-1 bg-[#EDF2F8]">
            <img
              src="/src/assets/images/hero_helsinki_campus_1796657883984.jpg"
              alt="Finnish university campus courtyard"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="p-5 border-t border-[#D9E2EE] space-y-1.5">
            <div className="flex items-center gap-2">
              <FinnishFlagMark className="w-5 h-[13px]" />
              <p className="text-sm font-semibold text-[#0B1E36]">
                A steady beginner start
              </p>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              This 28-day plan prepares you for practical A1 situations—arriving, campus life, ordering food, and talking with roommates. Progress saves privately on this device.
            </p>
          </div>
        </div>
      </section>

      {/* 4-column summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate("plan")}
          className="rounded-2xl border border-[#D9E2EE] bg-white p-5 text-left hover:border-[#002F6C]/40 transition-colors"
        >
          <p className="text-xs text-slate-600">Plan days done</p>
          <p className="font-mono-nums text-2xl font-semibold text-[#002F6C] mt-1">
            {progress.completedPlanDays.length} / 28
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("progress")}
          className="rounded-2xl border border-[#D9E2EE] bg-white p-5 text-left hover:border-[#002F6C]/40 transition-colors"
        >
          <p className="text-xs text-slate-600">Lessons finished</p>
          <p className="font-mono-nums text-2xl font-semibold text-[#002F6C] mt-1">
            {progress.completedLessonIds.length} / {LESSONS.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("vocabulary")}
          className="rounded-2xl border border-[#D9E2EE] bg-white p-5 text-left hover:border-[#002F6C]/40 transition-colors"
        >
          <p className="text-xs text-slate-600">Saved words</p>
          <p className="font-mono-nums text-2xl font-semibold text-[#002F6C] mt-1">
            {savedCount} / {ALL_VOCABULARY.length}
          </p>
          {dueCount > 0 && (
            <p className="text-xs text-[#002F6C] mt-1 font-medium">{dueCount} ready to review</p>
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate("practice")}
          className="rounded-2xl border border-[#D9E2EE] bg-white p-5 text-left hover:border-[#002F6C]/40 transition-colors"
        >
          <p className="text-xs text-slate-600">Role-plays tried</p>
          <p className="font-mono-nums text-2xl font-semibold text-[#002F6C] mt-1">
            {progress.completedScenarioIds.length} / {PRACTICE_SCENARIOS.length}
          </p>
        </button>
      </section>

      {/* Quick Start Situations + Featured Lessons */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EDF2F8]">
            <h2 className="text-lg font-semibold text-[#0B1E36] flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#002F6C]" />
              <span>Beginner Lessons</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("plan")}
              className="text-xs font-medium text-[#002F6C] hover:underline whitespace-nowrap shrink-0"
            >
              View 28-day plan
            </button>
          </div>

          <div className="divide-y divide-[#EDF2F8]">
            {LESSONS.slice(0, 4).map((lesson) => {
              const done = progress.completedLessonIds.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onOpenLesson(lesson.id)}
                  className="w-full py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left group transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0B1E36] group-hover:text-[#002F6C]">
                      {lesson.number}. {lesson.title}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{lesson.subtitle}</p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                    {done ? "Completed" : `${lesson.estimatedMinutes} min`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EDF2F8]">
            <h2 className="text-lg font-semibold text-[#0B1E36] flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#002F6C]" />
              <span>Real-Life Practice Scenarios</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("practice")}
              className="text-xs font-medium text-[#002F6C] hover:underline whitespace-nowrap shrink-0"
            >
              All 9 scenarios
            </button>
          </div>

          <div className="divide-y divide-[#EDF2F8]">
            {PRACTICE_SCENARIOS.slice(0, 4).map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => onOpenScenario(sc.id)}
                className="w-full py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left group transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0B1E36] group-hover:text-[#002F6C]">
                    {sc.title}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{sc.category}</p>
                </div>
                <span className="text-xs font-medium text-[#002F6C] whitespace-nowrap shrink-0">
                  Practice
                </span>
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-[#EDF2F8] flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 flex items-center gap-1.5">
              <Bookmark className="h-3.5 w-3.5 text-[#002F6C]" />
              <span>Review saved words anytime in Vocabulary</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate("vocabulary")}
              className="text-xs font-medium text-[#002F6C] hover:underline whitespace-nowrap shrink-0"
            >
              Open Vocabulary
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
