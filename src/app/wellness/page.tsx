import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { CheckinScreen } from "@/components/screens/wellness";

export default function Page() {
  return <AppFrame><PageChrome pageId="wellness" title="Wellness"><CheckinScreen /></PageChrome></AppFrame>;
}
