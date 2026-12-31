import { Suspense } from "react";
import { AppFrame } from "@/components/app-frame";
import { VisionScreen } from "@/components/screens/life";

export default function Page() {
  return <AppFrame><Suspense fallback={null}><VisionScreen /></Suspense></AppFrame>;
}
