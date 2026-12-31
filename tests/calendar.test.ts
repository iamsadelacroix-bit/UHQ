import { expect, test } from "vitest";
import { calendarLinks, cleanLink, feedRange, mergeFeed, saveCalendarLinks } from "../src/lib/calendar-feed";
import { emptyData } from "../src/lib/empty";
import { readCalendar } from "../src/lib/ics";
import { keepBack, nextPayday, safeToSpend } from "../src/lib/money";

const NY = `BEGIN:VTIMEZONE
TZID:America/New_York
BEGIN:DAYLIGHT
DTSTART:20070311T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
TZOFFSETFROM:-0500
TZOFFSETTO:-0400
TZNAME:EDT
END:DAYLIGHT
BEGIN:STANDARD
DTSTART:20071104T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
TZOFFSETFROM:-0400
TZOFFSETTO:-0500
TZNAME:EST
END:STANDARD
END:VTIMEZONE
`;
const calendar = (body: string) => `BEGIN:VCALENDAR\nVERSION:2.0\nX-WR-CALNAME:Home\n${NY}${body}\nEND:VCALENDAR\n`;
const event = (lines: string) => `BEGIN:VEVENT\n${lines}\nEND:VEVENT`;
const range = { zone: "America/New_York", from: "2027-01-01", to: "2027-04-30" };

test("a weekly class repeats, keeps its hour through the clock change, and skips a cancelled week", () => {
  const { name, events } = readCalendar(calendar([
    event("UID:c\nSUMMARY:Class\\, spin\nDTSTART;TZID=America/New_York:20250107T180000\nDTEND;TZID=America/New_York:20250107T190000\nRRULE:FREQ=WEEKLY;BYDAY=TU\nEXDATE;TZID=America/New_York:20270112T180000"),
    event("UID:c\nRECURRENCE-ID;TZID=America/New_York:20270119T180000\nSUMMARY:Class moved\nDTSTART;TZID=America/New_York:20270120T200000\nDTEND;TZID=America/New_York:20270120T210000"),
  ].join("\n")), range);
  expect(name).toBe("Home");
  const dates = events.map((item) => item.date);
  expect(dates[0]).toBe("2027-01-05");
  expect(dates).not.toContain("2027-01-12");
  expect(dates).not.toContain("2027-01-19");
  expect(events.find((item) => item.date === "2027-01-20")).toMatchObject({ title: "Class moved", start: "20:00" });
  expect(events.find((item) => item.date === "2027-03-23")).toMatchObject({ title: "Class, spin", start: "18:00", end: "19:00" });
  expect(new Set(events.map((item) => item.uid)).size).toBe(events.length);
});

test("times show where the person is, and trips cover each day", () => {
  const text = calendar([
    event("UID:z\nSUMMARY:Call\nDTSTART:20270201T020000Z\nDTEND:20270201T030000Z"),
    event("UID:t\nSUMMARY:Trip\nDTSTART;VALUE=DATE:20270210\nDTEND;VALUE=DATE:20270213"),
    event("UID:x\nSUMMARY:Off\nSTATUS:CANCELLED\nDTSTART:20270201T020000Z"),
    event("UID:o\nSUMMARY:Old\nDTSTART:20200201T020000Z"),
  ].join("\n"));
  const { events } = readCalendar(text, range);
  expect(events[0]).toMatchObject({ title: "Call", date: "2027-01-31", start: "21:00", end: "22:00" });
  expect(events.slice(1).map((item) => [item.title, item.date])).toEqual([["Trip", "2027-02-10"], ["Trip", "2027-02-11"], ["Trip", "2027-02-12"]]);
  expect(readCalendar(text, { ...range, zone: "America/Los_Angeles" }).events[0].start).toBe("18:00");
});

test("a web page is not a calendar", () => {
  expect(() => readCalendar("<!doctype html><p>Sign in</p>", range)).toThrow("does not look like");
});

test("iPhone links are accepted and other addresses are not", () => {
  expect(cleanLink(" webcal://p1-caldav.icloud.com/published/2/abc ")).toBe("https://p1-caldav.icloud.com/published/2/abc");
  expect(cleanLink("http://x.example/a.ics")).toBe("");
  expect(cleanLink("my calendar")).toBe("");
});

