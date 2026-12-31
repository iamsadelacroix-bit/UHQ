import { AppFrame } from "@/components/app-frame";
import { ReplyScreen } from "@/components/screens/inbox";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppFrame><ReplyScreen id={id} /></AppFrame>;
}
