import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { DebtScreen } from "@/components/screens/money";

export default function Page() {
  return <AppFrame><PageChrome pageId="money-debt" title="Debt"><DebtScreen /></PageChrome></AppFrame>;
}
