import { useState } from "react";
import { Volume2, Turtle, Loader2, Info } from "lucide-react";
import { playFinnishAudio } from "../utils/audio";

interface AudioButtonProps {
  text: string;
  preference?: "auto" | "browser" | "text-only";
  compact?: boolean;
  onPlay?: () => void;
}

export function AudioButton({
  text,
  preference = "auto",
  compact = false,
  onPlay,
}: AudioButtonProps) {
  const [loadingMode, setLoadingMode] = useState<"normal" | "slow" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handlePlay(slow: boolean) {
    const mode = slow ? "slow" : "normal";
    setLoadingMode(mode);
    setNotice(null);
    const result = await playFinnishAudio(text, { slow, preference });
    setLoadingMode(null);
    if (result.ok) {
      onPlay?.();
    }
    if (result.message) {
      setNotice(result.message);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1.5">
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => handlePlay(false)}
          disabled={loadingMode !== null}
          aria-label={`Listen to ${text}`}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D9E2EE] bg-white font-medium text-[#0B1E36] transition-colors hover:border-[#002F6C]/50 hover:bg-[#EDF2F8] hover:text-[#002F6C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002F6C] disabled:opacity-60 whitespace-nowrap shrink-0 ${
            compact ? "min-h-[40px] px-2.5 text-xs" : "min-h-[44px] px-3.5 text-sm"
          }`}
        >
          {loadingMode === "normal" ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#002F6C]" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#002F6C]" />
          )}
          <span>{compact ? "Play" : "Listen"}</span>
        </button>

        <button
          type="button"
          onClick={() => handlePlay(true)}
          disabled={loadingMode !== null}
          aria-label={`Listen slowly to ${text}`}
          title="Play slowly"
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D9E2EE] bg-white font-medium text-slate-700 transition-colors hover:border-[#002F6C]/50 hover:bg-[#EDF2F8] hover:text-[#002F6C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002F6C] disabled:opacity-60 whitespace-nowrap shrink-0 ${
            compact ? "min-h-[40px] px-2.5 text-xs" : "min-h-[44px] px-3 text-sm"
          }`}
        >
          {loadingMode === "slow" ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#002F6C]" />
          ) : (
            <Turtle className="h-4 w-4 text-[#002F6C]/70" />
          )}
          <span>Slow</span>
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
