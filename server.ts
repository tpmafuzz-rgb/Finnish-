import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function hasValidGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "MY_GEMINI_API_KEY" && key.length > 10);
}

const ai = hasValidGeminiKey()
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

const ttsAi = hasValidGeminiKey()
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

function sanitizeText(value: unknown, maxLen = 500): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const isTransient = status === 503 || status === 429;
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "6mb" }));

  // Health & AI availability check (never exposes secrets)
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      aiAvailable: Boolean(ai),
    });
  });

  // Guided Finnish conversation practice partner
  app.post("/api/practice/chat", async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: "AI practice partner is currently unavailable. You can continue using the prepared beginner dialogues.",
      });
    }

    const scenarioTitle = sanitizeText(req.body?.scenarioTitle, 120);
    const learnerGoal = sanitizeText(req.body?.learnerGoal, 240);
    const userMessage = sanitizeText(req.body?.userMessage, 400);
    const rawHistory = Array.isArray(req.body?.messages) ? req.body.messages.slice(-8) : [];

    if (!scenarioTitle || !userMessage) {
      return res.status(400).json({ error: "Scenario title and message are required." });
    }

    const formattedHistory = rawHistory
      .map((m: unknown) => {
        if (!m || typeof m !== "object") return null;
        const role = (m as { role?: unknown }).role === "user" ? "Learner" : "Partner";
        const text = sanitizeText((m as { text?: unknown }).text, 300);
        return text ? `${role}: ${text}` : null;
      })
      .filter(Boolean)
      .join("\n");

    const systemInstruction = `You are a warm, patient Finnish language practice partner for an international university student who speaks IELTS 6 English and is an absolute beginner in Finnish (working toward practical A1 communication).
Scenario: ${scenarioTitle}
Goal: ${learnerGoal || "Practice simple everyday Finnish politely."}

Rules:
1. Respond in natural, short, beginner-level Finnish (1 to 2 simple sentences, accurate spelling including ä and ö).
2. Explain any feedback gently in clear English. Never shame the learner for mistakes, spelling, or trying English words—encourage their effort and give 1 helpful correction or tip if needed.
3. Provide a simple beginner pronunciation guide for English speakers as a rough aid (never claim it is exact).
4. Provide 2-3 short, natural Finnish reply ideas with English meanings so the learner never feels stuck.
5. Never invent official Finnish government, immigration, university policy, or emergency/healthcare rules.`;

    const prompt = `${formattedHistory ? `Recent conversation:\n${formattedHistory}\n\n` : ""}Learner's new message: "${userMessage}"

Respond as the Finnish conversation partner in this scenario and return structured JSON.`;

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                finnishReply: {
                  type: Type.STRING,
                  description: "The partner's short, natural beginner Finnish reply.",
                },
                englishTranslation: {
                  type: Type.STRING,
                  description: "Accurate English translation of finnishReply.",
                },
                pronunciationGuide: {
                  type: Type.STRING,
                  description: "Approximate beginner pronunciation aid for English speakers.",
                },
                feedback: {
                  type: Type.STRING,
                  description: "Warm, gentle English feedback on the learner's message (1-2 short sentences).",
                },
                suggestedReplies: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      fi: { type: Type.STRING },
                      en: { type: Type.STRING },
                    },
                    required: ["fi", "en"],
                  },
                  description: "2 to 3 simple Finnish reply options for the learner.",
                },
              },
              required: [
                "finnishReply",
                "englishTranslation",
                "pronunciationGuide",
                "feedback",
                "suggestedReplies",
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json(parsed);
    } catch (err) {
      console.error("Gemini practice chat error:", err);
      return res.status(503).json({
        error: "The AI practice partner is temporarily busy. You can switch to Guided Dialogue mode right away or try again in a moment.",
      });
    }
  });

  // Phrase / grammar breakdown helper
  app.post("/api/practice/explain", async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: "AI explanations are unavailable right now.",
      });
    }

    const finnishText = sanitizeText(req.body?.finnishText, 240);
    const context = sanitizeText(req.body?.context, 200);

    if (!finnishText) {
      return res.status(400).json({ error: "Finnish phrase is required." });
    }

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Explain this Finnish phrase for an absolute beginner moving to Finland as a student: "${finnishText}". ${context ? `Context: ${context}.` : ""} Keep explanations concise, practical, and encouraging.`,
          config: {
            systemInstruction:
              "Explain Finnish words and simple grammar in clear IELTS-6-friendly English. Highlight vowel/consonant length or ä/ö sounds if relevant. Do not overwhelm with linguistic jargon.",
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                literalMeaning: { type: Type.STRING },
                wordByWord: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      meaning: { type: Type.STRING },
                      note: { type: Type.STRING },
                    },
                    required: ["word", "meaning", "note"],
                  },
                },
                pronunciationTip: { type: Type.STRING },
                usageTip: { type: Type.STRING },
              },
              required: ["literalMeaning", "wordByWord", "pronunciationTip", "usageTip"],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json(parsed);
    } catch (err) {
      console.error("Gemini explain error:", err);
      return res.status(503).json({
        error: "Extra phrase explanations are temporarily busy. Check the English translation and pronunciation guide below, or try again in a moment.",
      });
    }
  });

  // Finnish Text-to-Speech via Gemini TTS
  app.post("/api/tts", async (req, res) => {
    if (!ttsAi) {
      return res.status(503).json({
        error: "AI audio generation is unavailable.",
      });
    }

    const text = sanitizeText(req.body?.text, 240);
    const slow = Boolean(req.body?.slow);

    if (!text) {
      return res.status(400).json({ error: "Text is required." });
    }

    try {
      const response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: "gemini-3.8-flash-lite-tts",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: slow
                      ? "Pronounce this Finnish phrase slowly, clearly, and warmly for a beginner language learner. Keep double vowels and double consonants distinct."
                      : "Pronounce this Finnish phrase clearly and naturally at a calm conversational pace.",
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Kore" },
              },
            },
          },
        })
      );

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        return res.status(502).json({ error: "No audio returned." });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
      });
    } catch (err) {
      console.error("Gemini TTS error:", err);
      return res.status(503).json({
        error: "AI audio playback could not be generated right now.",
      });
    }
  });

  // Optional recorded audio transcription & gentle pronunciation check
  app.post("/api/pronunciation/check", async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: "Speech assessment is unavailable right now. You can replay your own recording and compare it with the guide.",
      });
    }

    const audioBase64 = typeof req.body?.audioBase64 === "string" ? req.body.audioBase64 : "";
    const mimeType = sanitizeText(req.body?.mimeType, 50);
    const targetFinnish = sanitizeText(req.body?.targetFinnish, 160);

    const allowedMimeTypes = ["audio/webm", "audio/mp4", "audio/wav", "audio/ogg", "audio/mpeg"];
    const baseMime = mimeType.split(";")[0].trim();

    if (!audioBase64 || audioBase64.length > 5_000_000 || !allowedMimeTypes.includes(baseMime) || !targetFinnish) {
      return res.status(400).json({ error: "Valid audio recording and target phrase are required." });
    }

    try {
      const transcribeResponse = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: baseMime,
                  data: audioBase64,
                },
              },
              {
                text: `Transcribe the spoken Finnish audio accurately. Expected beginner target phrase: "${targetFinnish}". If there is only silence or unclear noise, reply with "[unclear]".`,
              },
            ],
          },
        })
      );

      const heardText = (transcribeResponse.text ?? "").trim();

      if (!heardText || heardText.toLowerCase().includes("[unclear]") || heardText.length > 180) {
        return res.json({
          reliable: false,
          heardText: "",
          feedback:
            "The recording was too quiet or unclear to assess reliably. Try replaying your recording and listening to the model audio, or try again in a quiet space.",
        });
      }

      const evalResponse = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `A beginner Finnish learner tried saying: "${targetFinnish}".
The audio transcription heard: "${heardText}".
Give kind, practical, non-judgmental feedback in 2 short English sentences. Never shame them for an accent. Note if the words came through clearly or give 1 gentle tip (like holding a double vowel/consonant or placing stress on the first syllable).`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isClearMatch: { type: Type.BOOLEAN },
                feedback: { type: Type.STRING },
              },
              required: ["isClearMatch", "feedback"],
            },
          },
        })
      );

      const evalJson = JSON.parse((evalResponse.text ?? "{}").trim());
      return res.json({
        reliable: true,
        heardText,
        isClearMatch: Boolean(evalJson.isClearMatch),
        feedback: evalJson.feedback || "Good effort! Compare your recording with the model audio and focus on clear vowel sounds.",
      });
    } catch (err) {
      console.error("Pronunciation check error:", err);
      return res.status(502).json({
        error: "Could not assess the recording right now. You can still replay your recording and compare it with the pronunciation guide.",
      });
    }
  });

  // Dev vs Production static/Vite serving
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Finnish First Steps server running on http://localhost:${PORT}`);
  });
}

startServer();
