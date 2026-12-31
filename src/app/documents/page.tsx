import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { DocumentsScreen } from "@/components/screens/documents";

export default function Page() {
  return <AppFrame><PageChrome pageId="documents" title="Documents"><DocumentsScreen /></PageChrome></AppFrame>;
}
