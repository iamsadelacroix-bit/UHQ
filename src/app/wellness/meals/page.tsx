import { AppFrame } from "@/components/app-frame";
import { PageChrome } from "@/components/hub-page";
import { MealsScreen } from "@/components/screens/wellness";

export default function Page() {
  return <AppFrame><PageChrome pageId="wellness-meals" title="Meals"><MealsScreen /></PageChrome></AppFrame>;
}
