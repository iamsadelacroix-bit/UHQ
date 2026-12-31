import { addDays, weekdayIndex } from "./dates";
import type { CaptureItem } from "./capture";
import { mealTypeForClock } from "./meals";
import type { MealType } from "./types";

/** Sorts plain speech into entries on the device, with no AI and nothing sent anywhere. */

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const NUMBER = `\\d+(?:\\.\\d+)?|${Object.keys(NUMBERS).join("|")}`;

const ASK = "(?:please )?(?:can you )?(?:remind me|don['’]?t (?:let me )?forget|remember to|i (?:still )?(?:need|have|want|got) to|i(?:['’]ve)? got to|i gotta|i must|i should|add (?:a )?task|note to self|make a note)";
const DID = "i(?:['’]ve)? (?:just |also |already )?(?:had|ate|eaten|drank|drunk|spent|paid|bought)";
const VERBS = "call|text|email|message|buy|pay|pick up|drop off|return|book|schedule|clean|wash|water|renew|order|send|finish|start|submit|cancel|fix|take|bring|make|check|go to|get|visit|meet|study|work out|walk|feed|print|sign|ask|tell|mail|mow|vacuum|fold|cook|bake|practice|read|write|plan|prepare|prep";
const VISIT = "appointment|appt|dentist|doctor|haircut|hair cut|nails|nail|lashes|brows|facial|massage|check-?up|interview|therapy|orthodontist|optometrist|eye exam|meeting";
const FOOD = "breakfast|lunch|dinner|snack|supper|brunch";
const NOT_FOOD = /\b(idea|meeting|call|thought|fight|nap|dream|day|time|chance|baby|appointment|appt|interview|good|great|bad|headache|feeling|class|shift|panic|to)\b/i;

const has = (text: string, pattern: string) => new RegExp(`\\b(?:${pattern})\\b`, "i").test(text);
const starts = (text: string, pattern: string) => new RegExp(`^(?:${pattern})\\b`, "i").test(text);

function toNumber(word: string): number {
  return NUMBERS[word.toLowerCase()] ?? Number(word);
}

function clauses(text: string): string[] {
  const clean = text
    .replace(/[’]/g, "'")
    .replace(/\b([ap])\.\s?m\.?(?=\W|$)/gi, "$1m")
    .replace(/(\d),(\d{3})\b/g, "$1$2")
    .replace(/\s+/g, " ");
  const newThought = `(?:${ASK}|${DID})`;
  const pieces = clean
    // Speech often arrives with no punctuation, so a new "I spent" or "remind me" starts a new entry.
    .replace(new RegExp(`[,;]?\\s+(?:and |also |then |and then |oh |plus )*(?=${newThought}\\b)`, "gi"), "\n")
    .replace(/[.!?;](?=\s|$)/g, "\n")
    // "call mom, buy milk" is two things; "eggs, milk and bread" is one.
    .replace(new RegExp(`,?\\s+(?:and then|then|and also|also|and)\\s+(?=(?:${VERBS}|spent|paid)\\b)`, "gi"), "\n")
    .replace(new RegExp(`,\\s*(?=(?:${VERBS}|spent|paid|${VISIT})\\b)`, "gi"), "\n")
    .split("\n");
  return pieces.map((piece) => piece.replace(/^[\s,]+|[\s,]+$/g, "").replace(/^(?:(?:and|also|then|oh|so|um+|uh+|okay|ok|plus)[\s,]+)+/i, "").replace(/\s+(?:and|also|then)$/i, "")).filter((piece) => piece.length > 1);
}

interface When { date: string; time: string | null; dated: boolean; rest: string }

