import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { HistoryScreen } from "@/components/screens/wellness";

export default function Page() {
  return <AppFrame><PageChrome pageId="wellness-history" title="History"><HistoryScreen /></PageChrome></AppFrame>;
}
