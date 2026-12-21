// The latest release note, shown in the "What's new" box until a person closes it.
// Keep this text the same as the newest entry in RELEASE-NOTES.md. A test checks this.
// title and button are optional. Without them the box says "What's new" and "Got it".
export const whatsNew = {
  date: "2026-12-22",
  title: "Max reps for everyone",
  paragraphs: [],
  items: [
    "The Max-reps test page now lists everyone's latest test this season, highest first, and how much each person went up.",
    "Beat your last test? The page tells you when you save it.",
    "Week 4, Jan 4 to 10, is retest week. That's your next chance to move up the list.",
  ],
};

// The date of the newest release, silent or not. Each page file address ends with ?v= and this date.
// A silent release changes only this date, so the "What's new" box stays closed.
export const release = "2026-12-22";
