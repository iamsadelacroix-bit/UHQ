import { Suspense } from "react";
import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { BriefingsScreen } from "@/components/screens/briefings";

export default function Page() {
  return <AppFrame><PageChrome pageId="briefings" title="Briefings"><Suspense fallback={null}><BriefingsScreen /></Suspense></PageChrome></AppFrame>;
}
