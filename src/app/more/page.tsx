import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { MoreScreen } from "@/components/shell";

export default function Page() {
  return <AppFrame><PageChrome pageId="more" title="More"><MoreScreen /></PageChrome></AppFrame>;
}
