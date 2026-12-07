import { useMemo, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import { PhraseItem, ProgressState, VocabStatus } from "../types";
import { ALL_VOCABULARY, VOCAB_CATEGORIES } from "../data/vocabulary";
import { AudioButton } from "./AudioButton";

interface VocabularyViewProps {
  progress: ProgressState;
  audioPreference: "auto" | "browser" | "text-only";
  showPronunciationAids: boolean;
  onToggleSave: (id: string) => void;
  onSetStatus: (id: string, status: VocabStatus) => void;
  onRecordReview: (id: string, correct: boolean) => void;
}

interface QuizQuestionItem {
  target: PhraseItem;
  options: PhraseItem[];
  correctIdx: number;
}

function buildQuizDeck(vocabRecords: ProgressState["vocabRecords"]): QuizQuestionItem[] {
  const now = Date.now();
  const prioritized = [...ALL_VOCABULARY].sort((a, b) => {
    const ra = vocabRecords[a.id];
    const rb = vocabRecords[b.id];
    const scoreA =
      (ra?.status === "learning" ? 4 : 0) +
      (ra?.saved ? 2 : 0) +
      (ra && ra.nextReviewAt <= now ? 3 : 0) -
      (ra?.status === "confident" ? 3 : 0);
    const scoreB =
      (rb?.status === "learning" ? 4 : 0) +
      (rb?.saved ? 2 : 0) +
      (rb && rb.nextReviewAt <= now ? 3 : 0) -
      (rb?.status === "confident" ? 3 : 0);
    return scoreB - scoreA;
  });

  const deck = prioritized.slice(0, 6);
  return deck.map((target, idx) => {
    const candidates = ALL_VOCABULARY.filter(
      (v) => v.id !== target.id && v.en.toLowerCase() !== target.en.toLowerCase()
    );
    const distractors: PhraseItem[] = [];
    const seenEn = new Set<string>([target.en.toLowerCase()]);
    for (let i = 0; i < candidates.length && distractors.length < 3; i++) {
      const candidate = candidates[(idx * 7 + i * 3) % candidates.length];
      if (!seenEn.has(candidate.en.toLowerCase())) {
        seenEn.add(candidate.en.toLowerCase());
        distractors.push(candidate);
      }
    }
    const optionsRaw = [target, ...distractors];
    const shift = idx % optionsRaw.length;
    const rotated = [
      ...optionsRaw.slice(shift),
      ...optionsRaw.slice(0, shift),
    ];
    return {
      target,
      options: rotated,
      correctIdx: rotated.findIndex((o) => o.id === target.id),
    };
  });
}

export function VocabularyView({
  progress,
  audioPreference,
  showPronunciationAids,
  onToggleSave,
  onSetStatus,
  onRecordReview,
}: VocabularyViewProps) {
  const [mode, setMode] = useState<"browse" | "quiz">("browse");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<"all" | "saved" | "learning" | "confident">("all");

  // Snapshotted quiz state so updating vocabRecords doesn't reshuffle mid-quiz
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionItem[]>(() =>
    buildQuizDeck(progress.vocabRecords)
  );
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizComplete, setQuizComplete] = useState(false);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_VOCABULARY.filter((item) => {
      const rec = progress.vocabRecords[item.id];
      if (category !== "All" && item.category !== category) return false;
      if (statusFilter === "saved" && !rec?.saved) return false;
      if (statusFilter === "learning" && rec?.status !== "learning") return false;
      if (statusFilter === "confident" && rec?.status !== "confident") return false;
      if (q) {
        return (
          item.fi.toLowerCase().includes(q) ||
          item.en.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [query, category, statusFilter, progress.vocabRecords]);

  const currentQuestion = quizQuestions[quizIndex];

  function handleAnswerQuiz(optionIdx: number) {
    if (selectedQuizOption !== null || !currentQuestion) return;
    setSelectedQuizOption(optionIdx);
    const correct = optionIdx === currentQuestion.correctIdx;
    if (correct) setQuizScore((s) => s + 1);
    onRecordReview(currentQuestion.target.id, correct);
  }

  function handleNextQuiz() {
    if (quizIndex + 1 < quizQuestions.length) {
      setQuizIndex((i) => i + 1);
      setSelectedQuizOption(null);
    } else {
      setQuizComplete(true);
    }
  }

  function restartQuiz() {
    setQuizQuestions(buildQuizDeck(progress.vocabRecords));
    setQuizIndex(0);
    setSelectedQuizOption(null);
    setQuizScore(0);
    setQuizComplete(false);
  }

  const savedTotal = Object.values(progress.vocabRecords).filter((r) => r.saved).length;
  const learningTotal = Object.values(progress.vocabRecords).filter(
    (r) => r.status === "learning"
  ).length;
  const confidentTotal = Object.values(progress.vocabRecords).filter(
    (r) => r.status === "confident"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1E36]">
            Finnish Vocabulary
          </h1>
          <p className="text-sm text-slate-600">
            <span className="font-mono-nums font-medium text-[#002F6C]">{savedTotal}</span> saved ·{" "}
            <span className="font-mono-nums font-medium text-[#002F6C]">{learningTotal}</span> learning ·{" "}
            <span className="font-mono-nums font-medium text-[#002F6C]">{confidentTotal}</span> confident
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] p-1">
          <button
            type="button"
            onClick={() => setMode("browse")}
            className={`min-h-[38px] rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === "browse"
                ? "bg-[#002F6C] text-white shadow-xs"
                : "text-slate-600 hover:text-[#002F6C]"
            }`}
          >
            Search & Browse
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("quiz");
              restartQuiz();
            }}
            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === "quiz"
                ? "bg-[#002F6C] text-white shadow-xs"
                : "text-slate-600 hover:text-[#002F6C]"
            }`}
          >
            <Sparkles className={`h-3.5 w-3.5 ${mode === "quiz" ? "text-blue-200" : "text-[#002F6C]"}`} />
            <span>Spaced Review Quiz</span>
          </button>
        </div>
      </div>

      {mode === "browse" ? (
        <div className="space-y-4">
          {/* Search and filters */}
          <div className="rounded-2xl border border-[#D9E2EE] bg-white p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#002F6C]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Finnish or English words (e.g., kiitos, coffee, äiti)..."
                  aria-label="Search vocabulary"
                  className="w-full min-h-[44px] rounded-lg border border-[#C6D4E5] bg-white pl-10 pr-3.5 text-sm text-[#0B1E36] focus:border-[#002F6C] focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[44px] rounded-lg border border-[#C6D4E5] bg-white px-3 text-sm text-[#0B1E36] focus:border-[#002F6C] focus:outline-none"
              >
                <option value="All">All categories</option>
                {VOCAB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex flex-wrap gap-1 rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] p-1">
              {(
                [
                  { id: "all", label: "All words" },
                  { id: "saved", label: "Saved" },
                  { id: "learning", label: "Learning" },
                  { id: "confident", label: "Confident" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab.id
                      ? "bg-[#002F6C] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#002F6C]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-[#D9E2EE] bg-white p-8 text-center space-y-2">
              <p className="text-base font-semibold text-[#0B1E36]">
                No vocabulary items match this filter
              </p>
              <p className="text-sm text-slate-600">
                Try clearing your search or saving words from any lesson.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item: PhraseItem) => {
                const rec = progress.vocabRecords[item.id];
                const saved = Boolean(rec?.saved);
                const status: VocabStatus = rec?.status || "new";

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#D9E2EE] bg-white p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-medium text-[#002F6C]">{item.category}</p>
                          <h2 className="text-xl font-semibold text-[#0B1E36] mt-0.5">
                            {item.fi}
                          </h2>
                          <p className="text-sm font-medium text-slate-700">
                            {item.en}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleSave(item.id)}
                          aria-pressed={saved}
                          className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap shrink-0 ${
                            saved
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]"
                          }`}
                        >
                          {saved ? (
                            <BookmarkCheck className="h-3.5 w-3.5" />
                          ) : (
                            <Bookmark className="h-3.5 w-3.5" />
                          )}
                          <span>{saved ? "Saved" : "Save"}</span>
                        </button>
                      </div>

                      {showPronunciationAids && (
                        <p className="text-xs text-[#002F6C] font-medium">
                          Pronunciation (approx.): {item.pronunciationAid}
                        </p>
                      )}

                      <div className="rounded-lg bg-[#EDF2F8]/80 p-3 text-xs text-slate-600 space-y-1">
                        <p>
                          <span className="font-semibold text-[#0B1E36]">Example:</span>{" "}
                          <span className="text-[#0B1E36] font-medium">{item.exampleFi}</span> — {item.exampleEn}
                        </p>
                        <p>{item.mouthTip}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E7EEF6]">
                      <AudioButton
                        text={item.fi}
                        preference={audioPreference}
                        compact
                      />

                      <div className="inline-flex rounded-lg border border-[#D9E2EE] bg-[#F5F8FC] p-0.5">
                        <button
                          type="button"
                          onClick={() => onSetStatus(item.id, "learning")}
                          className={`min-h-[36px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                            status === "learning"
                              ? "bg-amber-100 text-amber-900"
                              : "text-slate-600 hover:text-[#002F6C]"
                          }`}
                        >
                          Learning
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetStatus(item.id, "confident")}
                          className={`min-h-[36px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                            status === "confident"
                              ? "bg-emerald-100 text-emerald-900"
                              : "text-slate-600 hover:text-[#002F6C]"
                          }`}
                        >
                          Confident
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-5 max-w-2xl">
          {!quizComplete && currentQuestion ? (
            <>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-mono-nums font-medium text-[#002F6C]">
                  Card {quizIndex + 1} of {quizQuestions.length}
                </span>
                <span>Prioritizes words marked “Learning” & due items</span>
              </div>

              <div className="nordic-cross-surface rounded-xl p-5 flex flex-wrap items-center justify-between gap-3 text-white">
                <div>
                  <p className="text-xs text-blue-100">
                    {currentQuestion.target.category}
                  </p>
                  <p className="text-2xl font-semibold text-white mt-1">
                    {currentQuestion.target.fi}
                  </p>
                  {showPronunciationAids && (
                    <p className="text-xs text-blue-100 mt-1">
                      {currentQuestion.target.pronunciationAid}
                    </p>
                  )}
                </div>
                <AudioButton
                  text={currentQuestion.target.fi}
                  preference={audioPreference}
                  compact
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-[#0B1E36]">
                  Choose the English meaning:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const chosen = selectedQuizOption === idx;
                    const right = idx === currentQuestion.correctIdx;
                    let cls =
                      "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]";
                    if (selectedQuizOption !== null) {
                      if (right) {
                        cls =
                          "border-emerald-300 bg-emerald-50 text-emerald-950 font-medium";
                      } else if (chosen) {
                        cls = "border-amber-300 bg-amber-50 text-amber-950";
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleAnswerQuiz(idx)}
                        className={`min-h-[48px] rounded-xl border p-3.5 text-left text-sm transition-colors ${cls}`}
                      >
                        {opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedQuizOption !== null && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E7EEF6]">
                  <p className="text-xs text-slate-600">
                    {selectedQuizOption === currentQuestion.correctIdx
                      ? "Nice recall! Scheduled for later review."
                      : "Marked for earlier review so it stays fresh."}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuiz}
                    className="min-h-[44px] rounded-lg bg-[#002F6C] px-5 text-sm font-semibold text-white hover:bg-[#002352]"
                  >
                    {quizIndex + 1 < quizQuestions.length ? "Next word" : "See summary"}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-6 w-6" />
                <h2 className="text-lg font-semibold">Review session complete</h2>
              </div>
              <p className="text-sm text-slate-700">
                You got{" "}
                <strong className="font-mono-nums text-[#0B1E36]">
                  {quizScore} / {quizQuestions.length}
                </strong>{" "}
                right. Difficult words will come back sooner in your spaced review queue.
              </p>
              <button
                type="button"
                onClick={restartQuiz}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#002F6C] px-4 text-sm font-semibold text-white hover:bg-[#002352]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Review another set</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
