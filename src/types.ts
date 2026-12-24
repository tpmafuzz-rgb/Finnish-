export type NavSection =
  | "dashboard"
  | "plan"
  | "practice"
  | "vocabulary"
  | "progress"
  | "settings";

export type DailyMinutesOption = 15 | 20 | 30;

export type VocabStatus = "new" | "learning" | "confident";

export type TeacherVoice = "Kore" | "Zephyr" | "Charon" | "Puck";

export interface LearnerProfile {
  onboarded: boolean;
  dailyMinutes: DailyMinutesOption;
  moveDate: string | null; // ISO date string YYYY-MM-DD or null for "I'm not sure"
  audioPreference: "auto" | "browser" | "text-only";
  teacherVoice?: TeacherVoice;
  audioSpeed?: "clear" | "gentle";
  showPronunciationAids: boolean;
  createdAt: string;
}

export interface PhraseItem {
  id: string;
  fi: string;
  en: string;
  pronunciationAid: string;
  mouthTip: string;
  exampleFi: string;
  exampleEn: string;
  category: string;
}

export interface DialogueLine {
  speaker: string;
  fi: string;
  en: string;
  pronunciationAid: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  hint: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SentenceBuildTask {
  prompt: string;
  englishMeaning: string;
  tiles: string[];
  correctAnswer: string;
  hint: string;
}

export interface LessonData {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  week: 1 | 2 | 3 | 4;
  estimatedMinutes: number;
  situation: string;
  goal: string;
  image?: string;
  grammarTitle: string;
  grammarExplanation: string;
  grammarExamples: { fi: string; en: string; note: string }[];
  phrases: PhraseItem[];
  dialogueTitle: string;
  dialogue: DialogueLine[];
  listeningCheck: QuizQuestion;
  sentenceTask: SentenceBuildTask;
  speakingPrompt: {
    targetFi: string;
    en: string;
    pronunciationAid: string;
    tip: string;
  };
  quickReview: QuizQuestion[];
  officialNote?: string;
}

export interface PlanDayItem {
  day: number;
  week: 1 | 2 | 3 | 4;
  title: string;
  focusType: "lesson" | "pronunciation" | "practice" | "review" | "challenge";
  lessonId?: string;
  practiceScenarioId?: string;
  description: string;
  baseMinutes: number;
}

export interface VocabReviewRecord {
  id: string;
  saved: boolean;
  status: VocabStatus;
  reviewCount: number;
  correctCount: number;
  nextReviewAt: number; // timestamp ms
  lastReviewedAt?: number;
}

export interface PracticeScenario {
  id: string;
  title: string;
  category: string;
  situation: string;
  goal: string;
  image?: string;
  starterPromptFi: string;
  starterPromptEn: string;
  starterPronunciation: string;
  guidedSteps: {
    partnerFi: string;
    partnerEn: string;
    partnerPronunciation: string;
    choices: {
      fi: string;
      en: string;
      pronunciationAid: string;
      feedback: string;
    }[];
    sentenceFrame: string;
    hint: string;
  }[];
  officialNote?: string;
}

export interface ProgressState {
  completedLessonIds: string[];
  completedPlanDays: number[];
  skippedPlanDays: number[];
  customPlanOrder: number[]; // array of day numbers (1..28)
  completedScenarioIds: string[];
  vocabRecords: Record<string, VocabReviewRecord>;
  totalMinutesPracticed: number;
  skillsPracticed: {
    pronunciation: number;
    listening: number;
    speakingOrTyping: number;
    dialogues: number;
    vocabQuizzes: number;
  };
  lastActiveAt: string;
}
