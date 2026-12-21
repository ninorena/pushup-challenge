// The latest release note, shown in the "What's new" box until a person closes it.
// Keep this text the same as the newest entry in RELEASE-NOTES.md. A test checks this.
// title and button are optional. Without them the box says "What's new" and "Got it".
export const whatsNew = {
  date: "2026-12-21",
  // Counts every entry in RELEASE-NOTES.md, this one included. A test checks it.
  number: 7,
  title: "Sunday is max-reps day, and you can cheer each other",
  paragraphs: [],
  items: [],
  sections: [
    {
      heading: "Sunday max-reps test (optional)",
      items: [
        "Every Sunday, do one set of as many good pushups as you can, and save it on the Max-reps test page.",
        "Your test goes on the leaderboard on that page.",
        "After you save it, you choose once: keep your sets as they are, or set new ones from your new max. You can't change it later.",
        "Leave without choosing, and your sets stay as they are. Want to choose again? Do another max-reps test.",
        "Week 4 is still retest week. That test sets your target for the next season.",
      ],
    },
    {
      heading: "Cheers",
      items: [
        "When someone does something hard, the page shows it with a Cheer button.",
        "You can cheer: 3 days in a row, 5 days in a row, and a new best on a max-reps test.",
        "When everyone on the board logs on the same day, the page celebrates it. It hasn't happened yet.",
        "You see who cheered you, and what for.",
      ],
    },
  ],
};

// The date of the newest release, silent or not. Each page file address ends with ?v= and this date.
// A silent release changes only this date, so the "What's new" box stays closed.
export const release = "2026-12-21";
