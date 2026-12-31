import { AppFrame } from "@/components/app-frame";
import { EmailScreen } from "@/components/screens/inbox";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppFrame><EmailScreen id={id} /></AppFrame>;
}
