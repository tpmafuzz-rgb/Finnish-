import { useEffect, useRef, useState } from "react";
import { Volume2, Turtle, Loader2, Info, Square } from "lucide-react";
import { TeacherVoice } from "../types";
import {
  AudioPlaybackStage,
  playFinnishAudio,
  stopCurrentAudio,
} from "../utils/audio";

interface AudioButtonProps {
  text: string;
  preference?: "auto" | "browser" | "text-only";
  voice?: TeacherVoice;
  compact?: boolean;
  onPlay?: () => void;
}

export function AudioButton({
  text,
  preference = "auto",
  voice,
  compact = false,
  onPlay,
}: AudioButtonProps) {
  const [activeMode, setActiveMode] = useState<"normal" | "slow" | null>(null);
  const [stage, setStage] = useState<AudioPlaybackStage>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function handlePlay(slow: boolean) {
    const mode = slow ? "slow" : "normal";

    // Clicking the currently active button stops playback immediately
    if (activeMode === mode && (stage === "playing" || stage === "loading")) {
      stopCurrentAudio();
      setActiveMode(null);
      setStage("idle");
      return;
    }

    setActiveMode(mode);
    setStage("loading");
    setNotice(null);

    const result = await playFinnishAudio(text, {
      slow,
      preference,
      voice,
      onStageChange: (nextStage) => {
        if (!mountedRef.current) return;
        setStage(nextStage);
        if (nextStage === "idle") {
          setActiveMode((prev) => (prev === mode ? null : prev));
        }
      },
    });

    if (!mountedRef.current) return;

    if (!result.cancelled) {
      setStage("idle");
      setActiveMode(null);
      if (result.ok) {
        onPlay?.();
      }
      if (result.message) {
        setNotice(result.message);
      }
    }
  }

  const normalActive = activeMode === "normal" && stage !== "idle";
  const slowActive = activeMode === "slow" && stage !== "idle";

  return (
    <div className="inline-flex flex-col items-start gap-1.5">
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => handlePlay(false)}
          aria-label={normalActive ? `Stop ${text}` : `Listen to ${text}`}
          aria-pressed={normalActive}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002F6C] whitespace-nowrap shrink-0 ${
            normalActive
              ? "border-[#002F6C] bg-[#002F6C] text-white hover:bg-[#002352]"
              : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:border-[#002F6C]/50 hover:bg-[#EDF2F8] hover:text-[#002F6C]"
          } ${compact ? "min-h-[40px] px-2.5 text-xs" : "min-h-[44px] px-3.5 text-sm"}`}
        >
          {normalActive && stage === "loading" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : normalActive && stage === "playing" ? (
            <Square className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#002F6C]" />
          )}
          <span>
            {normalActive && stage === "playing"
              ? "Stop"
              : compact
              ? "Play"
              : "Listen"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handlePlay(true)}
          aria-label={
            slowActive ? `Stop slow playback of ${text}` : `Listen slowly to ${text}`
          }
          aria-pressed={slowActive}
          title="Play at 0.68× teacher speed with natural pitch"
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002F6C] whitespace-nowrap shrink-0 ${
            slowActive
              ? "border-[#002F6C] bg-[#002F6C] text-white hover:bg-[#002352]"
              : "border-[#D9E2EE] bg-white text-slate-700 hover:border-[#002F6C]/50 hover:bg-[#EDF2F8] hover:text-[#002F6C]"
          } ${compact ? "min-h-[40px] px-2.5 text-xs" : "min-h-[44px] px-3 text-sm"}`}
        >
          {slowActive && stage === "loading" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : slowActive && stage === "playing" ? (
            <Square className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Turtle className="h-4 w-4 text-[#002F6C]/70" />
          )}
          <span>{slowActive && stage === "playing" ? "Stop" : "Slow"}</span>
        </button>
      </div>

      {notice && (
        <p className="flex items-start gap-1.5 text-xs text-slate-600 leading-snug max-w-xs">
          <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#002F6C]" />
          <span>{notice}</span>
        </p>
      )}
    </div>
  );
}
