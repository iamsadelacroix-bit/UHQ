import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { SavingsScreen } from "@/components/screens/money";

export default function Page() {
  return <AppFrame><PageChrome pageId="money-savings" title="Savings"><SavingsScreen /></PageChrome></AppFrame>;
}
