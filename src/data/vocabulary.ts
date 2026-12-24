import type { PhraseItem } from "../types.ts";
import { LESSONS } from "./lessons.ts";

const EXTRA_VOCABULARY: PhraseItem[] = [
  {
    id: "v-extra-1",
    fi: "kyllä / joo",
    en: "yes (standard / casual)",
    pronunciationAid: "KYL-lä / yoo",
    mouthTip: "Keep 'y' rounded in kyllä; 'joo' is everyday spoken Finnish.",
    exampleFi: "Joo, se sopii hyvin!",
    exampleEn: "Yes, that works well!",
    category: "Greetings & Polite",
  },
  {
    id: "v-extra-2",
    fi: "ei",
    en: "no",
    pronunciationAid: "ey",
    mouthTip: "Crisp 'eh-i' glide.",
    exampleFi: "Ei kiitos, minulla on jo pussi.",
    exampleEn: "No thank you, I already have a bag.",
    category: "Greetings & Polite",
  },
  {
    id: "v-extra-3",
    fi: "vessa",
    en: "restroom / toilet",
    pronunciationAid: "VES-sa",
    mouthTip: "Hold the double 'ss' slightly. Very common everyday word.",
    exampleFi: "Anteeksi, missä vessa on?",
    exampleEn: "Excuse me, where is the restroom?",
    category: "Everyday Needs",
  },
  {
    id: "v-extra-4",
    fi: "ruokala",
    en: "student cafeteria / canteen",
    pronunciationAid: "RUO-ka-la",
    mouthTip: "Smooth 'uo' glide after a light 'r'.",
    exampleFi: "Tavataan ruokalassa kello kaksitoista.",
    exampleEn: "Let's meet in the cafeteria at twelve.",
    category: "University & Study",
  },
  {
    id: "v-extra-5",
    fi: "tänään / huomenna",
    en: "today / tomorrow",
    pronunciationAid: "TÄ-nään / HUO-men-na",
    mouthTip: "Stretch 'ää' in tänään and hold 'nn' in huomenna.",
    exampleFi: "Nähdään huomenna luennolla!",
    exampleEn: "See you tomorrow at the lecture!",
    category: "Numbers & Time",
  },
  {
    id: "v-extra-6",
    fi: "sisään / ulos",
    en: "entrance (in) / exit (out)",
    pronunciationAid: "SI-sään / U-los",
    mouthTip: "Look for 'ULOS' on building exit doors.",
    exampleFi: "Uloskäynti on vasemmalla.",
    exampleEn: "The exit is on the left.",
    category: "Transport & Directions",
  },
  {
    id: "v-extra-7",
    fi: "lämmin / kylmä",
    en: "warm / cold",
    pronunciationAid: "LÄM-min / KYL-mä",
    mouthTip: "Keep 'y' rounded in kylmä and 'ä' open at the end.",
    exampleFi: "Tänään on kylmä ilma.",
    exampleEn: "Today the weather is cold.",
    category: "Everyday Needs",
  },
];

export const ALL_VOCABULARY: PhraseItem[] = [
  ...LESSONS.flatMap((lesson) => lesson.phrases),
  ...EXTRA_VOCABULARY,
];

export const VOCAB_CATEGORIES: string[] = Array.from(
  new Set(ALL_VOCABULARY.map((item) => item.category))
);
