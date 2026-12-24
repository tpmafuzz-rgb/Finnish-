import { LESSONS } from "./lessons.ts";
import { ALL_VOCABULARY } from "./vocabulary.ts";
import { PRACTICE_SCENARIOS } from "./practiceScenarios.ts";
import {
  ALPHABET_SOUNDS,
  MINIMAL_PAIRS,
  STRESS_RHYTHM_EXAMPLES,
} from "./pronunciationLab.ts";

export function normalizeFinnishPhrase(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function getAllCurriculumAudioPhrases(): string[] {
  const unique = new Set<string>();
  const add = (value?: string) => {
    const cleaned = normalizeFinnishPhrase(value || "");
    if (cleaned) unique.add(cleaned);
  };

  // Settings voice preview sentence
  add("Hyvää huomenta! Puhun vähän suomea.");

  // All 13 lessons: key phrases, model dialogues, and speaking prompts
  for (const lesson of LESSONS) {
    for (const phrase of lesson.phrases) add(phrase.fi);
    for (const line of lesson.dialogue) add(line.fi);
    if (lesson.speakingPrompt?.targetFi) add(lesson.speakingPrompt.targetFi);
  }

  // Complete vocabulary deck
  for (const item of ALL_VOCABULARY) add(item.fi);

  // Guided practice scenarios: starter prompts, partner replies, selectable answers
  for (const scenario of PRACTICE_SCENARIOS) {
    add(scenario.starterPromptFi);
    for (const step of scenario.guidedSteps) {
      add(step.partnerFi);
      for (const choice of step.choices || []) add(choice.fi);
    }
  }

  // Pronunciation lab: alphabet examples, short/long minimal pairs, word stress words
  for (const sound of ALPHABET_SOUNDS) add(sound.exampleFi);
  for (const pair of MINIMAL_PAIRS) {
    add(pair.shortFi);
    add(pair.longFi);
  }
  for (const example of STRESS_RHYTHM_EXAMPLES) {
    add(example.word.replace(/-/g, ""));
  }

  return Array.from(unique);
}

export const ALL_CURRICULUM_AUDIO_PHRASES: string[] =
  getAllCurriculumAudioPhrases();
