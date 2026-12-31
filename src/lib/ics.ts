export interface ParsedEvent {
  uid: string;
  title: string;
  date: string;
  start: string | null;
  end: string | null;
  location: string;
}

function unfold(ics: string): string[] {
  return ics.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function parseStamp(value: string): { date: string; time: string | null } | null {
  const raw = value.trim();
  const dateOnly = raw.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) return { date: `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`, time: null };
  const stamp = raw.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!stamp) return null;
  return {
    date: `${stamp[1]}-${stamp[2]}-${stamp[3]}`,
    time: `${stamp[4]}:${stamp[5]}`,
  };
}

export function parseIcs(ics: string): ParsedEvent[] {
  const lines = unfold(ics);
  const events: ParsedEvent[] = [];
  let current: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      current = {};
      continue;
    }
    if (line === "END:VEVENT" && current) {
      const start = parseStamp(current.DTSTART ?? "");
      const end = parseStamp(current.DTEND ?? "");
      if (start) {
        events.push({
          uid: current.UID || `${start.date}-${current.SUMMARY || "event"}`,
          title: current.SUMMARY || "Untitled event",
          date: start.date,
          start: start.time,
          end: end?.time ?? null,
          location: current.LOCATION || "",
        });
      }
      current = null;
      continue;
    }
    if (!current) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).split(";")[0];
    current[key] = line.slice(idx + 1).replace(/\\,/g, ",").replace(/\\n/g, " ");
  }
  return events;
}

export function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host === "0.0.0.0") return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  return false;
}
