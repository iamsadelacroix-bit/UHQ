import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { PlannerYearScreen } from "@/components/screens/planner";

export default function Page() {
  return <AppFrame><PageChrome pageId="planner-year" title="Year"><PlannerYearScreen /></PageChrome></AppFrame>;
}
