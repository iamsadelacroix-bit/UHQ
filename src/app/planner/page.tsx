import { Suspense } from "react";
import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { PlannerTodayScreen } from "@/components/screens/planner";

export default function Page() {
  return <AppFrame><PageChrome pageId="planner" title="Planner"><Suspense fallback={null}><PlannerTodayScreen /></Suspense></PageChrome></AppFrame>;
}
