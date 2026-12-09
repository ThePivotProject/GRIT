# The GRIT Athlete Training Program

Mobile-first coaching workspace for the GRIT program. GitHub Pages publishes the root of main at https://thepivotproject.github.io/GRIT/.

## Run locally

Serve the repository with any static web server. For example, run `python -m http.server 3000` from the repository root. The web app uses the GRIT Supabase project. Keep real data out of local or staging checks.

## Access and setup

- In Supabase Auth, configure the Pages URL as the site URL and an allowed redirect. Invite each coach, athlete and family user. Set `app_metadata.role` to `coach` for approved coaches through the Supabase admin API or dashboard administration. The database ignores user-editable metadata for authorization.
- Link an athlete or family account to a specific athlete in `public.grit_access` using the authentication user ID. A linked account can read training, GRIT scores and performance measurements for that athlete. The GRIT leaderboard exposes only seven-day score aggregates for the same coach’s roster. Athlete session self-scores are stored separately and visible only to the athlete and coach. Session notes live in a separate coach-only table.
- Email PINs use Supabase Auth's email OTP. Set the Magic Link template to include `{{ .Token }}` for numeric PIN delivery. Configure email delivery and test the links and PINs with approved accounts before onboarding.
- Calendar uses a Google web OAuth client with the Calendar API enabled and the Pages origin `https://thepivotproject.github.io` authorized. Enter that public client ID and the training calendar's exact ID under Athlete roster. The calendar view is read-only and loaded into the browser session. It does not write GRIT events or Google documents, or create athlete profiles.
- To pair a separate TV, sign in as a coach, open Session Floor and choose **Pair a TV**. Open the display link on the television. It expires after eight hours and shares timer state and preset encouragement. End the pairing when finished.
- Mobile installation uses Safari's **Add to Home Screen** on iPhone or the install menu on supported Android browsers. Offline caching covers static files. Saving and loading cloud records require a connection.
- Use the original frame rate of imported footage. Browser stepping is approximate and varies by encoding and browser. Dictation requires browser-supported on-device speech recognition and a language pack.

The initial scoped policies, tables and score RPC deployed to GRIT Supabase are recorded in [supabase/access.sql](supabase/access.sql). Subsequent database changes are kept in [supabase/migrations](supabase/migrations). The browser uses a publishable key. Keep project administration keys and OAuth client secrets out of the repository.
