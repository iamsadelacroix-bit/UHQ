import { Suspense } from "react";
import { AppFrame } from "@/components/app-frame";
import { BeautyScreen } from "@/components/screens/life";

export default function Page() {
  return <AppFrame><Suspense fallback={null}><BeautyScreen /></Suspense></AppFrame>;
}
