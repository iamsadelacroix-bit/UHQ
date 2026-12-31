import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { TasksScreen } from "@/components/screens/tasks";

export default function Page() {
  return <AppFrame><PageChrome pageId="tasks" title="Tasks"><TasksScreen /></PageChrome></AppFrame>;
}
