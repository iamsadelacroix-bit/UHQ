import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { BillsScreen } from "@/components/screens/money";

export default function Page() {
  return <AppFrame><PageChrome pageId="money-bills" title="Bills"><BillsScreen /></PageChrome></AppFrame>;
}
