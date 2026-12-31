export interface VisionAnswers {
  tuesday: string;
  words: string;
  more: string;
}

export const VISION_QUESTIONS: { key: keyof VisionAnswers; ask: (year: number) => string; hint: string }[] = [
  { key: "tuesday", ask: () => "What does your ideal Tuesday morning look like?", hint: "Slow coffee, a walk, no rushing" },
  { key: "words", ask: (year) => `Pick 3 words for your ${year}`, hint: "Calm, strong, creative" },
  { key: "more", ask: () => "What do you want more room for?", hint: "Family dinners and early nights" },
];

const tidy = (text: string) => text.trim().replace(/\s+/g, " ").replace(/[.!,;\s]+$/, "").slice(0, 200);
/** Keeps "I" and names like "Mom" or "NYC" as typed; only an ordinary first word loses its capital. */
const lower = (text: string) => /^(I\b|I'|I’|[A-Z]{2})/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);

function threeWords(text: string): string[] {
  const clean = tidy(text);
  const parts = /[,;/&\n]|\band\b/i.test(clean) ? clean.split(/[,;/&\n]|\band\b/i) : clean.split(" ");
  return [...new Set(parts.map((word) => tidy(word).toLowerCase()).filter(Boolean))].slice(0, 3);
}

/** Three statements written on the device from whatever was answered. */
export function draftStatements(answers: VisionAnswers, year: number): string[] {
  const tuesday = lower(tidy(answers.tuesday));
  const words = threeWords(answers.words);
  const more = lower(tidy(answers.more).replace(/^more( room)?( for| of)?\s+/i, ""));
  if (!tuesday && !words.length && !more) return [];
  const list = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0];
  const drafts = [
    tuesday ? `My ${year} mornings feel like this: ${tuesday}.` : "",
    list ? `${list.charAt(0).toUpperCase()}${list.slice(1)}. That is how I choose to live in ${year}.` : "",
    more ? `I protect my time for what matters most: ${more}.` : "",
    tuesday && words[0] ? `An ordinary Tuesday can feel ${words[0]}: ${tuesday}.` : "",
    more && words.length ? `When I feel ${words[0]}, there is room for this: ${more}.` : "",
    `In ${year}, I make space for the life I want, one ordinary day at a time.`,
    `I get to choose how ${year} feels, starting this morning.`,
  ];
  return drafts.filter(Boolean).slice(0, 3);
}

/** Keeps only usable lines from the AI. */
export function cleanStatements(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((line): line is string => typeof line === "string").map((line) => line.trim().slice(0, 240)).filter(Boolean).slice(0, 3);
}

/** Pictures that come with the app, for when picture search is not set up. */
export const STARTER_PICTURES = [
  { src: "/vision/vision-home.jpg", label: "A calm home" },
  { src: "/vision/vision-wellness.jpg", label: "Feeling well" },
  { src: "/vision/vision-trip.jpg", label: "A trip away" },
  { src: "/vision/vision-money.jpg", label: "Money at ease" },
];
