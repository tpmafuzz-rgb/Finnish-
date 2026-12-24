import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Home,
  MessageSquare,
  Settings,
} from "lucide-react";
import {
  DailyMinutesOption,
  LearnerProfile,
  NavSection,
  ProgressState,
  VocabStatus,
} from "./types";
import { LESSONS } from "./data/lessons";
import { PLAN_DAYS } from "./data/curriculumPlan";
import {
  computeNextReviewTimestamp,
  loadProfile,
  loadProgress,
  resetAllProgress,
  resetOnboardingAndAll,
  saveProfile,
  saveProgress,
} from "./utils/storage";
import { Onboarding } from "./components/Onboarding";
import { DashboardView } from "./components/DashboardView";
import { LearningPlanView } from "./components/LearningPlanView";
import { PracticeView } from "./components/PracticeView";
import { VocabularyView } from "./components/VocabularyView";
import { ProgressView } from "./components/ProgressView";
import { SettingsView } from "./components/SettingsView";
import { LessonViewer } from "./components/LessonViewer";
import { PronunciationLabModal } from "./components/PronunciationLabModal";
import { FinnishFlagMark } from "./components/FinnishFlagMark";
import {
  configureAudioDefaults,
  refreshAudioManifest,
  prefetchAudioPack,
  getBundledTtsProvider,
  TtsProvider,
} from "./utils/audio";

