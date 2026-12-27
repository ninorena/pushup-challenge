# Pushup Challenge

A weekly pushup challenge for small groups of friends. Each person logs their reps and has their own target. Each group is a circle, and each circle plays one game together: disc golf or the mountain.

The site is plain HTML and JavaScript on GitHub Pages, with no build step. A Supabase database stores the data. The name that people see is `appName` in `config.js`.

## Circles and people

- A person can be in more than one circle. Each set that a person logs counts in every circle that they are in.
- Each circle has one invite link: the site address plus `?c=<invite_code>`. A new person opens the link and types a name. A person who is in a circle already joins with one tap. There are no passwords.
- A name is unique in a circle, in any letter case. Two circles can each have a Mike.
- A person is known by a secret token. The page keeps it in `localStorage` and in its address as `?p=<token>`. On an iPhone, Safari and the Home Screen icon keep separate storage, so the icon must open an address with the token. For the same reason, `manifest.webmanifest` has no `start_url`.
- The circle menu (tap the circle name at the top) has: switch circle, invite people, start a new circle (only for a person who can start circles: for now, Nick), and "Open on a new phone or computer", which shows the personal link.
- A circle starts on the Monday of the week that it is made. It shows the entries of its members from that day. Each member's tests from before that day set their target and add no reps.
- Each circle has one game in `games/<game>/`. The app gives the game numbers only. The interface is in `games/CONTRACT.md`.
- All circles use one calendar of weeks and seasons, from `config.js`.

## The rules

- Weeks run Monday to Sunday. Week 1 starts on `startDate` in `config.js`, which must be a Monday.
- Seasons are 4 weeks long. Season 1 starts on `seasonStart` in `config.js`, which must be a Monday. Weeks before it show reps only, with no targets.
- A person with no test cannot log ordinary sets. On the main form, their first set is saved as their max-reps test (`exerciseForSet` in `challenge.js`), so it sets their target. This holds for a new name and for a name on the board with no test. The "Another day" page refuses new reps until the person has a test. It still takes off reps.
- Before Dec 14, 2026, a new person was a starter: any pushups on 5 days, then the test. Past weeks still show those starters.
- A person sets their target with a max-reps test: one set of as many good pushups as they can, logged on the "Max-reps test" page. The database stores it with the exercise `pushups-max`. Its reps count toward the week too.
- A person's weekly target is their latest test times `weeklyMultiplier` (9.75), rounded. A test of 20 gives 195: 3 sets of 13 on 5 days. Before Nov 23 the multiplier was 6.5, and `earlierMultipliers` in `config.js` keeps past weeks at that rate.
- A person can retest any day. The new target counts from the test day, and the days before keep the old one. Each day is 1/7 of the week. Example: 195 a week, then a test of 30 (293 a week) on Thursday, gives 3/7 × 195 + 4/7 × 293 = 251 that week. A lower test lowers the target the same way.
- A person whose first test is mid-week gets a target for the rest of that week.
- Week 4 of each season is a retest week. Its target is a normal week's target. People retest that week, and the new target starts on the test day, as with any retest.
- A test counts for the season it is in, and for the next season if it is in week 4. A person with no test that counts for the current season cannot log ordinary sets: their first set on the main form is saved as their test (`hasTestFor` and `exerciseForSet` in `challenge.js`). On the "Another day" page, new reps need a test that counts for the season of that day.
- Any kind of pushup counts, from wall pushups to one-armed. A person uses the same kind for the test and the sets. Every rep counts as one. A person who moves to a harder kind retests.
- The board shows the sets each person added this week, and the medal of the week. It shows no weekly target and no bar (Nick, 2026-12-24). The card shows the sets to the next medal (`medalLine` in `app.js`). In a season, only a test that counts for that season sets a target. A person without one has no bar and no share of the goal, and the board says "Test due". The board does not show reps. A person sees their own reps on their own card.
- The Max-reps test page lists everyone whose test counts for this season, highest test first, with the change from their test before (`testBoard` in `challenge.js`). Each person tests in their own kind of pushup, so the page says so under the list. A test that beats a person's last one also says "New best" when it is saved.
- Sunday is max-reps day: on a Sunday the person's card links to the test page, except in week 4. A test on the test page is the season's test (`pushups-max`, it sets the target) when the person has no test for the season or it is week 4. Any other test is saved as `pushups-best`: its reps count, it goes on the leaderboard, and the person chooses once, right after saving, to keep their sets or set new ones. Choosing new sets saves a `pushups-target` entry with the test's reps, which sets the target from that day and adds no reps. Leaving the page keeps the sets (`testExercise` in `challenge.js`).
- Moments: a run of logged days reaching 3 or 5, and a test that beats the one before it (`moments`). The "On the climb" card on the main page shows the last 3 days of moments, each with a Cheer button for everyone else, and any day everyone on the board logged (`everyoneDays`). A cheer saves as an entry with reps 1 and the exercise `cheer|<name>|<kind>|<date>`; each person cheers a moment once (`cheersIn`). A person's card says who cheered them this week, and for what.
- Swap: a person can log a set of another exercise in place of a pushup set. It saves with the exercise `swap:<exercise>`. It counts as 1 set and adds no feet and no reps to the target. It is never a test, and a person with no test can log it. A day with a swap is a logged day. An Undo saves a negative swap entry.
- Medals: a person gets bronze at 5 sets in a week, silver at 10 and gold at 15 (`medals` in `config.js`, `medalFor` in `challenge.js`). Platinum at 20 is not named on the page until a person gets it. Weeks before `medalsFrom` show no medals. A circle gets no medals.
- The game of the circle moves one set at a time (`gameState` in `challenge.js`). One set at a person's set size is one set in the game, and reps add up over the week. From `setsByDayFrom` in `config.js` (the 1.0 release week), each entry is divided by the person's set size on its day, and a max-reps test is one set (`setShareOf`). Earlier weeks use `stepsFor`, so the history does not change. A target is weekly multiplier / set share sets (9.75 / 0.65 = 15 sets). A starter adds 3 sets for each logged day. The goal of the circle (`goalSets`) is the sum of the sets of every person with a target. There is no maximum, so extra sets cover a friend.
- One rep is one foot. The group card shows the feet of the current week as the group climbs. After the week ends, the page shows them with the tallest weekly mountain in `heights.js` that is not taller, a sentence on its country and range, and a link to its Wikipedia page. A week always shows its feet, also when the group did not reach the summit.
- The feet of a season are the sum of its 4 weeks. After week 4, the page shows them with a season mountain from `heights.js`, in the same way. The feet start at zero each season.
- `tools/build-mountains.py` writes `heights.js` from Wikidata and Wikipedia. Weekly heights are read from the infobox of the Wikipedia article in `source`. Season heights were read from those articles by hand. Edit the script, not `heights.js`.
- A person who logs after `comebackAfterDays` (3) or more days without logging gets a "Welcome back" card that day.
- A person who logs nothing for two weeks in a row leaves the climb until they log again. In the same season, they keep their old target or log a new test. In a new season, their first set is a test.
- The main form logs reps for today. An Undo button shows after each log. The "Another day" page logs reps for an earlier day and takes off reps. Each fix adds a negative entry.
- Each entry has a client id that the browser makes. The database stores an entry with the same client id one time only. If a save gets no reply, the page tells the person to tap again, and the second save uses the same id.

