// The latest release note, shown in the "What's new" box until a person closes it.
// Keep this text the same as the newest entry in RELEASE-NOTES.md. A test checks this.
// title and button are optional. Without them the box says "What's new" and "Got it".
// Draft by Claude, 2026-12-22. Nick has not approved this text.
export const whatsNew = {
  date: "2026-12-28",
  // Counts every entry in RELEASE-NOTES.md, this one included. A test checks it.
  number: 8,
  title: "Version 1.0, a small Christmas present",
  paragraphs: ["Thank you for sticking with the challenge through the first versions. This one is for you."],
  items: [],
  sections: [
    {
      heading: "Do this one time",
      items: [
        "Keep the personal link that Nick texted you. It brings you back with all your history, on any phone or computer.",
        "Keep that link private. Anyone who has it can log sets as you.",
        "If you have the icon on your home screen, delete it. Then open your link and add the icon again from that page.",
      ],
    },
    {
      heading: "What is new",
      items: [
        "Our circle plays disc golf at Aquatic Park now. Each set is one throw.",
        "Medals start Monday, Dec 28: 5 sets in a week is bronze, 10 is silver, and 15 is gold. Sets count from your reps, so log them the way you always have.",
        "The board no longer shows a weekly target for each person. It shows your sets and your medal, and your card shows the sets to your next medal.",
        "Pushups not feeling good? Tap the link under the button that logs your set, and log a set of squats, lunges, pull-ups, sit-ups or another exercise. It counts as one set.",
        "The glute bridges page is gone. To log glute bridges, tap that link, pick \"Another exercise\" and type it.",
        "To invite someone, tap the circle name at the top, then \"Invite people to this circle\". Don't share the address of your own page, because it is your private link.",
      ],
    },
  ],
};

// The date of the newest release, silent or not. Each page file address ends with ?v= and this date.
// A silent release changes only this date, so the "What's new" box stays closed.
export const release = "2026-12-28";
