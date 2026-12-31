import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { SettingsScreen } from "@/components/screens/settings";

export default function Page() {
  return <AppFrame><PageChrome pageId="settings" title="Settings"><SettingsScreen /></PageChrome></AppFrame>;
}
