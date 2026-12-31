import { Suspense } from "react";
import { AppFrame } from "@/components/app-frame";
import { AppointmentsScreen } from "@/components/screens/life";

export default function Page() {
  return <AppFrame><Suspense fallback={null}><AppointmentsScreen /></Suspense></AppFrame>;
}
