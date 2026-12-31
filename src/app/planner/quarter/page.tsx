import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { PlannerQuarterScreen } from "@/components/screens/planner";

export default function Page() {
  return <AppFrame><PageChrome pageId="planner-quarter" title="Quarter"><PlannerQuarterScreen /></PageChrome></AppFrame>;
}
