// The latest release note, shown in the "What's new" box until a person closes it.
// Keep this text the same as the newest entry in RELEASE-NOTES.md. A test checks this.
// title and button are optional. Without them the box says "What's new" and "Got it".
export const whatsNew = {
  date: "2026-12-22",
  title: "Cheer a friend",
  paragraphs: [
    "Two small things on the board.",
  ],
  items: [
    "Tap Cheer next to a friend's name on the board. You can cheer each friend once a day. Tap again to take it back.",
    "Your card shows who cheered you this week.",
    "Beat your last max-reps test? The board shows your new best for the rest of that week.",
    "Week 4, Jan 4 to 10, is retest week. That's your next chance at a new best.",
  ],
};

// The date of the newest release, silent or not. Each page file address ends with ?v= and this date.
// A silent release changes only this date, so the "What's new" box stays closed.
export const release = "2026-12-22";
