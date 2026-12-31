import "server-only";
import { runBriefingCron } from "@/lib/cron";

export async function GET(request: Request) {
  return runBriefingCron("afternoon", request);
}
