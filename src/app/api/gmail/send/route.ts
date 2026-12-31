import "server-only";
import { NextResponse } from "next/server";
import { googleAccessToken } from "@/lib/google";
import { googleConnectAllowed } from "@/lib/config";
import { requireMember } from "@/lib/owner";

function cleanHeader(value: string): string | null {
  if (/[\r\n]/.test(value)) return null;
  return value.trim();
}

export async function POST(request: Request) {
  const owner = await requireMember();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  if (!owner.admin || !googleConnectAllowed(owner.user.email)) {
    return NextResponse.json({ error: "Gmail sending is available only to the admin account." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!body || body.confirmed !== true) return NextResponse.json({ error: "Confirm the recipient and full message first." }, { status: 400 });
  const to = cleanHeader(String(body.to ?? ""));
  const subject = cleanHeader(String(body.subject ?? ""));
  const message = String(body.body ?? "");
  if (!to || !to.includes("@") || !subject || !message.trim()) {
    return NextResponse.json({ error: "Recipient and full message are required." }, { status: 400 });
  }
  const sendId = typeof body.send_id === "string" ? body.send_id.trim() : "";
  if (!sendId) return NextResponse.json({ error: "This draft is missing a send id." }, { status: 400 });
  const prior = await owner.supabase.from("reply_drafts").select("status").eq("send_id", sendId).eq("user_id", owner.user.id).maybeSingle();
  if (prior.data?.status === "sent" || prior.data?.status === "sending") return NextResponse.json({ ok: true, duplicate: true });
  await owner.supabase.from("reply_drafts").update({ status: "sending" }).eq("send_id", sendId).eq("user_id", owner.user.id);
  const token = await googleAccessToken(owner.user.id);
  if (!token) {
    await owner.supabase.from("reply_drafts").update({ status: "draft" }).eq("send_id", sendId).eq("user_id", owner.user.id);
    return NextResponse.json({ error: "Gmail is not connected." }, { status: 409 });
  }

  const raw = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    message,
  ].join("\r\n");
  const encoded = Buffer.from(raw).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const sent = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: encoded }),
  });
  if (!sent.ok) {
    await owner.supabase.from("reply_drafts").update({ status: "draft" }).eq("send_id", sendId).eq("user_id", owner.user.id);
    return NextResponse.json({ error: "Not sent. Try again." }, { status: 502 });
  }
  await owner.supabase.from("reply_drafts").update({ status: "sent", sent_at: new Date().toISOString() }).eq("send_id", sendId).eq("user_id", owner.user.id);
  return NextResponse.json({ ok: true });
}
