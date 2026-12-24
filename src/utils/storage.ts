import { LearnerProfile, ProgressState, VocabStatus } from "../types";
import { PLAN_DAYS } from "../data/curriculumPlan";

const PROFILE_KEY = "ffs_learner_profile_v1";
const PROGRESS_KEY = "ffs_learning_progress_v1";

export const DEFAULT_PROFILE: LearnerProfile = {
  onboarded: false,
  dailyMinutes: 20,
  moveDate: null,
  audioPreference: "auto",
  teacherVoice: "Kore",
  audioSpeed: "clear",
  showPronunciationAids: true,
  createdAt: new Date().toISOString(),
};

export const DEFAULT_PROGRESS: ProgressState = {
  completedLessonIds: [],
  completedPlanDays: [],
  skippedPlanDays: [],
  customPlanOrder: PLAN_DAYS.map((d) => d.day),
  completedScenarioIds: [],
  vocabRecords: {},
  totalMinutesPracticed: 0,
  skillsPracticed: {
    pronunciation: 0,
    listening: 0,
    speakingOrTyping: 0,
    dialogues: 0,
    vocabQuizzes: 0,
  },
  lastActiveAt: new Date().toISOString(),
};

export function loadProfile(): LearnerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: LearnerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw);
    const defaultOrder = PLAN_DAYS.map((d) => d.day);
    const customOrder =
      Array.isArray(parsed.customPlanOrder) && parsed.customPlanOrder.length === 28
        ? parsed.customPlanOrder
        : defaultOrder;

    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      customPlanOrder: customOrder,
      skillsPracticed: {
        ...DEFAULT_PROGRESS.skillsPracticed,
        ...(parsed.skillsPracticed || {}),
      },
      vocabRecords: parsed.vocabRecords || {},
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: ProgressState): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function resetAllProgress(): ProgressState {
  const fresh: ProgressState = {
    ...DEFAULT_PROGRESS,
    lastActiveAt: new Date().toISOString(),
  };
  saveProgress(fresh);
  return fresh;
}

export function resetOnboardingAndAll(): { profile: LearnerProfile; progress: ProgressState } {
  const profile: LearnerProfile = {
    ...DEFAULT_PROFILE,
    createdAt: new Date().toISOString(),
  };
  const progress = resetAllProgress();
  saveProfile(profile);
  return { profile, progress };
}

export function computeNextReviewTimestamp(status: VocabStatus, correct: boolean): number {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  if (!correct) {
    return now + 2 * hour; // bring back soon
  }
  if (status === "confident") {
    return now + 72 * hour; // 3 days
  }
  if (status === "learning") {
    return now + 12 * hour;
  }
  return now + 24 * hour;
}
