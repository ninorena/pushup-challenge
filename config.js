export const config = {
  // The name that people see. Change it here only (D18).
  appName: "Pushup Challenge",

  // The Supabase project "push" (production). Both values are safe in browser code:
  // the publishable key can only call the database functions (see supabase/migrations/).
  // Find them in the Supabase dashboard: Project Settings > API Keys, or the Connect button.
  supabaseUrl: "https://ltmhbjschcgcjlnlbgoa.supabase.co",          // https://<project-ref>.supabase.co
  supabaseKey: "sb_publishable_aQnDzv6PDHIT9qRRWW0xhQ_9laB26lU",  // sb_publishable_: safe in browser code. gitleaks:allow

  // Paste the Web app URL from the Google Apps Script deployment here.
  // Leave it empty to run in demo mode, where entries stay in your own browser.
  scriptUrl: "https://script.google.com/macros/s/AKfycbwbaBfG8Poj3ENF2PfrTwUYaIDEqAgsX_uUTBeW3pY0hXL2CLnInaad4u-jnz1Yp5KS/exec",

  // The first day of week 1. It must be a Monday: weeks run Monday to Sunday.
  startDate: "2026-10-19",

  // The first day of season 1. It must be a Monday. Seasons are 4 weeks long.
  // Weeks before this date show reps only, with no targets.
  seasonStart: "2026-11-16",

  // Your weekly target is your latest max-reps test times this number.
  // 9.75 is about 3 sets at 65% of your max, 5 days a week.
  weeklyMultiplier: 9.75,

  // Earlier multipliers, so past weeks keep the targets people had then.
  // Each one applies to days up to and including `until`.
  earlierMultipliers: [{ until: "2026-11-22", weeklyMultiplier: 6.5 }],

  // An everyday set is about this share of your latest test, so most sets
  // feel comfortable. Only the test is an all-out set.
  setShare: 0.65,

  // Log after this many days or more without logging and you get a comeback badge for the day.
  comebackAfterDays: 3,

  // Medals for the sets of one person in one week (D12). A hidden medal is not named
  // anywhere until a person gets it. The target stays 15 sets, so weeklyMultiplier stays 9.75.
  medals: [
    { name: "Bronze", sets: 5 },
    { name: "Silver", sets: 10 },
    { name: "Gold", sets: 15 },
    { name: "Platinum", sets: 20, hidden: true },
  ],
  // The Monday of the first week with medals: the week of the 1.0 release.
  // Past weeks before it show no medals. Change it if the release moves to a later week.
  medalsFrom: "2026-12-28",
  // From the Monday of this week, each entry counts by the person's set size on its day, and a
  // test is one set (Nick, 2026-12-26). Earlier weeks keep the old count, so the history does not change.
  setsByDayFrom: "2026-12-28",
};