test("updating follows the calendar and leaves everything else alone", () => {
  const data = emptyData();
  const row = (uid: string, date: string, title = uid) => ({ uid, title, date, start: null, end: null, location: "" });
  data.calendar_events.push({ id: "mine", title: "Mine", date: "2027-01-02", start: null, end: null, source: "manual", external_id: null, location: "", updated_at: "" });
  mergeFeed(data, [row("a", "2027-01-03"), row("b", "2027-01-04"), row("b", "2027-01-04")], "2027-01-01");
  const kept = data.calendar_events.find((item) => item.external_id === "a")!.id;
  mergeFeed(data, [row("a", "2027-01-09", "Moved")], "2027-01-01");
  expect(data.calendar_events.map((item) => item.title)).toEqual(["Mine", "Moved"]);
  expect(data.calendar_events[1].id).toBe(kept);
  mergeFeed(data, [], "2027-02-01");
  expect(data.calendar_events).toHaveLength(2);
  saveCalendarLinks(data, [{ url: "https://x.example/a.ics", name: "Home" }]);
  expect(calendarLinks(data)).toHaveLength(1);
  saveCalendarLinks(data, []);
  expect(calendarLinks(data)).toHaveLength(0);
});

test("nobody has money held back unless they chose it", () => {
  const data = emptyData();
  expect(keepBack(data.settings)).toBe(0);
  data.settings.buffer = 50;
  expect(safeToSpend(data, "2027-01-02").buffer).toBe(0);
  data.settings.prefs.keepBackSet = true;
  expect(keepBack(data.settings)).toBe(50);
  data.settings.prefs.keepBackSet = undefined;
  data.settings.buffer = 75;
  expect(keepBack(data.settings)).toBe(75);
});

test("twice a month can be any two days, and month-end paydays stay at the end", () => {
  const { settings } = emptyData();
  settings.payday_cadence = "semimonthly";
  expect([nextPayday(settings, "2027-02-03"), nextPayday(settings, "2027-02-15"), nextPayday(settings, "2027-02-28")]).toEqual(["2027-02-15", "2027-02-28", "2027-03-15"]);
  settings.prefs.paydayDays = [5, 20];
  expect([nextPayday(settings, "2027-02-03"), nextPayday(settings, "2027-02-05"), nextPayday(settings, "2027-12-25")]).toEqual(["2027-02-05", "2027-02-20", "2028-01-05"]);
  settings.payday_cadence = "monthly";
  settings.payday_anchor = "2027-01-31";
  expect([nextPayday(settings, "2027-02-03"), nextPayday(settings, "2027-03-03")]).toEqual(["2027-02-28", "2027-03-31"]);
});

test("plans years away come through, and only yearly repeats run the whole way", () => {
  const { from, to, repeatTo } = feedRange("2026-12-31");
  const { events } = readCalendar(calendar([
    event("UID:w\nSUMMARY:Shift\nDTSTART;TZID=America/New_York:20270101T140000\nDTEND;TZID=America/New_York:20270101T220000"),
    event("UID:f\nSUMMARY:Reunion\nDTSTART;VALUE=DATE:20350610"),
    event("UID:b\nSUMMARY:Birthday\nDTSTART;VALUE=DATE:20000214\nRRULE:FREQ=YEARLY"),
    event("UID:d\nSUMMARY:Vitamins\nDTSTART;TZID=America/New_York:20260101T080000\nRRULE:FREQ=WEEKLY"),
  ].join("\n")), { zone: "America/New_York", from, to, repeatTo });
  expect(events.find((item) => item.title === "Shift")).toMatchObject({ date: "2027-01-01", start: "14:00", end: "22:00" });
  expect(events.some((item) => item.date === "2035-06-10")).toBe(true);
  expect(events.filter((item) => item.title === "Birthday").at(-1)?.date).toBe("2036-02-14");
  const vitamins = events.filter((item) => item.title === "Vitamins");
  expect(vitamins.at(-1)!.date <= repeatTo).toBe(true);
  expect(vitamins.length).toBeGreaterThan(100);
});

test("a calendar that could not be read keeps its plans", () => {
  const data = emptyData();
  const row = (uid: string) => ({ uid, title: uid, date: "2027-01-03", start: null, end: null, location: "" });
  mergeFeed(data, [row("home"), row("work")], "2027-01-01");
  mergeFeed(data, [row("home"), row("new")], "2027-01-01", false);
  expect(data.calendar_events.map((item) => item.title).sort()).toEqual(["home", "new", "work"]);
});
