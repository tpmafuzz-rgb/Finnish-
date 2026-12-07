import { useEffect, useRef, useState } from "react";
import { Mic, Square, Play, Loader2, CheckCircle2, Info } from "lucide-react";

interface SelfRecorderProps {
  targetFinnish: string;
  aiAvailable: boolean;
  onRecorded?: () => void;
}

export function SelfRecorder({
  targetFinnish,
  aiAvailable,
  onRecorded,
}: SelfRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>("audio/webm");
  const [checking, setChecking] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    reliable: boolean;
    heardText?: string;
    isClearMatch?: boolean;
    message: string;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  const isSupported =
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined";

  async function startRecording() {
    setMicError(null);
    setFeedback(null);
    if (!isSupported) {
      setMicError("Voice recording is not supported in this browser. You can still practice aloud or type below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chosenMime = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "";
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        const url = URL.createObjectURL(blob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        setMimeType(type);
        onRecorded?.();

        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === "string" ? reader.result : "";
          const base64 = result.includes(",") ? result.split(",")[1] : "";
          setAudioBase64(base64);
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setMicError(
        "Microphone access was blocked or unavailable. No problem—you can complete every lesson without a microphone."
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }

  function replayRecording() {
    if (!audioUrl) return;
    const audio = new Audio(audioUrl);
    audio.play().catch(() => {
      setMicError("Unable to replay the recording in this browser.");
    });
  }

  async function checkPronunciation() {
    if (!audioBase64) return;
    setChecking(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/pronunciation/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          targetFinnish,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          reliable: false,
          message:
            data?.error ||
            "Speech feedback is unavailable right now. Replay your recording and compare it with the model audio.",
        });
      } else {
        setFeedback({
          reliable: Boolean(data.reliable),
          heardText: data.heardText,
          isClearMatch: data.isClearMatch,
          message: data.feedback,
        });
      }
    } catch {
      setFeedback({
        reliable: false,
        message: "Could not reach the feedback service. Replay your recording to compare calmly with the model audio.",
      });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#0B1E36]">
            Optional voice check
          </p>
          <p className="text-xs text-slate-600">
            Record yourself to compare with the Finnish audio, or skip and type instead.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={!isSupported}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D9E2EE] bg-white px-3.5 text-sm font-medium text-[#0B1E36] hover:border-[#002F6C]/50 hover:bg-[#EDF2F8] hover:text-[#002F6C] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Mic className="h-4 w-4 text-[#002F6C]" />
              <span>{audioUrl ? "Record again" : "Record voice"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-amber-700 px-3.5 text-sm font-medium text-white hover:bg-amber-800 whitespace-nowrap shrink-0"
            >
              <Square className="h-4 w-4 fill-current" />
              <span>Stop recording</span>
            </button>
          )}

          {audioUrl && !recording && (
            <button
              type="button"
              onClick={replayRecording}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D9E2EE] bg-white px-3.5 text-sm font-medium text-[#0B1E36] hover:bg-[#EDF2F8] whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 text-[#002F6C]" />
              <span>Replay mine</span>
            </button>
          )}

          {audioBase64 && aiAvailable && !recording && (
            <button
              type="button"
              onClick={checkPronunciation}
              disabled={checking}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#002F6C] px-3.5 text-sm font-medium text-white hover:bg-[#002352] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {checking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>{checking ? "Listening..." : "Check clarity"}</span>
            </button>
          )}
        </div>
      </div>

      {micError && (
        <p className="flex items-start gap-2 text-xs text-slate-600">
          <Info className="h-4 w-4 shrink-0 text-[#002F6C] mt-0.5" />
          <span>{micError}</span>
        </p>
      )}

      {feedback && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            feedback.reliable && feedback.isClearMatch
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
              : "border-[#D9E2EE] bg-white text-[#0B1E36]"
          }`}
        >
          {feedback.heardText && (
            <p className="text-xs text-slate-600 mb-1">
              Heard: <span className="font-medium text-[#0B1E36]">“{feedback.heardText}”</span>
            </p>
          )}
          <p>{feedback.message}</p>
        </div>
      )}
    </div>
  );
}
