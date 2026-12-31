import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { AlertsScreen } from "@/components/screens/money";

export default function Page() {
  return <AppFrame><PageChrome pageId="money-alerts" title="Alerts"><AlertsScreen /></PageChrome></AppFrame>;
}