To change these numbers, edit `config.js`.

## Release notes

A release with news for the group adds an entry at the top of `RELEASE-NOTES.md` and copies it into `whats-new.js`. The page shows that entry in a "What's new" box until each person closes it. `npm test` fails if the two do not match.

Every release also puts its date in the address of each page file: `style.css?v=…` and `app.js?v=…` in `index.html`, the imports at the top of `app.js`, and the import of `challenge.js` in `data.js`. The date makes each browser get the new files together. The date is `release` in `whats-new.js`. A silent release changes only that date and adds no release note. `npm test` fails if one address has a different date.

## The data

`data.js` is the one interface to the data. The browser never reads a table. It calls eight database functions in `supabase/migrations/` (`0001` to `0003`), through the Supabase REST API with the publishable key. Each function needs an invite code or a person token. With an invite code only, `circle_preview` gives the name and the game of the circle, so that the join page can name it. Only a person with `can_create` can start a circle (`0003`). The migration gives it to Nick. Row-level security is on for each table with no policy, so the publishable key cannot read a table.

There are two Supabase projects. `push` is production, in `config.js`. `push-staging` is for tests, in `config.staging.js`. The page picks one by its address:

| Address | Data |
|---|---|
| `ninorena.github.io` | `push` |
| Any address with `?db=staging` | `push-staging` |
| Any other address, for example `localhost` | Demo mode: entries stay in this browser |

The Google Sheet was the data store until 1.0. It stays as a backup. The app does not read it or write to it. `apps-script/Code.gs` is the script that it used.

## Tools

The tools that connect to the database read a connection string from `.env`, which git ignores. Run each one with `node --env-file=.env tools/<tool>.mjs`.

| Tool | What it does |
|---|---|
| `tools/apply-sql.mjs <file>` | Runs one SQL file on `push-staging`, in one transaction. |
| `tools/check-staging.mjs` | Makes sure that the publishable key cannot read a table, and that a circle shows no one from outside it. It deletes its test data at the end. |
| `tools/migrate-sheet.mjs --db staging` | Copies the Sheet history to the circle "Disc golf friends" one time. The personal links go to `tools/.private/`, which git ignores. |
| `tools/compare-history.mjs` | Makes sure that the migrated weeks are the same as the weeks from the Sheet. |

## Try it in demo mode

Run this in the project folder. It starts a small web server:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. The page starts with no circle. Start one from "Start your own circle". Press Ctrl-C in the terminal to stop the server.

Demo mode has two more tools for testing:

- Add `?today=2026-11-30` to the address to see the page as it will look on that day.
- Put a `demo-seed.json` file next to the page to start the demo with one circle of entries. The file holds `startDate`, `seasonStart`, `entries`, and `profiles`, a list of test people. Each test person gets a button in the demo banner.

Neither tool does anything outside demo mode.

## Tests

```
npm test
```

The tests cover the rules in `challenge.js`, `data.js` with its memory backend, the mountain game, the disc golf rules, and the release note. Expected result: `# fail 0`.