function readWhen(source: string, today: string): When {
  let rest = ` ${source} `;
  let date = today;
  let dated = false;
  let part: "morning" | "evening" | null = null;
  const cut = (match: RegExpMatchArray) => { rest = `${rest.slice(0, match.index)} ${rest.slice((match.index ?? 0) + match[0].length)}`; };
  const set = (value: string) => { date = value; dated = true; };

  const day = rest.match(/\s(?:for |on )?(day after tomorrow|tomorrow|today|tonight|yesterday|this (?:morning|afternoon|evening))(?:'s)?(?: (morning|afternoon|evening|night))?(?=\W)/i);
  const weekday = rest.match(new RegExp(`\\s(?:on |for |by )?(next |this |last )?(${DAYS.join("|")})(?: (morning|afternoon|evening|night))?(?=\\W)`, "i"));
  const within = rest.match(new RegExp(`\\sin (${NUMBER}) (day|week)s?(?=\\W)`, "i"));
  const month = rest.match(new RegExp(`\\s(?:on |for |by )?(${MONTHS.join("|")}) (\\d{1,2})(?:st|nd|rd|th)?(?=\\W)`, "i"));
  const nextWeek = rest.match(/\snext week(?=\W)/i);
  if (day) {
    const word = day[1].toLowerCase();
    set(addDays(today, word === "tomorrow" ? 1 : word === "day after tomorrow" ? 2 : word === "yesterday" ? -1 : 0));
    const when = `${word} ${day[2] ?? ""}`;
    part = /tonight|evening|afternoon|night/i.test(when) ? "evening" : /morning/i.test(when) ? "morning" : null;
    cut(day);
  } else if (weekday) {
    const ahead = (DAYS.indexOf(weekday[2].toLowerCase()) - weekdayIndex(today) + 7) % 7;
    set(addDays(today, weekday[1]?.trim().toLowerCase() === "last" ? (ahead || 7) - 7 : ahead || 7));
    part = weekday[3] ? (/morning/i.test(weekday[3]) ? "morning" : "evening") : null;
    cut(weekday);
  } else if (within) {
    set(addDays(today, toNumber(within[1]) * (/week/i.test(within[2]) ? 7 : 1)));
    cut(within);
  } else if (month) {
    const number = Number(month[2]);
    const stamp = `${String(MONTHS.indexOf(month[1].toLowerCase()) + 1).padStart(2, "0")}-${String(number).padStart(2, "0")}`;
    const year = Number(today.slice(0, 4));
    const value = `${year}-${stamp}` < today ? `${year + 1}-${stamp}` : `${year}-${stamp}`;
    if (number >= 1 && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value) { set(value); cut(month); }
  } else if (nextWeek) {
    set(addDays(today, 7));
    cut(nextWeek);
  }

  let time: string | null = null;
  const word = rest.match(/\s(?:at |by |around )?(noon|midnight)(?=\W)/i);
  // A bare number is a time only after "at", "by" or "around"; otherwise it needs a colon or am/pm.
  const clock = rest.match(/\s(?:at |by |around )(\d{1,2})(?::(\d{2}))?(?: ?o'clock)?(?: ?(am|pm))?(?=[^\w$]|$)(?! (?:dollars|bucks|glass|cups))/i)
    ?? rest.match(/\s()?(\d{1,2}):(\d{2})(?: ?(am|pm))?(?=\W)/i)
    ?? rest.match(/\s()?(\d{1,2})() ?(am|pm)(?=\W)/i);
  if (word) {
    time = /noon/i.test(word[1]) ? "12:00" : "00:00";
    cut(word);
  } else if (clock) {
    const [hourText, minuteText, half] = clock.length === 5 ? [clock[2], clock[3], clock[4]] : [clock[1], clock[2], clock[3]];
    let hour = Number(hourText);
    const minute = Number(minuteText || 0);
    if (hour <= 23 && minute <= 59) {
      const suffix = half?.toLowerCase();
      if (suffix) hour = (hour % 12) + (suffix === "pm" ? 12 : 0);
      else if (hour < 12 && part === "evening") hour += 12;
      else if (hour >= 1 && hour <= 6 && part !== "morning") hour += 12; // "at 2" means the afternoon
      time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
      cut(clock);
    }
  }
  return { date, time, dated, rest: rest.replace(/\s+/g, " ").trim() };
}

function title(text: string): string {
  const clean = text.replace(/\s+/g, " ").replace(/^[\s,:-]+|[\s,.:-]+$/g, "").replace(/\s(?:at|on|for|by|in|to|and)$/i, "");
  return clean.charAt(0).toUpperCase() + clean.slice(1, 200);
}

const CATEGORY_WORDS: [string, RegExp][] = [
  ["Groceries", /\b(grocer\w*|trader joe|whole foods|aldi|kroger|safeway|publix|wegmans|supermarket|costco|h-?e-?b)/i],
  ["Dining", /\b(lunch|dinner|breakfast|brunch|coffee|starbucks|restaurant|pizza|takeout|chipotle|mcdonald|chick-fil-a|cafe|dunkin|doordash)/i],
  ["Transport", /\b(gas|uber|lyft|parking|bus|train|subway|taxi|fuel)\b/i],
];

function categoryFor(text: string, categories: string[]): string {
  return CATEGORY_WORDS.find(([name, words]) => words.test(text) && categories.includes(name))?.[0] ?? "Other";
}

export function parseNote(text: string, today: string, clock: string, categories: string[] = []): CaptureItem[] {
  const items: CaptureItem[] = [];
  for (const clause of clauses(text).slice(0, 20)) {
    const asked = starts(clause, ASK);
    const when = readWhen(clause, today);
    const base = { date: when.date, time: when.time, amount: null };
    const body = when.rest;

    const money = body.match(/\$ ?(\d+(?:\.\d{1,2})?)/) ?? body.match(new RegExp(`\\b(${NUMBER})(?:[ -](one|two|three|four|five|six|seven|eight|nine))? (?:dollars|bucks)\\b`, "i"));
    const spent = has(body, "spent|paid|bought|cost") || (money && !starts(body, VERBS));
    if (money && spent && !asked) {
      const amount = toNumber(money[1]) + (money[2] ? toNumber(money[2]) : 0);
      const rest = body.replace(money[0], " ").replace(/\s+/g, " ").trim();
      const place = rest.match(/\b(?:at|from) (.+)$/i)?.[1] ?? rest.replace(/^(?:i(?:'ve)? )?(?:just |also |already )?(?:spent|paid|bought)\s*/i, "").replace(/^(?:on|for|to)\s+/i, "");
      if (amount > 0) {
        items.push({ kind: "expense", ...base, title: title(place) || "Spending", amount, category: categoryFor(clause, categories) });
        continue;
      }
    }

    const water = body.match(new RegExp(`\\b(?:(${NUMBER}) )?(?:more )?(?:glass(?:es)?|cups?|bottles?) of water\\b`, "i"));
    if (!asked && (water || /\b(?:drank|had) (?:some )?water\b/i.test(body))) {
      items.push({ kind: "water", ...base, title: "Water", amount: Math.min(20, Math.max(1, Math.round(toNumber(water?.[1] ?? "one")))) });
      continue;
    }

    const ate = body.match(/^(?:i(?:'ve)? )?(?:just |also |already )?(had|ate|eaten)\s+(.+)$/i);
    const mealFirst = body.match(new RegExp(`^(?:for )?(${FOOD}) (?:was|is|were) (.+)$`, "i"));
    if (!asked && (mealFirst || (ate && (/ate|eaten/i.test(ate[1]) || has(ate[2], FOOD) || !NOT_FOOD.test(ate[2]))))) {
      const said = body.match(new RegExp(`\\b(${FOOD})\\b`, "i"))?.[1].toLowerCase();
      const meal: MealType = said === "supper" ? "dinner" : said === "brunch" ? "lunch" : (said as MealType | undefined) ?? mealTypeForClock(when.time ?? clock);
      const food = title((mealFirst?.[2] ?? ate?.[2] ?? "").replace(new RegExp(`\\s*\\b(?:for|as) (?:a |my )?(?:${FOOD})\\b`, "i"), "").replace(/^(?:a|an|some|my)\s+/i, ""));
      items.push({ kind: "meal", ...base, title: food || title(meal), meal });
      continue;
    }

    if (/^(?:note to self|make a note)\b/i.test(body)) {
      items.push({ kind: "note", ...base, title: title(body.replace(/^(?:note to self|make a note)(?: that| to| of)?[\s,:]*/i, "")) || title(clause) });
      continue;
    }

    const visit = has(body, VISIT) && (when.dated || when.time) && !asked && !starts(body, VERBS);
    if (visit) {
      items.push({ kind: "appointment", ...base, title: title(body.replace(/^(?:i have|i've got|i got|there's|have)\s+(?:a|an|my)?\s*/i, "").replace(/^(?:a|an|my)\s+/i, "")) });
      continue;
    }

    if (asked || starts(body, VERBS) || when.dated || when.time) {
      const name = body.replace(new RegExp(`^${ASK}\\s*`, "i"), "").replace(/^(?:to|about|that|for|i need to|i have to)\s+/i, "");
      items.push({ kind: "task", ...base, title: title(name) || title(clause) });
      continue;
    }
    items.push({ kind: "note", ...base, title: title(clause) });
  }
  return items.filter((item) => item.title);
}