export default function App() {
  const [profile, setProfile] = useState<LearnerProfile>(() => loadProfile());
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [section, setSection] = useState<NavSection>("dashboard");
  const [activeLesson, setActiveLesson] = useState<{
    lessonId: string;
    planDay?: number;
  } | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(null);
  const [activePracticePlanDay, setActivePracticePlanDay] = useState<number | null>(null);
  const [pronunciationLabOpen, setPronunciationLabOpen] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [ttsProvider, setTtsProvider] = useState<TtsProvider>(() => getBundledTtsProvider());

  useEffect(() => {
    let active = true;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    fetch("/api/health")
      .then(async (res) => {
        const ct = res.headers.get("content-type") || "";
        if (!res.ok || !ct.includes("json")) return null;
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (!data) {
          setAiAvailable(false);
          setTtsProvider(getBundledTtsProvider());
          return;
        }
        setAiAvailable(Boolean(data?.aiAvailable));
        const provider: TtsProvider =
          data?.ttsProvider === "elevenlabs"
            ? "elevenlabs"
            : data?.ttsProvider === "gemini"
            ? "gemini"
            : getBundledTtsProvider();
        setTtsProvider(provider);
      })
      .catch(() => {
        if (!active) return;
        setAiAvailable(false);
        setTtsProvider(getBundledTtsProvider());
      });

    void refreshAudioManifest();
    prefetchAudioPack("/audio/packs/pack-0.json");

    const voice = profile.teacherVoice || "Kore";
    pollTimer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/audio/status?voice=${encodeURIComponent(voice)}`,
          { cache: "no-store" }
        );
        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || !contentType.includes("json")) {
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
          }
          return;
        }
        if (!active) return;
        const status = await res.json();
        if (status?.generatedThisRun > 0) {
          void refreshAudioManifest();
        }
        if (!status?.inProgress && pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
      } catch {
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
      }
    }, 5000);

    return () => {
      active = false;
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [profile.teacherVoice]);

  useEffect(() => {
    configureAudioDefaults({
      teacherVoice: profile.teacherVoice || "Kore",
      audioSpeed: profile.audioSpeed || "clear",
      ttsProvider,
    });
  }, [profile.teacherVoice, profile.audioSpeed, ttsProvider]);

  function updateProfile(next: LearnerProfile) {
    setProfile(next);
    saveProfile(next);
  }

  function updateProgress(updater: (prev: ProgressState) => ProgressState) {
    setProgress((prev) => {
      const next = {
        ...updater(prev),
        lastActiveAt: new Date().toISOString(),
      };
      saveProgress(next);
      return next;
    });
  }

  function handleNavigate(target: NavSection) {
    setActiveLesson(null);
    if (target !== "practice") {
      setSelectedScenarioId(null);
      setActivePracticePlanDay(null);
    }
    setSection(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleOpenLesson(lessonId: string, planDay?: number) {
    setActiveLesson({ lessonId, planDay });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleOpenScenario(scenarioId: string, planDay?: number) {
    setActiveLesson(null);
    setSelectedScenarioId(scenarioId);
    setActivePracticePlanDay(planDay ?? null);
    setSection("practice");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleToggleSaveVocab(vocabId: string) {
    updateProgress((prev) => {
      const existing = prev.vocabRecords[vocabId];
      const nextSaved = !existing?.saved;
      return {
        ...prev,
        vocabRecords: {
          ...prev.vocabRecords,
          [vocabId]: {
            id: vocabId,
            saved: nextSaved,
            status: existing?.status || (nextSaved ? "learning" : "new"),
            reviewCount: existing?.reviewCount || 0,
            correctCount: existing?.correctCount || 0,
            nextReviewAt: existing?.nextReviewAt || Date.now(),
            lastReviewedAt: existing?.lastReviewedAt,
          },
        },
      };
    });
  }

  function handleSetVocabStatus(vocabId: string, status: VocabStatus) {
    updateProgress((prev) => {
      const existing = prev.vocabRecords[vocabId];
      return {
        ...prev,
        vocabRecords: {
          ...prev.vocabRecords,
          [vocabId]: {
            id: vocabId,
            saved: existing?.saved ?? true,
            status,
            reviewCount: (existing?.reviewCount || 0) + 1,
            correctCount: existing?.correctCount || 0,
            nextReviewAt: computeNextReviewTimestamp(status, status === "confident"),
            lastReviewedAt: Date.now(),
          },
        },
      };
    });
  }

  function handleRecordVocabReview(vocabId: string, correct: boolean) {
    updateProgress((prev) => {
      const existing = prev.vocabRecords[vocabId];
      const nextStatus: VocabStatus = correct
        ? existing?.status === "learning"
          ? "confident"
          : existing?.status || "confident"
        : "learning";
      return {
        ...prev,
        skillsPracticed: {
          ...prev.skillsPracticed,
          vocabQuizzes: prev.skillsPracticed.vocabQuizzes + 1,
        },
        vocabRecords: {
          ...prev.vocabRecords,
          [vocabId]: {
            id: vocabId,
            saved: existing?.saved ?? true,
            status: nextStatus,
            reviewCount: (existing?.reviewCount || 0) + 1,
            correctCount: (existing?.correctCount || 0) + (correct ? 1 : 0),
            nextReviewAt: computeNextReviewTimestamp(nextStatus, correct),
            lastReviewedAt: Date.now(),
          },
        },
      };
    });
  }

  function handleRecordSkill(skill: keyof ProgressState["skillsPracticed"]) {
    updateProgress((prev) => ({
      ...prev,
      skillsPracticed: {
        ...prev.skillsPracticed,
        [skill]: prev.skillsPracticed[skill] + 1,
      },
    }));
  }

  function handleCompleteLesson(lessonId: string, planDay?: number) {
    const lesson = LESSONS.find((l) => l.id === lessonId);
    const matchingPrimaryDay = PLAN_DAYS.find(
      (d) => d.lessonId === lessonId && d.focusType === "lesson"
    )?.day;
    const dayToMark = planDay ?? matchingPrimaryDay;

    updateProgress((prev) => {
      const nextLessons = prev.completedLessonIds.includes(lessonId)
        ? prev.completedLessonIds
        : [...prev.completedLessonIds, lessonId];
      const nextDays =
        dayToMark && !prev.completedPlanDays.includes(dayToMark)
          ? [...prev.completedPlanDays, dayToMark]
          : prev.completedPlanDays;
      return {
        ...prev,
        completedLessonIds: nextLessons,
        completedPlanDays: nextDays,
        totalMinutesPracticed:
          prev.totalMinutesPracticed + (lesson?.estimatedMinutes || profile.dailyMinutes),
      };
    });
  }

  function handleCompleteScenario(scenarioId: string) {
    const matchingScenarioDay = PLAN_DAYS.find(
      (d) => d.practiceScenarioId === scenarioId && d.focusType !== "challenge"
    )?.day;
    const dayToMark = activePracticePlanDay ?? matchingScenarioDay;

    updateProgress((prev) => ({
      ...prev,
      completedScenarioIds: prev.completedScenarioIds.includes(scenarioId)
        ? prev.completedScenarioIds
        : [...prev.completedScenarioIds, scenarioId],
      completedPlanDays:
        dayToMark && !prev.completedPlanDays.includes(dayToMark)
          ? [...prev.completedPlanDays, dayToMark]
          : prev.completedPlanDays,
      totalMinutesPracticed: prev.totalMinutesPracticed + 10,
    }));
  }

  function handleToggleSkipDay(dayNumber: number) {
    updateProgress((prev) => {
      const exists = prev.skippedPlanDays.includes(dayNumber);
      return {
        ...prev,
        skippedPlanDays: exists
          ? prev.skippedPlanDays.filter((d) => d !== dayNumber)
          : [...prev.skippedPlanDays, dayNumber],
      };
    });
  }

  function handleMoveDay(dayNumber: number, direction: "up" | "down") {
    updateProgress((prev) => {
      const order = [...prev.customPlanOrder];
      const idx = order.indexOf(dayNumber);
      if (idx === -1) return prev;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= order.length) return prev;
      [order[idx], order[swapIdx]] = [order[swapIdx], order[idx]];
      return {
        ...prev,
        customPlanOrder: order,
      };
    });
  }

  function handleResetPlanOrder() {
    updateProgress((prev) => ({
      ...prev,
      customPlanOrder: Array.from({ length: 28 }, (_, i) => i + 1),
      skippedPlanDays: [],
    }));
  }

  function handleChangeDailyMinutes(mins: DailyMinutesOption) {
    updateProfile({ ...profile, dailyMinutes: mins });
  }

  if (!profile.onboarded) {
    return (
      <Onboarding
        initialProfile={profile}
        onComplete={(completedProfile) => {
          updateProfile(completedProfile);
          setSection("dashboard");
        }}
      />
    );
  }

  const currentLessonData = activeLesson
    ? LESSONS.find((l) => l.id === activeLesson.lessonId)
    : null;

  const desktopNavItems: { id: NavSection; label: string }[] = [
    { id: "dashboard", label: "Dashboard" },
    { id: "plan", label: "Learning Plan" },
    { id: "practice", label: "Practice" },
    { id: "vocabulary", label: "Vocabulary" },
    { id: "progress", label: "Progress" },
  ];

  const mobileTabItems: {
    id: NavSection;
    label: string;
    Icon: typeof Home;
  }[] = [
    { id: "dashboard", label: "Home", Icon: Home },
    { id: "plan", label: "Plan", Icon: CalendarDays },
    { id: "practice", label: "Practice", Icon: MessageSquare },
    { id: "vocabulary", label: "Vocab", Icon: BookOpen },
    { id: "progress", label: "Progress", Icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen finland-bg-gradient text-[#0B1E36] flex flex-col">
      {/* Desktop & Mobile Top Header (non-sticky on mobile to preserve >90% vertical scroll space) */}
      <header className="border-b border-[#D9E2EE] bg-white/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark with Siniristilippu emblem */}
          <button
            type="button"
            onClick={() => handleNavigate("dashboard")}
            className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-semibold tracking-tight text-[#0B1E36] whitespace-nowrap shrink-0 text-left"
          >
            <FinnishFlagMark />
            <span>Finnish First Steps</span>
          </button>

          {/* Zone 2: 5 single-line desktop nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {desktopNavItems.map((item) => {
              const active = !currentLessonData && section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? "border-[#002F6C] text-[#002F6C] font-semibold"
                      : "border-transparent hover:text-[#002F6C] hover:border-[#D9E2EE]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary/settings action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate("settings")}
              aria-label="Settings"
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                section === "settings" && !currentLessonData
                  ? "border-[#002F6C] bg-[#002F6C] text-white"
                  : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]"
              }`}
            >
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {currentLessonData ? (
          <LessonViewer
            key={currentLessonData.id}
            lesson={currentLessonData}
            planDayNumber={activeLesson?.planDay}
            audioPreference={profile.audioPreference}
            showPronunciationAids={profile.showPronunciationAids}
            aiAvailable={aiAvailable}
            progress={progress}
            onBack={() => setActiveLesson(null)}
            onToggleSaveVocab={handleToggleSaveVocab}
            onRecordSkill={handleRecordSkill}
            onCompleteLesson={handleCompleteLesson}
            onOpenPronunciationLab={() => setPronunciationLabOpen(true)}
          />
        ) : section === "dashboard" ? (
          <DashboardView
            profile={profile}
            progress={progress}
            onNavigate={handleNavigate}
            onOpenLesson={handleOpenLesson}
            onOpenScenario={handleOpenScenario}
            onOpenPronunciationLab={() => setPronunciationLabOpen(true)}
          />
        ) : section === "plan" ? (
          <LearningPlanView
            profile={profile}
            progress={progress}
            onOpenLesson={handleOpenLesson}
            onOpenScenario={handleOpenScenario}
            onToggleSkipDay={handleToggleSkipDay}
            onMoveDay={handleMoveDay}
            onResetPlanOrder={handleResetPlanOrder}
          />
        ) : section === "practice" ? (
          <PracticeView
            selectedScenarioId={selectedScenarioId}
            onSelectScenario={setSelectedScenarioId}
            audioPreference={profile.audioPreference}
            showPronunciationAids={profile.showPronunciationAids}
            aiAvailable={aiAvailable}
            completedScenarioIds={progress.completedScenarioIds}
            onCompleteScenario={handleCompleteScenario}
            onRecordDialogueTurn={() => handleRecordSkill("dialogues")}
          />
        ) : section === "vocabulary" ? (
          <VocabularyView
            progress={progress}
            audioPreference={profile.audioPreference}
            showPronunciationAids={profile.showPronunciationAids}
            onToggleSave={handleToggleSaveVocab}
            onSetStatus={handleSetVocabStatus}
            onRecordReview={handleRecordVocabReview}
          />
        ) : section === "progress" ? (
          <ProgressView
            profile={profile}
            progress={progress}
            onChangeDailyMinutes={handleChangeDailyMinutes}
            onResetProgress={() => setProgress(resetAllProgress())}
          />
        ) : (
          <SettingsView
            profile={profile}
            aiAvailable={aiAvailable}
            ttsProvider={ttsProvider}
            onUpdateProfile={updateProfile}
            onResetAll={() => {
              const fresh = resetOnboardingAndAll();
              setProfile(fresh.profile);
              setProgress(fresh.progress);
              setActiveLesson(null);
              setSelectedScenarioId(null);
            }}
          />
        )}
      </main>

      {/* Fixed Mobile Bottom Tab Bar (under 15% mobile height cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#D9E2EE] bg-white/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-5 h-15 items-center">
          {mobileTabItems.map(({ id, label, Icon }) => {
            const active = !currentLessonData && section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? "text-[#002F6C] font-semibold" : "text-slate-500"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-4 h-[2px] bg-[#002F6C]"
                  />
                )}
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Pronunciation Lab Modal */}
      <PronunciationLabModal
        open={pronunciationLabOpen}
        onClose={() => setPronunciationLabOpen(false)}
        audioPreference={profile.audioPreference}
        aiAvailable={aiAvailable}
        onPracticeSound={() => handleRecordSkill("pronunciation")}
      />
    </div>
  );
}
