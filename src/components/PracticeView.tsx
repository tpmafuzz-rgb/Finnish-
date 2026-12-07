import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  Info,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
import { PracticeScenario } from "../types";
import { PRACTICE_SCENARIOS } from "../data/practiceScenarios";
import { AudioButton } from "./AudioButton";

interface PracticeViewProps {
  selectedScenarioId: string | null;
  onSelectScenario: (id: string | null) => void;
  audioPreference: "auto" | "browser" | "text-only";
  showPronunciationAids: boolean;
  aiAvailable: boolean;
  completedScenarioIds: string[];
  onCompleteScenario: (scenarioId: string) => void;
  onRecordDialogueTurn: () => void;
}

interface AiMessage {
  role: "partner" | "user";
  text: string;
  en?: string;
  pronunciationGuide?: string;
  feedback?: string;
  suggestedReplies?: { fi: string; en: string }[];
}

export function PracticeView({
  selectedScenarioId,
  onSelectScenario,
  audioPreference,
  showPronunciationAids,
  aiAvailable,
  completedScenarioIds,
  onCompleteScenario,
  onRecordDialogueTurn,
}: PracticeViewProps) {
  const scenario: PracticeScenario | undefined = PRACTICE_SCENARIOS.find(
    (s) => s.id === selectedScenarioId
  );

  if (!scenario) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1E36]">
            Guided Practice & Role-Play
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Practice everyday situations in Finland step by step. Start with selectable replies and sentence frames—no timers, no penalties.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PRACTICE_SCENARIOS.map((sc) => {
            const done = completedScenarioIds.includes(sc.id);
            return (
              <div
                key={sc.id}
                className="rounded-2xl border border-[#D9E2EE] bg-white overflow-hidden flex flex-col justify-between"
              >
                {sc.image && (
                  <div className="h-36 w-full bg-[#EDF2F8] border-b border-[#D9E2EE]">
                    <img
                      src={sc.image}
                      alt={sc.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-[#002F6C]">{sc.category}</p>
                    <h2 className="text-lg font-semibold text-[#0B1E36]">{sc.title}</h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {sc.situation}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E7EEF6]">
                    {done ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Practiced
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {sc.guidedSteps.length} guided turns
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectScenario(sc.id)}
                      className="min-h-[40px] rounded-lg bg-[#002F6C] px-4 text-xs font-semibold text-white hover:bg-[#002352] whitespace-nowrap shrink-0"
                    >
                      Start practice
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <ScenarioSession
      key={scenario.id}
      scenario={scenario}
      audioPreference={audioPreference}
      showPronunciationAids={showPronunciationAids}
      aiAvailable={aiAvailable}
      onBack={() => onSelectScenario(null)}
      onComplete={() => onCompleteScenario(scenario.id)}
      onRecordTurn={onRecordDialogueTurn}
    />
  );
}

function ScenarioSession({
  scenario,
  audioPreference,
  showPronunciationAids,
  aiAvailable,
  onBack,
  onComplete,
  onRecordTurn,
}: {
  scenario: PracticeScenario;
  audioPreference: "auto" | "browser" | "text-only";
  showPronunciationAids: boolean;
  aiAvailable: boolean;
  onBack: () => void;
  onComplete: () => void;
  onRecordTurn: () => void;
}) {
  const [mode, setMode] = useState<"guided" | "ai">("guided");

  // Guided mode state
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);
  const [customGuidedInput, setCustomGuidedInput] = useState("");
  const [customGuidedFeedback, setCustomGuidedFeedback] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [guidedFinished, setGuidedFinished] = useState(false);

  // AI mode state
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([
    {
      role: "partner",
      text: scenario.starterPromptFi,
      en: scenario.starterPromptEn,
      pronunciationGuide: scenario.starterPronunciation,
      suggestedReplies: scenario.guidedSteps[0]?.choices.map((c) => ({
        fi: c.fi,
        en: c.en,
      })),
    },
  ]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [explainData, setExplainData] = useState<{
    phrase: string;
    literalMeaning: string;
    pronunciationTip: string;
    usageTip: string;
  } | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const currentStep = scenario.guidedSteps[stepIdx];

  function handleGuidedNext() {
    if (stepIdx + 1 < scenario.guidedSteps.length) {
      setStepIdx((i) => i + 1);
      setSelectedChoiceIdx(null);
      setCustomGuidedInput("");
      setCustomGuidedFeedback(null);
      setShowHint(false);
    } else {
      setGuidedFinished(true);
      onComplete();
    }
  }

  function handleTryAgain() {
    setStepIdx(0);
    setSelectedChoiceIdx(null);
    setCustomGuidedInput("");
    setCustomGuidedFeedback(null);
    setShowHint(false);
    setGuidedFinished(false);
  }

  async function sendAiMessage(textToSend?: string) {
    const trimmed = (textToSend ?? aiInput).trim();
    if (!trimmed || aiLoading) return;

    const updatedHistory: AiMessage[] = [
      ...aiMessages,
      { role: "user", text: trimmed },
    ];
    setAiMessages(updatedHistory);
    if (!textToSend) setAiInput("");
    setAiLoading(true);
    setAiError(null);
    onRecordTurn();

    try {
      const res = await fetch("/api/practice/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: scenario.id,
          scenarioTitle: scenario.title,
          learnerGoal: scenario.goal,
          messages: updatedHistory.map((m) => ({ role: m.role, text: m.text })),
          userMessage: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(
          data?.error ||
            "AI practice partner is unavailable right now. Switch to Guided Dialogue mode to continue smoothly."
        );
      } else {
        setAiMessages((prev) => [
          ...prev,
          {
            role: "partner",
            text: data.finnishReply,
            en: data.englishTranslation,
            pronunciationGuide: data.pronunciationGuide,
            feedback: data.feedback,
            suggestedReplies: data.suggestedReplies,
          },
        ]);
        onComplete();
      }
    } catch {
      setAiError(
        "Could not reach the AI practice partner. Switch to Guided Dialogue mode anytime."
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function explainPhrase(finnishText: string) {
    if (!aiAvailable) return;
    setExplaining(true);
    setExplainError(null);
    try {
      const res = await fetch("/api/practice/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          finnishText,
          context: scenario.title,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setExplainData({
          phrase: finnishText,
          literalMeaning: data.literalMeaning,
          pronunciationTip: data.pronunciationTip,
          usageTip: data.usageTip,
        });
      } else {
        setExplainError(data?.error || "Unable to load an extra explanation right now.");
      }
    } catch {
      setExplainError("Unable to reach the explanation helper right now.");
    } finally {
      setExplaining(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D9E2EE] bg-white px-3.5 text-sm font-medium text-[#0B1E36] hover:bg-[#EDF2F8]"
        >
          <ArrowLeft className="h-4 w-4 text-[#002F6C]" />
          <span>All scenarios</span>
        </button>

        <div className="inline-flex rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] p-1">
          <button
            type="button"
            onClick={() => setMode("guided")}
            className={`min-h-[38px] rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === "guided"
                ? "bg-[#002F6C] text-white shadow-xs"
                : "text-slate-600 hover:text-[#002F6C]"
            }`}
          >
            Guided Dialogue
          </button>
          <button
            type="button"
            onClick={() => setMode("ai")}
            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === "ai"
                ? "bg-[#002F6C] text-white shadow-xs"
                : "text-slate-600 hover:text-[#002F6C]"
            }`}
          >
            <Sparkles className={`h-3.5 w-3.5 ${mode === "ai" ? "text-blue-200" : "text-[#002F6C]"}`} />
            <span>AI Partner</span>
          </button>
        </div>
      </div>

      {/* Scenario header */}
      <div className="nordic-cross-surface rounded-2xl p-6 space-y-2 text-white">
        <p className="text-xs text-blue-100">
          {scenario.category} · Example practice situation
        </p>
        <h1 className="text-2xl font-semibold text-white">{scenario.title}</h1>
        <p className="text-sm text-blue-50/90">{scenario.situation}</p>
        <p className="text-xs text-white font-medium pt-1">
          Goal: {scenario.goal}
        </p>
      </div>

      {mode === "guided" && (
        <div className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-5">
          {!guidedFinished ? (
            <>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-mono-nums font-medium text-[#002F6C]">
                  Turn {stepIdx + 1} of {scenario.guidedSteps.length}
                </span>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 font-medium text-[#002F6C] hover:underline"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>{showHint ? "Hide hint" : "Request a hint"}</span>
                </button>
              </div>

              {/* Partner line */}
              <div className="rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#002F6C]">
                    Conversation partner says
                  </p>
                  <p className="text-lg font-semibold text-[#0B1E36]">
                    {currentStep.partnerFi}
                  </p>
                  <p className="text-sm text-slate-700">{currentStep.partnerEn}</p>
                  {showPronunciationAids && (
                    <p className="text-xs text-[#002F6C]">
                      {currentStep.partnerPronunciation}
                    </p>
                  )}
                </div>
                <AudioButton
                  text={currentStep.partnerFi}
                  preference={audioPreference}
                  compact
                />
              </div>

              {showHint && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                  <p className="font-semibold">Hint & sentence frame:</p>
                  <p>{currentStep.hint}</p>
                  <p className="font-mono-nums pt-0.5">
                    Frame: {currentStep.sentenceFrame}
                  </p>
                </div>
              )}

              {/* Selectable beginner replies */}
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-[#0B1E36]">
                  Choose a reply (or write your own below):
                </p>
                <div className="space-y-2.5">
                  {currentStep.choices.map((ch, idx) => {
                    const selected = selectedChoiceIdx === idx;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border p-4 transition-colors ${
                          selected
                            ? "border-[#002F6C] bg-[#EDF2F8]/80"
                            : "border-[#D9E2EE] bg-white hover:border-[#002F6C]/40"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChoiceIdx(idx);
                              setCustomGuidedFeedback(null);
                              onRecordTurn();
                            }}
                            className="text-left flex-1 space-y-1"
                          >
                            <p className="text-base font-semibold text-[#0B1E36]">
                              {ch.fi}
                            </p>
                            <p className="text-sm text-slate-600">{ch.en}</p>
                            {showPronunciationAids && (
                              <p className="text-xs text-[#002F6C]">
                                {ch.pronunciationAid}
                              </p>
                            )}
                          </button>

                          <AudioButton
                            text={ch.fi}
                            preference={audioPreference}
                            compact
                          />
                        </div>

                        {selected && (
                          <p className="mt-3 pt-2.5 border-t border-[#D9E2EE] text-xs font-medium text-emerald-800">
                            {ch.feedback}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional free-response frame */}
              <div className="pt-3 border-t border-[#E7EEF6] space-y-2">
                <label
                  htmlFor="guided-custom-reply"
                  className="block text-xs font-semibold text-[#0B1E36]"
                >
                  Or try typing your own Finnish reply (frame: {currentStep.sentenceFrame})
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="guided-custom-reply"
                    type="text"
                    value={customGuidedInput}
                    onChange={(e) => setCustomGuidedInput(e.target.value)}
                    placeholder="Type a Finnish response..."
                    className="flex-1 min-w-[200px] min-h-[44px] rounded-lg border border-[#C6D4E5] bg-white px-3.5 text-sm text-[#0B1E36] focus:border-[#002F6C] focus:outline-none"
                  />
                  {["ä", "ö"].map((char) => (
                    <button
                      key={char}
                      type="button"
                      onClick={() => setCustomGuidedInput((p) => p + char)}
                      className="min-h-[44px] min-w-[44px] rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] text-sm font-semibold text-[#002F6C] hover:bg-[#E1EAF5]"
                    >
                      {char}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      if (!customGuidedInput.trim()) return;
                      onRecordTurn();
                      setCustomGuidedFeedback(
                        `Great effort! Compare “${customGuidedInput.trim()}” with the example: “${currentStep.choices[0].fi}”.`
                      );
                    }}
                    disabled={!customGuidedInput.trim()}
                    className="min-h-[44px] rounded-lg border border-[#D9E2EE] bg-white px-4 text-sm font-medium text-[#0B1E36] hover:bg-[#EDF2F8] disabled:opacity-50"
                  >
                    Try reply
                  </button>
                </div>
                {customGuidedFeedback && (
                  <p className="text-xs text-slate-700">{customGuidedFeedback}</p>
                )}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleGuidedNext}
                  disabled={selectedChoiceIdx === null && !customGuidedFeedback}
                  className="min-h-[44px] rounded-xl bg-[#002F6C] px-5 text-sm font-semibold text-white hover:bg-[#002352] disabled:opacity-50"
                >
                  {stepIdx + 1 < scenario.guidedSteps.length
                    ? "Next turn"
                    : "Finish scenario"}
                </button>
              </div>
            </>
          ) : (
            <div className="py-4 space-y-4">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-6 w-6" />
                <h2 className="text-lg font-semibold">Scenario completed</h2>
              </div>
              <p className="text-sm text-slate-700">
                Nice work practicing “{scenario.title}”. Feel free to repeat it anytime or switch to AI Partner mode for open conversation.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleTryAgain}
                  className="min-h-[44px] rounded-lg border border-[#D9E2EE] bg-white px-4 text-sm font-medium text-[#0B1E36] hover:bg-[#EDF2F8]"
                >
                  Try again
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="min-h-[44px] rounded-lg bg-[#002F6C] px-4 text-sm font-semibold text-white hover:bg-[#002352]"
                >
                  Choose another scenario
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === "ai" && (
        <div className="rounded-2xl border border-[#D9E2EE] bg-white p-6 space-y-5">
          {!aiAvailable && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-2.5 text-sm text-amber-950">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">AI practice partner is unavailable</p>
                <p className="text-xs">
                  The AI service is not currently configured or reachable. Use Guided Dialogue mode for full prepared beginner dialogues and feedback.
                </p>
                <button
                  type="button"
                  onClick={() => setMode("guided")}
                  className="mt-1 inline-flex text-xs font-semibold text-[#002F6C] underline"
                >
                  Switch to Guided Dialogue
                </button>
              </div>
            </div>
          )}

          {/* Conversation thread */}
          <div className="space-y-4">
            {aiMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-4 space-y-2 ${
                  msg.role === "user"
                    ? "border-[#002F6C]/30 bg-[#EDF2F8]/80 ml-4 sm:ml-10"
                    : "border-[#D9E2EE] bg-[#F5F8FC] mr-4 sm:mr-10"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#002F6C]">
                      {msg.role === "user" ? "You" : "Finnish Partner"}
                    </p>
                    <p className="text-base font-semibold text-[#0B1E36]">{msg.text}</p>
                    {msg.en && <p className="text-sm text-slate-700">{msg.en}</p>}
                    {showPronunciationAids && msg.pronunciationGuide && (
                      <p className="text-xs text-[#002F6C]">
                        Guide (approx.): {msg.pronunciationGuide}
                      </p>
                    )}
                  </div>

                  {msg.role === "partner" && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <AudioButton
                        text={msg.text}
                        preference={audioPreference}
                        compact
                      />
                      {aiAvailable && (
                        <button
                          type="button"
                          onClick={() => explainPhrase(msg.text)}
                          disabled={explaining}
                          className="min-h-[40px] rounded-lg border border-[#D9E2EE] bg-white px-2.5 text-xs font-medium text-[#0B1E36] hover:bg-[#EDF2F8]"
                        >
                          Explain
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {msg.feedback && (
                  <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    Gentle feedback: {msg.feedback}
                  </p>
                )}

                {msg.suggestedReplies &&
                  msg.suggestedReplies.length > 0 &&
                  idx === aiMessages.length - 1 && (
                    <div className="pt-2 space-y-1.5">
                      <p className="text-xs text-slate-500">
                        Need an idea? Tap a beginner reply:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {msg.suggestedReplies.map((sr, sIdx) => (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => sendAiMessage(sr.fi)}
                            disabled={!aiAvailable || aiLoading}
                            className="rounded-lg border border-[#D9E2EE] bg-white px-3 py-2 text-left text-xs hover:border-[#002F6C]/50 hover:bg-[#EDF2F8]/50 disabled:opacity-50"
                          >
                            <span className="block font-semibold text-[#0B1E36]">
                              {sr.fi}
                            </span>
                            <span className="block text-slate-500">{sr.en}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>

          {explainData && (
            <div className="rounded-xl border border-[#D9E2EE] bg-[#EDF2F8]/70 p-4 space-y-1.5 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-[#0B1E36]">
                  Breakdown: “{explainData.phrase}”
                </p>
                <button
                  type="button"
                  onClick={() => setExplainData(null)}
                  className="text-[#002F6C] hover:underline"
                >
                  Close
                </button>
              </div>
              <p>Meaning: {explainData.literalMeaning}</p>
              <p>Pronunciation: {explainData.pronunciationTip}</p>
              <p>Usage: {explainData.usageTip}</p>
            </div>
          )}

          {explainError && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              {explainError}
            </p>
          )}

          {aiError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span>{aiError}</span>
              <button
                type="button"
                onClick={() => setMode("guided")}
                className="font-semibold text-[#002F6C] underline whitespace-nowrap shrink-0"
              >
                Switch to Guided Dialogue
              </button>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendAiMessage();
            }}
            className="flex flex-wrap gap-2 pt-2 border-t border-[#E7EEF6]"
          >
            <input
              type="text"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              disabled={!aiAvailable || aiLoading}
              placeholder={
                aiAvailable
                  ? "Reply in beginner Finnish (or mix a little English)..."
                  : "AI mode unavailable—use Guided Dialogue"
              }
              className="flex-1 min-w-[210px] min-h-[44px] rounded-lg border border-[#C6D4E5] bg-white px-3.5 text-sm text-[#0B1E36] focus:border-[#002F6C] focus:outline-none disabled:bg-[#EDF2F8]"
            />
            {["ä", "ö"].map((char) => (
              <button
                key={char}
                type="button"
                disabled={!aiAvailable || aiLoading}
                onClick={() => setAiInput((p) => p + char)}
                className="min-h-[44px] min-w-[44px] rounded-lg border border-[#D9E2EE] bg-[#EDF2F8] text-sm font-semibold text-[#002F6C] disabled:opacity-50"
              >
                {char}
              </button>
            ))}
            <button
              type="submit"
              disabled={!aiAvailable || aiLoading || !aiInput.trim()}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#002F6C] px-4 text-sm font-semibold text-white hover:bg-[#002352] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {aiLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>Send</span>
            </button>
          </form>
        </div>
      )}

      {scenario.officialNote && (
        <div className="rounded-xl border border-[#D9E2EE] bg-white p-4 flex items-start gap-2.5 text-xs text-slate-600">
          <Info className="h-4 w-4 text-[#002F6C] shrink-0 mt-0.5" />
          <span>{scenario.officialNote}</span>
        </div>
      )}
    </div>
  );
}
