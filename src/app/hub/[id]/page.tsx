import { AppFrame } from "@/components/app-frame";
import { CustomHubScreen } from "@/components/screens/custom-hub";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppFrame><CustomHubScreen id={id} /></AppFrame>;
}
