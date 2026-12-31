"use client";

import { HabitTiles } from "../habits";
import { HubPage } from "../hub-page";
import { Empty } from "../ui";
import { hubName } from "@/lib/prefs";
import { useLife } from "@/lib/store";

export function CustomHubScreen({ id }: { id: string }) {
  const { data } = useLife();
  const hub = data.settings.prefs.customHubs.find((item) => item.id === id);
  if (!hub) {
    return <Empty title="This hub is not on your account. You can make a new one in Hubs." />;
  }
  return (
    <HubPage
      pageId={id}
      heading={hubName(data, id)}
      title={hubName(data, id)}
      subtitle="A page of your own. Tap a habit, or edit the page to add more."
      hub="misc"
      sections={[
        { id: "habits", title: "Habits", span: "full", node: <HabitTiles /> },
      ]}
    />
  );
}
