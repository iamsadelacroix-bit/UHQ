import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { BudgetScreen } from "@/components/screens/money";

export default function Page() {
  return <AppFrame><PageChrome pageId="money-budget" title="Budget"><BudgetScreen /></PageChrome></AppFrame>;
}
