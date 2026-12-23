# The Instagram cards

Turns what the paper already knows into posts for Instagram, and nothing else.

Four cards, all type on newsprint, all built from the site's own data:

| Card | Made from | Text on it |
| --- | --- | --- |
| `score` | a match that has just finished, from the ESPN feed | the two clubs, the score, the ground |
| `table` | the ISL table, compared with the last time a card was made | six rows and whoever moved |
| `fixture` | the next three matches | day, kick-off in IST, the ground |
| `headline` | a story written for Pitchside, `sample: false` in `data/news.json` | your headline, your standfirst, your byline |

No crests, no photographs, no wire copy. The score and fixture cards carry
facts, credited "Scores: ESPN" in the footer. The headline card only ever runs
on words written for this site, which is the line that keeps the account out of
trouble: reposting someone else's article or photograph is the fastest way to
have a football account restricted.

## Run it

```bash
cd tools/instagram
npm ci
node assemble.js                 # build today's cards into ../../docs/social
node assemble.js --allow-sample  # include the demo articles, for trying it out
node assemble.js --max 1 --date 2026-12-24
node publish.js --check          # who the token belongs to, and quota left
node publish.js --dry-run        # what would go out
node publish.js                  # post the queue
```

`assemble.js` needs Chrome (it photographs the cards). It uses the one already
on the machine; `CHROME_PATH` points it somewhere else.

The output is a page you can look at before anything leaves the building:
`docs/social/preview.html`, published at
`https://malayaligameryt1-source.github.io/pitchside/social/preview.html`.

## What happens on a schedule

`.github/workflows/instagram-cards.yml` runs at 08:45 and 22:15 IST, builds the
cards, commits them, waits for GitHub Pages to serve the images, and then
publishes - **if** `IG_PUBLISH_ENABLED` is `true`. It is not set by default, so
the workflow builds and queues cards and posts nothing.

Instagram does not accept an upload: you give it a URL and Meta fetches the
image itself. That is why the images live in `docs/social/` (public, on Pages)
and why the workflow waits for the file to answer 200 before it creates a
container.

## The five steps only the account owner can do

None of these can be done for you: they need the password to your own Instagram
and Facebook accounts.

1. **Make the Instagram account a professional account.** In the Instagram app:
   Settings and activity > Account type and tools > Switch to professional
   account > Business (Creator works too). It is free. Publishing needs a
   professional account; a personal one cannot use the API.
   <https://developers.facebook.com/docs/instagram-platform/overview>

2. **Create a Meta app.** <https://developers.facebook.com/apps> > Create app >
   name it Pitchside > choose **Business** as the use case. A Business-type app
   is required for the Instagram product.

3. **Add the Instagram product and the account.** In the app dashboard, left
   menu: **Instagram > API setup with Instagram login**. Add your Instagram
   account when it asks, then press **Generate token** next to it and log in to
   Instagram. That token is a long-lived one: 60 days.
   <https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/get-started>

   A Facebook Page is **not** required for this setup, and neither is App
   Review: an app that only posts to accounts you own runs on Standard Access.
   (The older Facebook Login flavour does need a Page - this one does not.)

4. **Get the account's user ID.** With the token in hand:

   ```bash
   curl "https://graph.instagram.com/v27.0/me?fields=user_id,username,account_type&access_token=YOUR_TOKEN"
   ```

   `user_id` is the `IG_USER_ID`.

5. **Put both into the repository.** GitHub > the `pitchside` repo > Settings >
   Secrets and variables > Actions:
   - secret `IG_ACCESS_TOKEN` - the token from step 3
   - secret `IG_USER_ID` - the number from step 4
   - variable `IG_PUBLISH_ENABLED` - `true` when you are ready to post

   Never paste the token into a file in this repository, an issue, or a chat.
   The workflow reads it from the secret and never prints it.

Optional: variable `SITE_URL` when the site moves to its own domain, and
variable `IG_HANDLE` for the handle printed on the cards.

## Limits and facts worth knowing

- **100 posts per 24 hours** per account, enforced at publish. The workflow
  stops itself at 90 and posts at most 3 a day.
- **JPEG only.** Chrome writes JPEG directly; the cards are 1080x1080
  (score, table, fixture) and 1080x1350 (headline).
- **The token lasts 60 days.** Nothing here can renew it silently: a refreshed
  token would have to be written back into a secret, and that needs another
  credential with write access to secrets. `.github/workflows/instagram-token-check.yml`
  runs every Monday and opens an issue the week the token stops working; making
  a new one is the four clicks in step 3.
- **Alt text** is sent with every image (Meta added `alt_text` in March 2025),
  so the posts are readable by screen readers.
- **Captions** are plain text with hashtags per competition; Instagram captions
  cannot carry a clickable link, so every caption says "link in bio".

## Where things are

```
tools/instagram/
  assemble.js        picks the day's cards, renders them, writes the queue
  publish.js         container -> publish, with quota and image checks
  lib/identity.js    palette, type, wordmark, hashtags - the paper's rules
  lib/cards.js       the four templates
  lib/feed.js        the ESPN feed, mapped exactly as the site maps it
  lib/render.js      Chrome at 1080px, photographed to JPEG
  fonts/             Gelasio and Inter, SIL Open Font License
docs/social/
  <date>/*.jpg       the cards
  queue/<date>.json  what is waiting, with captions
  published.json     what has gone out, so nothing posts twice
  state/standings.json  yesterday's table, so "moved up 2" means something
  preview.html       the queue as a page
```
