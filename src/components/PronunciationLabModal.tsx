import { useState } from "react";
import { X, Volume2, Info } from "lucide-react";
import {
  ALPHABET_SOUNDS,
  MINIMAL_PAIRS,
  STRESS_RHYTHM_EXAMPLES,
} from "../data/pronunciationLab";
import { AudioButton } from "./AudioButton";
import { SelfRecorder } from "./SelfRecorder";

interface PronunciationLabModalProps {
  open: boolean;
  onClose: () => void;
  audioPreference: "auto" | "browser" | "text-only";
  aiAvailable: boolean;
  onPracticeSound: () => void;
}

export function PronunciationLabModal({
  open,
  onClose,
  audioPreference,
  aiAvailable,
  onPracticeSound,
}: PronunciationLabModalProps) {
  const [tab, setTab] = useState<"alphabet" | "length" | "stress">("alphabet");
  const [selectedExample, setSelectedExample] = useState("Hyvää huomenta!");

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pronunciation-lab-title"
    >
      <div className="w-full sm:max-w-3xl max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#D9E2EE] bg-white overflow-hidden">
        {/* Header */}
        <div className="nordic-cross-surface flex items-center justify-between gap-4 px-5 py-4 text-white">
          <div>
            <h2
              id="pronunciation-lab-title"
              className="text-lg sm:text-xl font-semibold text-white"
            >
              Finnish Pronunciation Lab
            </h2>
            <p className="text-xs text-blue-100 mt-0.5">
              English-style spellings are gentle beginner aids—always pair them with audio and mouth tips.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pronunciation lab"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="border-b border-[#D9E2EE] bg-[#F5F8FC] px-5 py-2.5">
          <div className="inline-flex flex-wrap gap-1 rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] p-1">
            {[
              { id: "alphabet", label: "Alphabet, ä & ö" },
              { id: "length", label: "Short vs. long sounds" },
              { id: "stress", label: "Word stress & rhythm" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`min-h-[38px] rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? "bg-[#002F6C] text-white shadow-xs"
                    : "text-slate-600 hover:text-[#002F6C]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === "alphabet" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#D9E2EE] bg-[#EDF2F8] p-4 flex items-start gap-3">
                <Info className="h-4 w-4 text-[#002F6C] shrink-0 mt-0.5" />
                <p className="text-sm text-[#0B1E36] leading-relaxed">
                  Finnish <strong className="text-[#002F6C]">ä</strong> and{" "}
                  <strong className="text-[#002F6C]">ö</strong> are their own distinct letters at the end of the Finnish alphabet—never drop the two dots!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ALPHABET_SOUNDS.map((item) => (
                  <div
                    key={item.letter}
                    className={`rounded-xl border p-4 space-y-2 ${
                      item.highlight
                        ? "border-[#002F6C]/35 bg-[#EDF2F8]/80"
                        : "border-[#D9E2EE] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xl font-semibold text-[#0B1E36]">
                          {item.letter}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">
                          letter name: {item.name}
                        </span>
                      </div>
                      <AudioButton
                        text={item.exampleFi}
                        preference={audioPreference}
                        compact
                        onPlay={onPracticeSound}
                      />
                    </div>
                    <p className="text-sm text-[#0B1E36]">{item.roughGuide}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Mouth tip: {item.mouthTip}
                    </p>
                    <p className="text-xs text-slate-700 pt-1 border-t border-[#E7EEF6]">
                      Example:{" "}
                      <span className="font-semibold text-[#002F6C]">
                        {item.exampleFi}
                      </span>{" "}
                      ({item.exampleEn})
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "length" && (
            <div className="space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                In Finnish, holding a vowel or consonant twice as long changes the meaning of a word. Listen closely to these everyday pairs:
              </p>

              <div className="space-y-3">
                {MINIMAL_PAIRS.map((pair) => (
                  <div
                    key={pair.id}
                    className="rounded-xl border border-[#D9E2EE] bg-white p-4 space-y-3"
                  >
                    <div className="text-xs font-medium text-[#002F6C]">
                      {pair.type === "vowel"
                        ? "Short vs. long vowel"
                        : "Short vs. long consonant"}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-lg bg-[#F5F8FC] border border-[#E7EEF6] p-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-base font-semibold text-[#0B1E36]">
                            {pair.shortFi}
                          </p>
                          <p className="text-xs text-slate-600">
                            {pair.shortEn} · {pair.shortGuide}
                          </p>
                        </div>
                        <AudioButton
                          text={pair.shortFi}
                          preference={audioPreference}
                          compact
                          onPlay={onPracticeSound}
                        />
                      </div>

                      <div className="rounded-lg bg-[#EDF2F8] border border-[#002F6C]/20 p-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-base font-semibold text-[#002F6C]">
                            {pair.longFi}
                          </p>
                          <p className="text-xs text-slate-600">
                            {pair.longEn} · {pair.longGuide}
                          </p>
                        </div>
                        <AudioButton
                          text={pair.longFi}
                          preference={audioPreference}
                          compact
                          onPlay={onPracticeSound}
                        />
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">{pair.tip}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "stress" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#D9E2EE] bg-[#EDF2F8] p-4 space-y-2">
                <p className="text-sm font-semibold text-[#002F6C]">
                  Golden rule: Always stress the first syllable
                </p>
                <p className="text-sm text-[#0B1E36] leading-relaxed">
                  Unlike English, Finnish never shifts stress to the middle or end of a word. Sentences also flow calmly downward in pitch—even when asking a question.
                </p>
              </div>

              <div className="space-y-2.5">
                {STRESS_RHYTHM_EXAMPLES.map((ex) => (
                  <div
                    key={ex.word}
                    className="rounded-xl border border-[#D9E2EE] bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono-nums text-base font-semibold text-[#0B1E36]">
                        {ex.word}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {ex.meaning} · {ex.note}
                      </p>
                    </div>
                    <AudioButton
                      text={ex.word.replace(/-/g, "")}
                      preference={audioPreference}
                      compact
                      onPlay={onPracticeSound}
                    />
                  </div>
                ))}
              </div>

              {/* Quick try-aloud section */}
              <div className="pt-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="pronunciation-try-select"
                    className="text-sm font-semibold text-[#0B1E36] flex items-center gap-2"
                  >
                    <Volume2 className="h-4 w-4 text-[#002F6C]" />
                    <span>Try saying a phrase aloud</span>
                  </label>
                  <select
                    id="pronunciation-try-select"
                    value={selectedExample}
                    onChange={(e) => setSelectedExample(e.target.value)}
                    className="min-h-[40px] rounded-lg border border-[#C6D4E5] bg-white px-3 text-sm text-[#0B1E36] focus:border-[#002F6C] focus:outline-none"
                  >
                    <option value="Hyvää huomenta!">Hyvää huomenta! (Good morning!)</option>
                    <option value="Kiitos, hyvää.">Kiitos, hyvää. (Good, thank you.)</option>
                    <option value="Puhun vähän suomea.">Puhun vähän suomea. (I speak a little Finnish.)</option>
                    <option value="Anteeksi, voitko toistaa?">Anteeksi, voitko toistaa? (Excuse me, could you repeat?)</option>
                  </select>
                </div>

                <SelfRecorder
                  targetFinnish={selectedExample}
                  aiAvailable={aiAvailable}
                  onRecorded={onPracticeSound}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
