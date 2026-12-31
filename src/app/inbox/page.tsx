import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { InboxScreen } from "@/components/screens/inbox";

export default function Page() {
  return <AppFrame><PageChrome pageId="inbox" title="Inbox"><InboxScreen /></PageChrome></AppFrame>;
}
