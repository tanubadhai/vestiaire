# Studio pulse

Open [Studio pulse](https://vestiaire-studio-jade.vercel.app/admin) with your Vestiaire account. Under **My account → Security & recovery**, verify the configured owner address in Vestiaire. The verified owner can open **Owner dashboard** from Home or Explore, or select **Open owner dashboard** in My account. Reports refresh every minute while visible. Select **Refresh report** to check changes immediately. Express checks the current account on every report request. The dashboard response contains no account list, individual event stream, private feedback text or user photos.

## Data collection

- Operational totals count valid signup submissions after validation and rate limits, completed registrations and Express server errors. Repeated submissions count again. Completion is a submission success ratio, not a visitor conversion rate. Failures before Express starts are outside this measure.
- Registered accounts, retained uploads and current user-created outfits come from the application collections. The outfit marker starts with this release. Older outfits and starter records are excluded.
- Usage analytics default to on for new registrations and older accounts without a saved setting. New users can uncheck the signup option. Returning users see a notice with a direct opt-out. Older stored off values remain off because the previous schema could not distinguish an initial false value from an explicit refusal. The notice lets those users keep it off or enable it. No historical activity is reconstructed. The client submits an allowlisted feature and action. The server uses the session for ownership and the server clock for the UTC date. URL parameters, form values and search terms are excluded. One document per participant per UTC day holds counters. The account link makes them pseudonymous, not anonymous.
- MongoDB expires daily counters after 90 days subject to TTL cleanup. Reports limit the query to the latest 90 UTC dates. Opting out removes the account's activity records and excludes its catalogue votes and pins from future trends. Account deletion removes the records too. Previous aggregate exports cannot be recalled.
- Product feedback is a separate optional rating. Select **No rating** to remove it. The private style feedback form remains private.
- Public catalogue trends use a separate optional checkbox in My account. Previously opted-in accounts retain their existing sharing choice. Default-on usage alone does not include catalogue preferences. Turning analytics off also turns off catalogue sharing. The minimum is five per result, including each period of a style comparison. Likes reflect currently retained votes dated within each window. Pins and favourite counts describe current state. The initial preselected favourites do not qualify automatically.

## Reporting pipeline

MongoDB groups service counters, product ratings and catalogue choices. The report service transforms daily records into a fixed 30-day series, feature totals, rolling activity segments and weekly cohorts. It computes the report on demand and offers a JSON export. The daily database monitor runs separately. No external event processor is required.

| Metric | Definition |
| --- | --- |
| Daily, weekly, monthly | Distinct contributors in the current UTC day or trailing 7 or 30 calendar days, including today |
| Retention | Active in both consecutive 30-day windows divided by active in the earlier window |
| Weekly cohorts | Earliest activity visible in the retained window, then activity in the following seven-day block. This can differ from the registration date. |
| Segments | One, two to seven, or at least eight active days in the trailing 30 days |
| Opens and minutes | Feature entries and approximate complete minutes with a visible focused tab. Partial minutes can be lost. A focused tab does not prove attention. |
| Saves | Successful record writes and selected preference changes. Automatic drafts, theme changes and recent-item tracking are excluded. |
| No-save days | Days when a participant opened a supported feature without registering a save there. Browsing is one explanation. This is an approximation of unfinished workflows. |

The dashboard separates accounts with usage enabled from active accounts and catalogue trend participants. Switching defaults changes coverage, so compare periods across that release with care. Quiet periods may reflect low participation. Calendar boundaries, expired records and consent changes affect comparisons. Browser counters are best-effort and should never determine billing or permissions.
