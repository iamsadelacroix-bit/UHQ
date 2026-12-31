import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { CareerScreen } from "@/components/screens/career";

export default function Page() {
  return <AppFrame><PageChrome pageId="career" title="Career"><CareerScreen /></PageChrome></AppFrame>;
}
