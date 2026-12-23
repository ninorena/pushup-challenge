# Release 1.0: steps for Nick

Do these steps in this order, on the same day. Sets that people log in the Sheet after step 4 do not move to the database.

1. In the `push` project, click Connect and copy the Session pooler string. Put the database password in it.
2. Add this line to `.env` in the worktree: `PUSH_DB_URL=postgresql://...`
3. In the `push` project, open the SQL editor. Paste all of each file in `supabase/migrations/`, in order (0001, 0002, 0003), and click Run after each one.
4. Run the migration:

   ```
   node --env-file=.env tools/migrate-sheet.mjs --db push
   ```

   Make sure that it says 7 people, "Skipped: 0" and "Can start circles: Nick".
5. If the release is after Sunday, Jan 3, ask Claude to move `medalsFrom` and the release date to the new week.
6. Merge the pull request. GitHub Pages publishes the site in about one minute.
7. Open `tools/.private/links-push.txt`. Text each friend their own link. Never send one person's link to another person.
8. Open your own link on your phone. Delete the old Home Screen icon, then add it again from that page.
