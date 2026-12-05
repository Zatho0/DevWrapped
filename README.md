# DevWrapped 2026

An English, year-to-date recap of a GitHub user's public contribution graph. Enter a GitHub username or profile link, browse three animated chapters, and export a PNG from the browser in three themes and two sizes. Copy recap link, X and LinkedIn share a URL that loads the latest available snapshot. On devices with native file sharing, Share PNG passes the image to another app.

## Run locally

Requires Node.js 22.12+ (or Node.js 24+).

1. Run `npm ci`.
2. Copy `.env.example` to `.env`.
3. Create a [classic personal access token](https://github.com/settings/tokens/new) with an expiration date. Leave **all scopes unchecked**. Set `GITHUB_TOKEN` to the token in `.env`. Keep it out of Git and never give it a `VITE_` prefix.
4. Run `npm run dev` and open the URL Vite prints. The local server mounts the same handler as Netlify. Without a token, the page still opens and displays a configuration error on lookup.
5. Run `npm test` and `npm run build` to verify the project. Tests use controlled, synthetic GitHub responses that are never shipped as app data.

## Deploy on Netlify Free

1. Push this repository to your GitHub account. If it is only local, create an empty GitHub repository and run `git remote add origin https://github.com/YOUR-LOGIN/DevWrapped.git` followed by `git push -u origin main`.
2. In your **Free** Netlify team, choose **Add new project → Import an existing project → GitHub**. Authorize the Netlify GitHub app for the DevWrapped repository and select it.
3. Choose `main` for production and leave the base directory blank. Netlify reads `netlify.toml`, which sets Node 22, build command `npm run build`, publish directory `dist`, and functions directory `netlify/functions`.
4. Add `GITHUB_TOKEN` in Netlify’s environment variables with the unscoped classic token. Set the value for **Production** and mark it as secret if the option is available. If project setup has already deployed, trigger a new deploy to load the variable.
5. Once published, open `https://YOUR-SITE.netlify.app/`, enter a known GitHub username, open all three chapters and download the card. Confirm `GET /api/recap?user=YOUR-LOGIN` returns JSON with `year: 2026` and `to` reflecting the UTC snapshot. Check successive requests for the Netlify cache status.

Use the default `.netlify.app` address. The [credit-based Free plan](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) has a hard monthly credit cap and no auto recharge. Usage beyond the cap can pause the site.

## Video preview and interest list

The free 15-second, 1080×1920 preview animates the public profile and calendar in five chapters, with an optional original synth score and controls for pause, replay and chapter seeking. It uses the selected export theme and includes the featured repository when available. The MP4 download is a proposed feature at €4.99. The preview has no checkout.

On the credit-based Free plan, enable **Forms → Enable form detection** in Netlify and publish a deploy. Netlify registers the `video-interest` form from the built HTML. Verify it appears in the Forms dashboard and submit a test entry to confirm that it arrives. The signup form stays hidden until detection has registered it in the served HTML. It collects only an email address for a one-time notice if the export launches. Sending that notice is a separate manual step.

## Data and limits

- GitHub GraphQL is the source. Stats start January 1, 2026 UTC and end at the snapshot time, capped at December 31, 2026 UTC. The calendar totals, active days, busiest day and longest streak use only dates inside that window. The earliest day wins a tie for busiest day.
- A profile may publish anonymous private contribution counts. GitHub may include these counts in the visible graph. This app uses an unscoped classic token and returns graph counts plus aggregate activity types. It does not expose private repository names or contribution details. The breakdown is not a reconciliation of the calendar total.
- GitHub [decides which contributions count](https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/viewing-contributions-on-your-profile) and may take time to update. An empty graph is a valid result. Incorrect names, unavailable data, and upstream errors are shown as errors.
- The featured project ranks up to 25 repositories returned by GitHub by the user's commit count during the snapshot, considering only public repositories and breaking ties alphabetically. The most active weekday uses the sum of calendar contributions by UTC weekday, with Monday first in ties. The public avatar loads from GitHub's image CDN, with initials if unavailable.
- The server sends one parameterized GraphQL query per cache miss. Successful responses are cached for 20 minutes in Netlify's durable CDN cache and up to 256 normalized lookups per warm function instance. In-flight lookups are coalesced within an instance. A code-based Netlify rule limits requests to 12 per minute per IP and domain, and the function respects GitHub rate-limit responses. The in-memory cache and upstream cooldown apply per instance. There is no separate database.
- PNG creation happens locally using Canvas. A share link contains the public username and loads the latest available snapshot. The PNG captures the date and numbers shown when it was downloaded.
