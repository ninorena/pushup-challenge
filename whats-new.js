// The latest release note, shown in the "What's new" box until a person closes it.
// Keep this text the same as the newest entry in RELEASE-NOTES.md. A test checks this.
// title and button are optional. Without them the box says "What's new" and "Got it".
export const whatsNew = {
  date: "2026-12-14",
  title: "Your first set is your test",
  paragraphs: [
    "New to the challenge, or never did a max-reps test? Your first set is now your test.",
  ],
  items: [
    "Do one set of as many good pushups as you can, and log it on the main page. It sets your weekly target, starting that day.",
    "Use the kind of pushup you will train in: wall, box, knee or full.",
    "After your test, log each set as usual.",
    "Already did a test? Nothing changes for you.",
  ],
};

// The date of the newest release, silent or not. Each page file address ends with ?v= and this date.
// A silent release changes only this date, so the "What's new" box stays closed.
export const release = "2026-12-14";
