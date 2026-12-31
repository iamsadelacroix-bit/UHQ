import "server-only";
import { NextResponse } from "next/server";
import { aiReady, openAi } from "@/lib/ai-server";
import { cleanCaptureItems, CAPTURE_KINDS } from "@/lib/capture";
import { coachSafetyReply } from "@/lib/coach-safety";
import { formatWeekday } from "@/lib/dates";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Says whether AI sorting is set up. Without it, notes are sorted on the phone. */
export async function GET() {
  const state = await aiReady();
  return state.ok ? NextResponse.json({ ai: state.ai }) : fail(state.error, state.status);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 1000) : "";
  const session = await openAi((life) => life.settings.prefs.coach.captureConsent);
  if (!session.ok) return fail(session.error, session.status);
  if (!text) return fail("Say or type something first.", 400);
  const safety = coachSafetyReply(text);
  if (safety) return fail(safety, 422);

  const { life, today } = session;
  const found = await session.ask({
    maxTokens: 1500,
    system: `Turn the person's note into separate entries for their planner. Today is ${formatWeekday(today)}, ${today}. Resolve words like "tomorrow" or "Friday" to YYYY-MM-DD. Times are 24-hour HH:MM, or null if none was said. Use "expense" only for money already spent, with its amount. A bill or payment still to be made is a "task". Use "water" with amount as the number of glasses. Use "note" for thoughts that fit nothing else. Do not invent anything that was not said.`,
    content: text,
    tool: {
      name: "save_entries",
      description: "Record the entries found in the note.",
      input_schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                kind: { type: "string", enum: CAPTURE_KINDS },
                title: { type: "string" },
                date: { type: "string" },
                time: { type: ["string", "null"] },
                amount: { type: ["number", "null"] },
                category: { type: "string", enum: [...new Set([...life.categories, "Other"])], description: "For an expense." },
                meal: { type: "string", enum: ["breakfast", "lunch", "dinner", "snack"], description: "For a meal." },
              },
              required: ["kind", "title", "date"],
            },
          },
        },
        required: ["items"],
      },
    },
  });
  if (!found) return fail("Smart add could not read that just now.", 502);
  return NextResponse.json({ items: cleanCaptureItems(found.items, today, life.categories) });
}
