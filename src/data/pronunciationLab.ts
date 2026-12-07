export interface AlphabetSoundItem {
  letter: string;
  name: string;
  roughGuide: string;
  mouthTip: string;
  exampleFi: string;
  exampleEn: string;
  highlight?: boolean;
}

export interface MinimalPairItem {
  id: string;
  type: "vowel" | "consonant";
  shortFi: string;
  shortEn: string;
  shortGuide: string;
  longFi: string;
  longEn: string;
  longGuide: string;
  tip: string;
}

export const ALPHABET_SOUNDS: AlphabetSoundItem[] = [
  {
    letter: "A a",
    name: "aa",
    roughGuide: "Like 'a' in 'father', open and relaxed",
    mouthTip: "Open your mouth comfortably with your tongue low and back.",
    exampleFi: "asema",
    exampleEn: "station",
  },
  {
    letter: "Ä ä",
    name: "ää",
    roughGuide: "Like 'a' in 'cat' (bright and forward)",
    mouthTip: "Keep your tongue forward near your lower front teeth and lips flat (not rounded).",
    exampleFi: "äiti",
    exampleEn: "mother",
    highlight: true,
  },
  {
    letter: "O o",
    name: "oo",
    roughGuide: "Like a pure, short 'o' in 'more' (no 'w' glide at the end)",
    mouthTip: "Round your lips steadily without sliding into 'oo' or 'ow'.",
    exampleFi: "opiskelija",
    exampleEn: "student",
  },
  {
    letter: "Ö ö",
    name: "öö",
    roughGuide: "Say 'e' (as in 'bed') while rounding your lips like 'o'",
    mouthTip: "Start with your tongue in the 'eh' position, then softly round your lips into a small circle.",
    exampleFi: "yö",
    exampleEn: "night",
    highlight: true,
  },
  {
    letter: "Y y",
    name: "yy",
    roughGuide: "Say 'ee' (as in 'see') while rounding your lips like 'oo'",
    mouthTip: "Keep your tongue high and forward as for 'ee', and push your lips forward in a tight circle.",
    exampleFi: "yksi",
    exampleEn: "one",
    highlight: true,
  },
  {
    letter: "E e",
    name: "ee",
    roughGuide: "Like 'e' in 'bed'",
    mouthTip: "Keep it crisp and steady—never slide into 'ey'.",
    exampleFi: "euro",
    exampleEn: "euro",
  },
  {
    letter: "I i",
    name: "ii",
    roughGuide: "Like 'ee' in 'see' (short when single, held when double)",
    mouthTip: "Corners of the mouth slightly pulled back, tongue high.",
    exampleFi: "kiitos",
    exampleEn: "thank you",
  },
  {
    letter: "U u",
    name: "uu",
    roughGuide: "Like 'oo' in 'boot'",
    mouthTip: "Round lips tightly and keep tongue pulled back.",
    exampleFi: "Suomi",
    exampleEn: "Finland",
  },
  {
    letter: "J j",
    name: "jii",
    roughGuide: "Always like English 'y' in 'yes'",
    mouthTip: "Never pronounce Finnish 'j' like 'jam'—always smooth 'y'!",
    exampleFi: "juna",
    exampleEn: "train (YOO-na)",
    highlight: true,
  },
  {
    letter: "R r",
    name: "är",
    roughGuide: "Lightly tapped or rolled 'r' at the front of the mouth",
    mouthTip: "Tap the tip of your tongue gently against the ridge behind your upper front teeth.",
    exampleFi: "raitiovaunu",
    exampleEn: "tram",
  },
  {
    letter: "H h",
    name: "hoo",
    roughGuide: "Soft, breathy 'h' (always pronounced, even before another consonant!)",
    mouthTip: "Let a gentle puff of air pass even in the middle of words like 'kahvi'.",
    exampleFi: "kahvi",
    exampleEn: "coffee (KAH-vi)",
  },
];

export const MINIMAL_PAIRS: MinimalPairItem[] = [
  {
    id: "mp-1",
    type: "vowel",
    shortFi: "tuli",
    shortEn: "fire",
    shortGuide: "TU-li (quick 'u')",
    longFi: "tuuli",
    longEn: "wind",
    longGuide: "TUU-li (hold 'uu' twice as long)",
    tip: "In Finnish, double letters aren't a different sound—they simply last twice as long.",
  },
  {
    id: "mp-2",
    type: "vowel",
    shortFi: "muta",
    shortEn: "mud",
    shortGuide: "MU-ta (quick 'u')",
    longFi: "muuta",
    longEn: "other / else",
    longGuide: "MUU-ta (hold 'uu' smoothly)",
    tip: "Keep your mouth steady while holding 'uu' so it doesn't wobble.",
  },
  {
    id: "mp-3",
    type: "vowel",
    shortFi: "tee",
    shortEn: "tea",
    shortGuide: "te (if short: 'make!' imperative)",
    longFi: "teetä",
    longEn: "some tea",
    longGuide: "TEE-tä (long 'ee', then open 'ä')",
    tip: "Notice how 'tee' holds 'ee' smoothly for two beats.",
  },
  {
    id: "mp-4",
    type: "consonant",
    shortFi: "mato",
    shortEn: "worm",
    shortGuide: "MA-to (smooth 't')",
    longFi: "matto",
    longEn: "rug / carpet",
    longGuide: "MAT-to (tiny pause on 't' before releasing '-to')",
    tip: "For double consonants (tt, kk, pp), close your tongue/lips for an extra beat before releasing the sound.",
  },
  {
    id: "mp-5",
    type: "consonant",
    shortFi: "kuka",
    shortEn: "who",
    shortGuide: "KU-ka (light 'k')",
    longFi: "kukka",
    longEn: "flower",
    longGuide: "KUK-ka (hold the 'k' closure briefly)",
    tip: "Hear the tiny silent pause inside 'kukka'—that's the double 'kk'.",
  },
  {
    id: "mp-6",
    type: "consonant",
    shortFi: "kisa",
    shortEn: "competition / race",
    shortGuide: "KI-sa (short 's')",
    longFi: "kissa",
    longEn: "cat",
    longGuide: "KIS-sa (longer hiss on 'ss')",
    tip: "With 'ss', 'll', 'mm', or 'nn', you simply keep the humming or hissing sound going twice as long.",
  },
];

export const STRESS_RHYTHM_EXAMPLES = [
  {
    word: "HEL-sin-ki",
    meaning: "Helsinki",
    note: "Strongest beat on HEL-, then smooth even syllables.",
  },
  {
    word: "Y-li-o-pis-to",
    meaning: "university",
    note: "Stress the very first 'Y-', not '-pis-'.",
  },
  {
    word: "O-pis-ke-li-ja",
    meaning: "student",
    note: "Stress 'O-' at the start; keep 'j' soft like 'y'.",
  },
  {
    word: "Mi-tä kuu-luu?",
    meaning: "How are you?",
    note: "Finnish sentences fall gently in pitch—even questions!",
  },
];
