import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { PlannerWeekScreen } from "@/components/screens/planner";

export default function Page() {
  return <AppFrame><PageChrome pageId="planner-week" title="Planner"><PlannerWeekScreen /></PageChrome></AppFrame>;
}
