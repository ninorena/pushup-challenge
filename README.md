# Pushup Challenge

A weekly pushup challenge for a group of friends. Each person logs their reps. Each person has their own target, and the group climbs a mountain together.

The site is plain HTML and JavaScript on GitHub Pages. A Google Sheet stores the reps.

## The rules

- Weeks run Monday to Sunday. Week 1 starts on `startDate` in `config.js`, which must be a Monday.
- Seasons are 4 weeks long. Season 1 starts on `seasonStart` in `config.js`, which must be a Monday. Weeks before it show reps only, with no targets.
- A person with no test cannot log ordinary sets. On the main form, their first set is saved as their max-reps test (`exerciseForSet` in `challenge.js`), so it sets their target. This holds for a new name and for a name on the board with no test. The "Another day" page refuses new reps until the person has a test. It still takes off reps.
- Before Dec 14, 2026, a new person was a starter: any pushups on 5 days, then the test. Past weeks still show those starters.
- A person sets their target with a max-reps test: one set of as many good pushups as they can, logged on the "Max-reps test" page. The Sheet stores it with the exercise `pushups-max`. Its reps count toward the week too.
- A person's weekly target is their latest test times `weeklyMultiplier` (9.75), rounded. A test of 20 gives 195: 3 sets of 13 on 5 days. Before Nov 23 the multiplier was 6.5, and `earlierMultipliers` in `config.js` keeps past weeks at that rate.
- A person can retest any day. The new target counts from the test day, and the days before keep the old one. Each day is 1/7 of the week. Example: 195 a week, then a test of 30 (293 a week) on Thursday, gives 3/7 × 195 + 4/7 × 293 = 251 that week. A lower test lowers the target the same way.
- A person whose first test is mid-week gets a target for the rest of that week.
- Week 4 of each season is a retest week. Its target is a normal week's target. People retest that week, and the new target starts on the test day, as with any retest.
- A test counts for the season it is in, and for the next season if it is in week 4. A person with no test that counts for the current season cannot log ordinary sets: their first set on the main form is saved as their test (`hasTestFor` and `exerciseForSet` in `challenge.js`). On the "Another day" page, new reps need a test that counts for the season of that day.
- Any kind of pushup counts, from wall pushups to one-armed. A person uses the same kind for the test and the sets. Every rep counts as one. A person who moves to a harder kind retests.
- The board shows the steps each person added to the climb this week. A person with a target shows steps of their goal, with a bar. A starter from before Dec 14 shows the steps they added. In a season, only a test that counts for that season sets a target. A person without one has no bar and no share of the summit, and the board says "Test due". The board does not show reps. A person sees their own reps on their own card.
- The Max-reps test page lists everyone whose test counts for this season, highest test first, with the change from their test before (`testBoard` in `challenge.js`). Each person tests in their own kind of pushup, so the page says so under the list. A test that beats a person's last one also says "New best" when it is saved.
- Sunday is max-reps day: on a Sunday the person's card links to the test page, except in week 4. A test on the test page is the season's test (`pushups-max`, it sets the target) when the person has no test for the season or it is week 4. Any other test is saved as `pushups-best`: its reps count, it goes on the leaderboard, and the person chooses once, right after saving, to keep their sets or set new ones. Choosing new sets saves a `pushups-target` entry with the test's reps, which sets the target from that day and adds no reps. Leaving the page keeps the sets (`testExercise` in `challenge.js`).
- Moments: a run of logged days reaching 3 or 5, and a test that beats the one before it (`moments`). The "On the climb" card on the main page shows the last 3 days of moments, each with a Cheer button for everyone else, and any day everyone on the board logged (`everyoneDays`). A cheer saves as an entry with reps 1 and the exercise `cheer|<name>|<kind>|<date>`; each person cheers a moment once (`cheersIn`). A person's card says who cheered them this week, and for what.
- The group climbs a mountain each week. One set at a person's set size is one step, and reps add up over the week. A target is weekly multiplier / set share sets (9.75 / 0.65 = 15 steps). A starter adds 3 steps for each logged day and adds no height. The summit is the sum of the steps of every person with a target. There is no maximum, so extra sets cover a friend.
- One rep is one foot. The group card shows the feet of the current week as the group climbs. After the week ends, the page shows them with the tallest weekly mountain in `heights.js` that is not taller, a sentence on its country and range, and a link to its Wikipedia page. A week always shows its feet, also when the group did not reach the summit.
- The feet of a season are the sum of its 4 weeks. After week 4, the page shows them with a season mountain from `heights.js`, in the same way. The feet start at zero each season.
- `tools/build-mountains.py` writes `heights.js` from Wikidata and Wikipedia. Weekly heights are read from the infobox of the Wikipedia article in `source`. Season heights were read from those articles by hand. Edit the script, not `heights.js`.
- A person who logs after `comebackAfterDays` (3) or more days without logging gets a "Welcome back" card that day.
- A person who logs nothing for two weeks in a row leaves the climb until they log again. In the same season, they keep their old target or log a new test. In a new season, their first set is a test.
- Each name is one person. A new name that is already on the board, in any case, is refused. The person picks their name from the list, or adds a last initial.
- The main form logs reps for today. An Undo button shows after each log. The "Another day" page logs reps for an earlier day and takes off reps. Each fix adds a negative entry to the Sheet.

To change these numbers, edit `config.js`.

## Release notes

A release with news for the group adds an entry at the top of `RELEASE-NOTES.md` and copies it into `whats-new.js`. The page shows that entry in a "What's new" box until each person closes it. `npm test` fails if the two do not match.

Every release also puts its date in the address of each page file: `style.css?v=…` and `app.js?v=…` in `index.html`, and the 4 imports at the top of `app.js`. The date makes each browser get the new files together. The date is `release` in `whats-new.js`. A silent release changes only that date and adds no release note. `npm test` fails if one address has a different date.

## Set up the Google Sheet (one time, about 5 minutes)

1. Make a new Google Sheet. Name it "Pushup Challenge".
2. In the sheet, click **Extensions → Apps Script**. A code editor opens.
3. Delete the code in the editor. Paste in all of `apps-script/Code.gs`. Click the save icon.
4. Click **Deploy → New deployment**. Click the gear next to "Select type" and pick **Web app**.
5. Set **Execute as** to **Me**. Set **Who has access** to **Anyone**. Click **Deploy**.
6. Google asks you to allow access. Pick your account. If you see "Google hasn't verified this app", click **Advanced**, then **Go to (project name)**. This is your own script, so it is safe.
7. Copy the **Web app URL**. It ends in `/exec`.
8. Paste that URL into `scriptUrl` in `config.js`.

The script adds a tab named **Log** to the sheet the first time someone logs reps. To fix or remove an entry, edit that tab.

If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → Version: New version**. A new deployment gives a new URL.

Anyone with the site link can add entries. That is fine for a group of friends. Do not share the link publicly.

## Try it without the sheet

Leave `scriptUrl` empty. The site runs in demo mode and keeps entries in your browser only.

To open it on your computer, run this in the project folder. It starts a small web server:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Press Ctrl-C in the terminal to stop the server.

Demo mode has two more tools for testing:

- Add `?today=2026-11-30` to the address to see the page as it will look on that day.
- Put a `demo-seed.json` file next to the page to start the demo with entries. The file holds `startDate`, `seasonStart`, `entries`, and `profiles`, a list of test people. Each test person gets a button in the demo banner.

Neither tool does anything when `scriptUrl` is set.

## Tests

```
npm test
```

The tests cover the rules in `challenge.js`. Expected result: `# fail 0`.
