import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { TransactionsScreen } from "@/components/screens/money";

export default function Page() {
  return <AppFrame><PageChrome pageId="money-transactions" title="Transactions"><TransactionsScreen /></PageChrome></AppFrame>;
}
