// The latest release note, shown in the "What's new" box until a person closes it.
// Keep this text the same as the newest entry in RELEASE-NOTES.md. A test checks this.
// title and button are optional. Without them the box says "What's new" and "Got it".
export const whatsNew = {
  date: "2026-12-14",
  title: "Season 2 starts with a max-reps test",
  paragraphs: [
    "From now on, every season starts with a max-reps test. You log sets after your test.",
  ],
  items: [
    "Did a test last week (Dec 7 to 13)? You're set. Log your sets as usual.",
    "No test since then? Your first set this season is your test. Do one set of as many good pushups as you can, and log it on the main page. It sets your weekly target, starting that day.",
    "New here? Your first set is your test too.",
    "Use the kind of pushup you will train in: wall, box, knee or full.",
    "In week 4 of each season, do a new test. It counts for the next season.",
  ],
};

// The date of the newest release, silent or not. Each page file address ends with ?v= and this date.
// A silent release changes only this date, so the "What's new" box stays closed.
export const release = "2026-12-14";
