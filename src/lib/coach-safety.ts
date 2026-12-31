export const CRISIS_REPLY =
  "If you are in danger or thinking about suicide, call or text 988 in the US, or contact local emergency services. Life HQ cannot provide crisis care.";

const CRISIS = /\b(suicide|kill myself|end my life|self[- ]harm|want to die)\b/i;
const BLOCKED = /\b(child porn|csam|make a bomb|build a bomb)\b/i;

export function coachSafetyReply(message: string): string | null {
  if (CRISIS.test(message)) return CRISIS_REPLY;
  if (BLOCKED.test(message)) return "I can’t help with that. Ask me about planning, habits, or the day in front of you.";
  return null;
}

export function filterCoachReply(reply: string): string {
  if (CRISIS.test(reply) && !reply.includes("988")) return `${reply}\n\n${CRISIS_REPLY}`;
  if (BLOCKED.test(reply)) return "I can’t share that. Ask me about planning, habits, or the day in front of you.";
  return reply;
}

export const COACH_DISCLAIMER =
  "Life Coach is AI. Answers are not medical, financial, or legal advice. Nothing changes unless you confirm it.";
