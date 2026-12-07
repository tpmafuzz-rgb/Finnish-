import { useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  HelpCircle,
  Info,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { LessonData, ProgressState } from "../types";
import { AudioButton } from "./AudioButton";
import { SelfRecorder } from "./SelfRecorder";

interface LessonViewerProps {
  lesson: LessonData;
  planDayNumber?: number;
  audioPreference: "auto" | "browser" | "text-only";
  showPronunciationAids: boolean;
  aiAvailable: boolean;
  progress: ProgressState;
  onBack: () => void;
  onToggleSaveVocab: (vocabId: string) => void;
  onRecordSkill: (skill: keyof ProgressState["skillsPracticed"]) => void;
  onCompleteLesson: (lessonId: string, planDayNumber?: number) => void;
  onOpenPronunciationLab: () => void;
}

export function LessonViewer({
  lesson,
  planDayNumber,
  audioPreference,
  showPronunciationAids,
  aiAvailable,
  progress,
  onBack,
  onToggleSaveVocab,
  onRecordSkill,
  onCompleteLesson,
  onOpenPronunciationLab,
}: LessonViewerProps) {
  const [selectedListeningIdx, setSelectedListeningIdx] = useState<number | null>(null);
  const [showListeningHint, setShowListeningHint] = useState(false);

  const [selectedTileIndices, setSelectedTileIndices] = useState<number[]>([]);
  const [tileChecked, setTileChecked] = useState<boolean | null>(null);
  const [showSentenceHint, setShowSentenceHint] = useState(false);

  const [typedPractice, setTypedPractice] = useState("");
  const [typedChecked, setTypedChecked] = useState(false);

  const [reviewAnswers, setReviewAnswers] = useState<Record<string, number>>({});
  const [showReviewHints, setShowReviewHints] = useState<Record<string, boolean>>({});
  const [justCompleted, setJustCompleted] = useState(false);

  const isCompleted = progress.completedLessonIds.includes(lesson.id);

  function handleSelectListening(idx: number) {
    setSelectedListeningIdx(idx);
    onRecordSkill("listening");
  }

  function handleTileClick(tileIndex: number) {
    if (selectedTileIndices.includes(tileIndex)) {
      setSelectedTileIndices((prev) => prev.filter((i) => i !== tileIndex));
    } else {
      setSelectedTileIndices((prev) => [...prev, tileIndex]);
    }
    setTileChecked(null);
  }

  function checkSentence() {
    const built = selectedTileIndices
      .map((idx) => lesson.sentenceTask.tiles[idx])
      .join(" ")
      .trim();
    const ok = built === lesson.sentenceTask.correctAnswer;
    setTileChecked(ok);
    onRecordSkill("speakingOrTyping");
  }

  function resetSentence() {
    setSelectedTileIndices([]);
    setTileChecked(null);
  }

  function handleFinishLesson() {
    onCompleteLesson(lesson.id, planDayNumber);
    setJustCompleted(true);
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Top breadcrumb & return */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D9E2EE] bg-white px-3.5 text-sm font-medium text-[#0B1E36] hover:bg-[#EDF2F8] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4 text-[#002F6C]" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="font-medium text-[#002F6C]">Lesson {lesson.number}</span>
          <span aria-hidden="true">·</span>
          <span>Week {lesson.week}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-nums">{lesson.estimatedMinutes} min</span>
          {isCompleted && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Completed
              </span>
            </>
          )}
        </div>
      </div>

      {/* Lesson header */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white overflow-hidden">
        {lesson.image && (
          <div className="h-44 sm:h-52 w-full bg-[#EDF2F8] border-b border-[#D9E2EE]">
            <img
              src={lesson.image}
              alt={lesson.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#002F6C]">
              Lesson {lesson.number} · Practical situation
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1E36]">
              {lesson.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-600">{lesson.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#E7EEF6]">
            <div>
              <p className="text-xs font-semibold text-slate-500">Situation</p>
              <p className="text-sm text-[#0B1E36] mt-1 leading-relaxed">
                {lesson.situation}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Lesson goal</p>
              <p className="text-sm text-[#0B1E36] mt-1 leading-relaxed">
                {lesson.goal}
              </p>
            </div>
          </div>

          {lesson.number === 1 && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenPronunciationLab}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#002F6C]/30 bg-[#EDF2F8] px-4 text-sm font-medium text-[#002F6C] hover:bg-[#E1EAF5]"
              >
                <Volume2 className="h-4 w-4" />
                <span>Open full Alphabet & Sound Lab</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 1. Core words & phrases with pronunciation */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold text-[#0B1E36]">
            01. Key Finnish Words and Phrases
          </h2>
          <p className="text-xs text-slate-500">
            Pronunciation spellings are beginner aids—use audio and mouth tips together.
          </p>
        </div>

        <div className="divide-y divide-[#E7EEF6]">
          {lesson.phrases.map((phrase) => {
            const isSaved = Boolean(progress.vocabRecords[phrase.id]?.saved);
            return (
              <div key={phrase.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-lg sm:text-xl font-semibold text-[#0B1E36]">
                      {phrase.fi}
                    </p>
                    <p className="text-sm font-medium text-slate-700">{phrase.en}</p>
                    {showPronunciationAids && (
                      <p className="text-xs text-[#002F6C] font-medium">
                        Sound guide (approx.): {phrase.pronunciationAid}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <AudioButton
                      text={phrase.fi}
                      preference={audioPreference}
                      compact
                      onPlay={() => onRecordSkill("pronunciation")}
                    />
                    <button
                      type="button"
                      onClick={() => onToggleSaveVocab(phrase.id)}
                      aria-pressed={isSaved}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isSaved
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]"
                      }`}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="h-3.5 w-3.5" />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" />
                      )}
                      <span>{isSaved ? "Saved" : "Save"}</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-lg bg-[#EDF2F8]/80 px-3.5 py-2.5 text-xs text-slate-600 space-y-1">
                  <p>
                    <span className="font-semibold text-[#0B1E36]">Mouth & rhythm tip:</span>{" "}
                    {phrase.mouthTip}
                  </p>
                  <p>
                    <span className="font-semibold text-[#0B1E36]">Example:</span>{" "}
                    <span className="text-[#0B1E36] font-medium">{phrase.exampleFi}</span> — {phrase.exampleEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. One focused grammar idea */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold text-[#002F6C]">One grammar idea</p>
          <h2 className="text-xl font-semibold text-[#0B1E36] mt-0.5">
            02. {lesson.grammarTitle}
          </h2>
        </div>

        <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-3xl">
          {lesson.grammarExplanation}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {lesson.grammarExamples.map((ex, i) => (
            <div
              key={i}
              className="rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-4 space-y-1.5"
            >
              <p className="text-base font-semibold text-[#002F6C]">{ex.fi}</p>
              <p className="text-sm text-[#0B1E36]">{ex.en}</p>
              <p className="text-xs text-slate-600 pt-1">{ex.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Model dialogue (explicitly labeled as example) */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Practice model · Example conversation
          </p>
          <h2 className="text-xl font-semibold text-[#0B1E36] mt-0.5">
            03. {lesson.dialogueTitle}
          </h2>
        </div>

        <div className="space-y-3">
          {lesson.dialogue.map((line, i) => (
            <div
              key={i}
              className="rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#002F6C]">{line.speaker}</p>
                <p className="text-base font-semibold text-[#0B1E36]">{line.fi}</p>
                <p className="text-sm text-slate-700">{line.en}</p>
                {showPronunciationAids && (
                  <p className="text-xs text-[#002F6C]">{line.pronunciationAid}</p>
                )}
              </div>
              <AudioButton
                text={line.fi}
                preference={audioPreference}
                compact
                onPlay={() => onRecordSkill("listening")}
              />
            </div>
          ))}
        </div>
      </section>

      {/* 4. Listening & sound check */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-[#0B1E36]">
            04. Listening and Recognition Check
          </h2>
          <button
            type="button"
            onClick={() => setShowListeningHint((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D9E2EE] px-3 text-xs font-medium text-[#0B1E36] hover:bg-[#EDF2F8]"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#002F6C]" />
            <span>{showListeningHint ? "Hide hint" : "Show hint"}</span>
          </button>
        </div>

        <p className="text-sm sm:text-base text-[#0B1E36]">{lesson.listeningCheck.prompt}</p>

        {showListeningHint && (
          <p className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
            Hint: {lesson.listeningCheck.hint}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {lesson.listeningCheck.options.map((opt, idx) => {
            const isSelected = selectedListeningIdx === idx;
            const isCorrect = idx === lesson.listeningCheck.correctIndex;
            let stateClasses = "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]";
            if (isSelected) {
              stateClasses = isCorrect
                ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                : "border-amber-300 bg-amber-50 text-amber-950";
            }

            return (
              <button
                key={opt}
                type="button"
                onClick={() => handleSelectListening(idx)}
                className={`min-h-[48px] rounded-xl border p-3.5 text-left text-sm font-medium transition-colors ${stateClasses}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {selectedListeningIdx !== null && (
          <div className="rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-3.5 text-sm text-[#0B1E36]">
            <span className="font-semibold">
              {selectedListeningIdx === lesson.listeningCheck.correctIndex
                ? "Correct: "
                : "Good try — "}
            </span>
            {lesson.listeningCheck.explanation}
          </div>
        )}
      </section>

      {/* 5. Sentence-building + Speaking/Typing */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-6">
        <h2 className="text-xl font-semibold text-[#0B1E36]">
          05. Build & Say It Yourself
        </h2>

        {/* Sentence builder */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#0B1E36]">
                {lesson.sentenceTask.prompt}
              </p>
              <p className="text-xs text-slate-600">
                Tap the Finnish words in order—no timer, take your time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSentenceHint((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D9E2EE] px-3 text-xs font-medium text-[#0B1E36] hover:bg-[#EDF2F8]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#002F6C]" />
              <span>{showSentenceHint ? "Hide hint" : "Hint"}</span>
            </button>
          </div>

          {showSentenceHint && (
            <p className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900">
              Hint: {lesson.sentenceTask.hint}
            </p>
          )}

          {/* Answer strip */}
          <div className="min-h-[54px] rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-3 flex flex-wrap items-center gap-2">
            {selectedTileIndices.length === 0 ? (
              <span className="text-xs text-slate-500">
                Tap tiles below to build the sentence...
              </span>
            ) : (
              selectedTileIndices.map((tileIdx) => (
                <button
                  key={tileIdx}
                  type="button"
                  onClick={() => handleTileClick(tileIdx)}
                  className="min-h-[38px] rounded-lg border border-[#002F6C]/30 bg-white px-3 text-sm font-medium text-[#0B1E36]"
                >
                  {lesson.sentenceTask.tiles[tileIdx]}
                </button>
              ))
            )}
          </div>

          {/* Tile choices */}
          <div className="flex flex-wrap gap-2">
            {lesson.sentenceTask.tiles.map((tile, tileIdx) => {
              const used = selectedTileIndices.includes(tileIdx);
              return (
                <button
                  key={`${tile}-${tileIdx}`}
                  type="button"
                  onClick={() => handleTileClick(tileIdx)}
                  disabled={used}
                  className={`min-h-[44px] rounded-lg border px-4 text-sm font-medium transition-colors ${
                    used
                      ? "border-[#E7EEF6] bg-[#EDF2F8] text-slate-400"
                      : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:border-[#002F6C]/50 hover:bg-[#EDF2F8]/40"
                  }`}
                >
                  {tile}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={checkSentence}
              disabled={selectedTileIndices.length === 0}
              className="min-h-[44px] rounded-lg bg-[#002F6C] px-4 text-sm font-medium text-white hover:bg-[#002352] disabled:opacity-50"
            >
              Check sentence
            </button>
            <button
              type="button"
              onClick={resetSentence}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D9E2EE] bg-white px-3.5 text-sm font-medium text-[#0B1E36] hover:bg-[#EDF2F8]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset</span>
            </button>
          </div>

          {tileChecked !== null && (
            <div
              className={`rounded-xl border p-3.5 text-sm ${
                tileChecked
                  ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                  : "border-amber-200 bg-amber-50 text-amber-950"
              }`}
            >
              {tileChecked ? (
                <span>
                  Well done! “{lesson.sentenceTask.correctAnswer}” means “{lesson.sentenceTask.englishMeaning}”.
                </span>
              ) : (
                <span>
                  Almost there—try rearranging the tiles, or check the example:{" "}
                  <strong>{lesson.sentenceTask.correctAnswer}</strong>.
                </span>
              )}
            </div>
          )}
        </div>

        {/* Speaking or typing */}
        <div className="pt-5 border-t border-[#E7EEF6] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#0B1E36]">
                Practice speaking or typing this phrase
              </p>
              <p className="text-lg font-semibold text-[#002F6C] mt-1">
                {lesson.speakingPrompt.targetFi}
              </p>
              <p className="text-sm text-slate-700">{lesson.speakingPrompt.en}</p>
              {showPronunciationAids && (
                <p className="text-xs text-slate-500 mt-0.5">
                  Guide: {lesson.speakingPrompt.pronunciationAid}
                </p>
              )}
              <p className="text-xs text-slate-600 mt-1">
                Tip: {lesson.speakingPrompt.tip}
              </p>
            </div>
            <AudioButton
              text={lesson.speakingPrompt.targetFi}
              preference={audioPreference}
              onPlay={() => onRecordSkill("pronunciation")}
            />
          </div>

          <SelfRecorder
            targetFinnish={lesson.speakingPrompt.targetFi}
            aiAvailable={aiAvailable}
            onRecorded={() => onRecordSkill("speakingOrTyping")}
          />

          {/* Always-usable typing alternative */}
          <div className="space-y-2">
            <label
              htmlFor="typed-finnish-practice"
              className="block text-xs font-semibold text-[#0B1E36]"
            >
              Type the Finnish phrase from memory (tip: copy ä or ö buttons if your keyboard lacks them)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="typed-finnish-practice"
                type="text"
                value={typedPractice}
                onChange={(e) => {
                  setTypedPractice(e.target.value);
                  setTypedChecked(false);
                }}
                placeholder="Type in Finnish..."
                className="flex-1 min-w-[200px] min-h-[44px] rounded-lg border border-[#C6D4E5] bg-white px-3.5 text-sm text-[#0B1E36] focus:border-[#002F6C] focus:outline-none"
              />
              {["ä", "ö"].map((char) => (
                <button
                  key={char}
                  type="button"
                  onClick={() => {
                    setTypedPractice((p) => p + char);
                    setTypedChecked(false);
                  }}
                  className="min-h-[44px] min-w-[44px] rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] text-sm font-semibold text-[#002F6C] hover:bg-[#E1EAF5]"
                >
                  {char}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setTypedChecked(true);
                  onRecordSkill("speakingOrTyping");
                }}
                disabled={!typedPractice.trim()}
                className="min-h-[44px] rounded-lg border border-[#D9E2EE] bg-white px-4 text-sm font-medium text-[#0B1E36] hover:bg-[#EDF2F8] disabled:opacity-50"
              >
                Check typing
              </button>
            </div>

            {typedChecked && (
              <p className="text-xs text-slate-700">
                {typedPractice
                  .trim()
                  .toLowerCase()
                  .replace(/[.!?,]/g, "")
                  .replace(/\s+/g, " ") ===
                lesson.speakingPrompt.targetFi
                  .toLowerCase()
                  .replace(/[.!?,]/g, "")
                  .replace(/\s+/g, " ")
                  ? "Exact match! Including ä/ö accurately."
                  : `You wrote “${typedPractice.trim()}”. Compare with: “${lesson.speakingPrompt.targetFi}”.`}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 6. Quick Review & Finish */}
      <section className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-5">
        <h2 className="text-xl font-semibold text-[#0B1E36]">06. Quick Review</h2>

        <div className="space-y-5">
          {lesson.quickReview.map((q) => {
            const chosen = reviewAnswers[q.id];
            const showHint = showReviewHints[q.id];
            return (
              <div key={q.id} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0B1E36]">{q.prompt}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setShowReviewHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                    className="text-xs font-medium text-[#002F6C] hover:underline"
                  >
                    {showHint ? "Hide hint" : "Need a hint?"}
                  </button>
                </div>

                {showHint && (
                  <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Hint: {q.hint}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {q.options.map((opt, idx) => {
                    const isPicked = chosen === idx;
                    const isRight = idx === q.correctIndex;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setReviewAnswers((prev) => ({ ...prev, [q.id]: idx }))
                        }
                        className={`min-h-[44px] rounded-xl border p-3 text-left text-sm transition-colors ${
                          isPicked
                            ? isRight
                              ? "border-emerald-300 bg-emerald-50 font-medium text-emerald-950"
                              : "border-amber-300 bg-amber-50 text-amber-950"
                            : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:bg-[#EDF2F8]"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {chosen !== undefined && (
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-[#0B1E36]">
                      {chosen === q.correctIndex ? "Correct: " : "Note: "}
                    </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {lesson.officialNote && (
          <div className="rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-4 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
            <Info className="h-4 w-4 text-[#002F6C] shrink-0 mt-0.5" />
            <span>{lesson.officialNote}</span>
          </div>
        )}

        <div className="pt-2 border-t border-[#E7EEF6] flex flex-wrap items-center justify-between gap-3">
          {justCompleted || isCompleted ? (
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              <span>
                {justCompleted
                  ? "Lesson completed! Your progress is saved on this device."
                  : "You have completed this lesson. You can review or repeat it anytime."}
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              Ready to wrap up Lesson {lesson.number}? Mark it complete to update your plan.
            </p>
          )}

          <button
            type="button"
            onClick={handleFinishLesson}
            className="min-h-[46px] rounded-xl bg-[#002F6C] px-5 text-sm font-semibold text-white hover:bg-[#002352] transition-colors whitespace-nowrap shrink-0"
          >
            {isCompleted ? "Review & mark again" : "Complete lesson"}
          </button>
        </div>
      </section>
    </div>
  );
}
