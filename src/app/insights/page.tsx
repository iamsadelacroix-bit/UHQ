import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { InsightsScreen } from "@/components/screens/insights";

export default function Page() {
  return <AppFrame><PageChrome pageId="insights" title="Insights"><InsightsScreen /></PageChrome></AppFrame>;
}
