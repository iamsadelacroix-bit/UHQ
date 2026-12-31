import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { MoneyOverviewScreen } from "@/components/screens/money";

export default function Page() {
  return <AppFrame><PageChrome pageId="money" title="Money"><MoneyOverviewScreen /></PageChrome></AppFrame>;
}
