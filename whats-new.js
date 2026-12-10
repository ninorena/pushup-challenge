// The latest release note, shown in the "What's new" box until a person closes it.
// Keep this text the same as the newest entry in RELEASE-NOTES.md. A test checks this.
// title and button are optional. Without them the box says "What's new" and "Got it".
export const whatsNew = {
  date: "2026-11-30",
  paragraphs: [
    "Your pushups now move the group up a mountain on the page.",
  ],
  items: [
    "Each set you log is one step up the mountain. Your weekly target is 15 sets (3 a day, 5 days), so that is 15 steps.",
    "The group reaches the top when its steps add up to everyone's targets. Extra sets help a friend get the group there.",
    "One rep is one foot of height. The group card shows how many feet you climbed this week. Each Monday, it compares last week's height to a real landmark.",
    "New here? Do any pushups on 5 days first. The max-reps test comes after that.",
    "The board shows the steps each person added to the climb. Your own reps are on your card.",
    "Logged the wrong number? Tap Undo right after you log.",
    "Week 4 of season 1 is Dec 7 to 13. It is a normal week, and your target stays the same. Do a new max-reps test that week.",
  ],
};

// The date of the newest release, silent or not. Each page file address ends with ?v= and this date.
// A silent release changes only this date, so the "What's new" box stays closed.
export const release = "2026-12-10";
