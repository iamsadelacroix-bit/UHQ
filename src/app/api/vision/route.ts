import "server-only";
import { NextResponse } from "next/server";
import { aiReady, openAi } from "@/lib/ai-server";
import { coachSafetyReply } from "@/lib/coach-safety";
import { cleanStatements, VISION_QUESTIONS } from "@/lib/vision";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Says whether AI drafting is set up. Without it, statements are drafted on the phone. */
export async function GET() {
  const state = await aiReady();
  return state.ok ? NextResponse.json({ ai: state.ai }) : fail(state.error, state.status);
}

export async function POST(request: Request) {
  const session = await openAi((life) => life.settings.prefs.coach.visionConsent === true);
  if (!session.ok) return fail(session.error, session.status);
  const body = await request.json().catch(() => null);
  const year = Number.isInteger(body?.year) && body.year > 2000 && body.year < 2200 ? body.year as number : Number(session.today.slice(0, 4)) + 1;
  const answers = VISION_QUESTIONS.map(({ key, ask }) => {
    const text = typeof body?.answers?.[key] === "string" ? body.answers[key].trim().slice(0, 300) : "";
    return text ? `${ask(year)}\n${text}` : "";
  }).filter(Boolean).join("\n\n");
  if (!answers) return fail("Answer at least one question first.", 400);
  const safety = coachSafetyReply(answers);
  if (safety) return fail(safety, 422);

  const found = await session.ask({
    maxTokens: 500,
    system: `Write three vision board statements for ${year} from the person's answers. First person, present tense, one sentence each, under 25 words, warm and plain. Use their own details and words. Each should feel different from the others: one about their mornings, one about how the year feels, one about what they make room for. No clichés, no hashtags, no promises about money or health results.`,
    content: answers,
    tool: {
      name: "save_statements",
      description: "Record the three statements.",
      input_schema: { type: "object", properties: { statements: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 } }, required: ["statements"] },
    },
  });
  const statements = cleanStatements(found?.statements);
  return statements.length ? NextResponse.json({ statements }) : fail("Could not draft just now.", 502);
}
