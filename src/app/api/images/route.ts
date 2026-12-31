import "server-only";
import { NextResponse } from "next/server";
import { requireMember } from "@/lib/owner";
import { rateLimit } from "@/lib/rate-limit";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const HOST = "https://images.pexels.com/";
const MAX_BYTES = 4_000_000;

interface PexelsPhoto { id: number; alt?: string; photographer?: string; url?: string; src?: { medium?: string; large?: string } }

/**
 * Picture search through Pexels. The server asks on the person's behalf, so Pexels sees the words searched but not who searched.
 * No query says whether search is set up, `q` searches, and `src` passes one Pexels picture through.
 */
export async function GET(request: Request) {
  const member = await requireMember();
  if (!member.ok) return fail(member.error, member.status);
  const key = process.env.PEXELS_API_KEY?.trim();
  const params = new URL(request.url).searchParams;
  const src = params.get("src");
  const query = params.get("q")?.trim().slice(0, 80);
  if (!src && !query) return NextResponse.json({ ready: Boolean(key) });
  if (!key) return fail("Picture search is not set up yet.", 409);

  if (src) {
    if (!src.startsWith(HOST)) return fail("That picture cannot be opened.", 400);
    const picture = await fetch(src, { redirect: "error", signal: AbortSignal.timeout(10_000) }).catch(() => null);
    const type = picture?.headers.get("content-type") ?? "";
    if (!picture?.ok || !/^image\/(jpeg|png|webp)/.test(type)) return fail("That picture could not be opened.", 502);
    const bytes = await picture.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return fail("That picture is too large.", 502);
    return new NextResponse(bytes, { headers: { "Content-Type": type } });
  }

  if (!rateLimit(`images:${member.user.id}`, 40, 10 * 60 * 1000)) return fail("That is a lot of searches. Try again in a few minutes.", 429);
  const response = await fetch(`https://api.pexels.com/v1/search?${new URLSearchParams({ query: query!, per_page: "12" })}`, { headers: { Authorization: key }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!response?.ok) return fail("Picture search is not answering just now.", 502);
  const payload = await response.json() as { photos?: PexelsPhoto[] };
  const photos = (payload.photos ?? [])
    .filter((photo) => photo.src?.medium?.startsWith(HOST) && photo.src.large?.startsWith(HOST))
    .map((photo) => ({ id: photo.id, label: photo.alt || query, by: photo.photographer ?? "", page: photo.url?.startsWith("https://www.pexels.com/") ? photo.url : "https://www.pexels.com", small: photo.src!.medium!, large: photo.src!.large! }));
  return NextResponse.json({ photos });
}
