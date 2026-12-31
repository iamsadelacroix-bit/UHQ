import { Suspense } from "react";
import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { PlannerMonthScreen } from "@/components/screens/planner";

export default function Page() {
  return <AppFrame><PageChrome pageId="planner-month" title="Month"><Suspense fallback={null}><PlannerMonthScreen /></Suspense></PageChrome></AppFrame>;
}
