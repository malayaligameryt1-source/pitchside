# Your football site: how to run it and put it online

This guide assumes Windows and no coding experience. Follow it in order. Every
step tells you exactly what to type or click.

You do not need to understand the code to get the site running and publishing.

---

## What you have

One folder called `pitchside`. Inside it:

- `public` - the pages people see
- `data` - the articles, transfers and highlights you edit
- `server.js` - the small program that runs the site
- `tools` - scripts that rebuild the demo data and the published copy
- `docs` - the copy GitHub Pages serves (already built for you)
- `.env.example` - where your API key goes

You will only ever edit files inside `data`, plus one new file called `.env`.

---

## Part 1 - See the site on your laptop (10 minutes)

### Step 1. Install Node.js

Node is the program that runs the site.

1. Go to https://nodejs.org
2. Download the big green **LTS** button.
3. Run the installer and click Next through everything. Do not change any option.

To check it worked: press the **Windows key**, type `cmd`, press Enter. A black
window opens. Type this and press Enter:

```
node --version
```

If it prints something like `v22.14.0`, you are done. If it says "not
recognised", restart your laptop and try again.

### Step 2. Open a terminal in the site folder

1. Open File Explorer and go into the `football-site` folder.
2. Click the address bar at the top (where it shows the folder path).
3. Type `cmd` and press Enter.

A black window opens, already pointed at the right folder.

### Step 3. Start the site

Type this and press Enter:

```
node server.js
```

You will see:

```
Football site running at http://localhost:3000
Data source: sample data (no API key)
```

### Step 4. Look at it

Open Chrome and go to:

```
http://localhost:3000
```

That is your site. Click through Home, Matches, Tables, Transfers and
Highlights, open a match and an article, and try a league filter.

The matches you see are fake. They exist so the site works before you add a key.
The yellow bar at the top of the page says so.

### Step 5. To stop it

Go back to the black window and press **Ctrl + C**. Closing the window also
works.

**Remember:** the site only exists while that black window is open. That is
normal. Once you put it online (Part 4) it stays up on its own.

---

## Part 2 - Add real fixtures and scores (5 minutes)

Right now the site shows demo matches. To show real ones you need a free key.

### Step 1. Get the key

1. Go to https://www.football-data.org/client/register
2. Sign up with your email. No card needed.
3. They email you a key - a long string of letters and numbers.
4. Copy it.

Free plan: 12 competitions (Premier League, Champions League, La Liga,
Bundesliga, Serie A, Ligue 1 and a few more), fixtures, results, league tables.

One honest catch: **on the free plan the scores are delayed.** You get the
fixture, the kick-off time and the result, but a live match can lag a few
minutes behind. Real-time scores cost €12 a month on that site. The matches page
tells visitors this instead of pretending otherwise, which is the right call.

### Step 2. Put the key in a file

1. In the `football-site` folder, find `.env.example`.
2. Make a copy of it. Right-click, Copy, then Paste.
3. Rename the copy to exactly `.env` - delete the `.example` part.
   Windows may warn about changing the extension. Click **Yes**.
4. Open `.env` in Notepad.
5. Find this line:

```
FOOTBALL_DATA_KEY=
```

6. Paste your key right after the `=`, so it looks like:

```
FOOTBALL_DATA_KEY=8f2c1a9b4e7d6c3a5b8e2f1d9c4a7b6e
```

7. Save and close.

### Step 3. Restart

In the black window press **Ctrl + C**, then run `node server.js` again. Refresh
the page. The yellow bar is gone and the badge at the top right says
**football-data.org** instead of "Sample data".

### If you would rather have real live scores

API-Football's free plan has the actual live score feed, but only 100 requests a
day and a limited set of seasons. To try it:

1. Sign up at https://dashboard.api-football.com/register
2. Put the key in `.env` as `API_FOOTBALL_KEY=your-key`
3. Change the line `PROVIDER=football-data` to `PROVIDER=api-football`
4. Restart

If it shows no matches, your key cannot see the current season. That is the
limit of the free plan, not a bug.

---

## Part 3 - Publish your own story (5 minutes)

Everything you publish lives in three files in the `data` folder. Open them in
Notepad. They are plain text.

### Publish an article

Open `data/news.json`. Find the first story, copy the whole block from `{` to
`}` including the comma, and paste it above. Then change the words:

```json
{
  "id": "kerala-blasters-signing",
  "title": "Kerala Blasters sign a new striker",
  "excerpt": "One or two sentences that appear under the headline.",
  "category": "news",
  "competition": "ISL",
  "author": "Sooraj",
  "publishedAt": "2026-12-24T09:00:00Z",
  "readMinutes": 3,
  "featured": false,
  "cover": "cover-3",
  "tags": ["Kerala Blasters"],
  "body": [
    "First paragraph. One string per paragraph.",
    "Second paragraph.",
    "Third paragraph."
  ]
}
```

Rules that will save you an afternoon:

- **`id` must be different for every story.** It becomes the link.
- Keep every pair of `"quotes"` and every `{ }` exactly where they are.
- Between two stories there is a **comma**. After the last story there is none.
- `body` is a list of paragraphs, each in quotes, separated by commas.
- Delete the line `"sample": true` when the story is real.
- `cover` is `cover-1` through `cover-6` - six printed plates (two light, four
  dark) drawn in CSS. No image files needed.
- `featured: true` puts it in the big block at the top of the home page. Only
  one story should have it.

Save the file, then refresh the browser. Your story is on the site.

**If the page goes blank:** you broke the JSON. Almost always a missing comma or
a missing quote. Paste the file into https://jsonlint.com and it will tell you
the exact line.

### Add a transfer

Open `data/transfers.json` and copy a row. Change `status` to one of:

- `done` - green badge
- `advanced` - amber badge
- `rumour` - grey badge
- `failed` - red badge

### Add a highlight

Open `data/highlights.json`. Find a video on the official Premier League or
club YouTube channel. The link looks like:

```
https://www.youtube.com/watch?v=dQw4w9WgXcQ
```

Copy only the part after `v=` (`dQw4w9WgXcQ`) into `"videoId"`. The card now
shows the real thumbnail and opens that video.

Leave `videoId` empty and the card links to the channel instead.

**Never download a highlight and put the video file on your site.** Match
footage belongs to the league. Linking to their upload is fine. Re-uploading it
gets accounts struck. This is the one rule on a football site that actually
bites.

---

## Part 4 - Put it online, free (20 minutes)

Right now the site only runs on your laptop. To get a link you can share, use
Render. It is free, runs Node, and does not ask for a card.

### Step 1. Put the folder on GitHub

1. Make a free account at https://github.com
2. Click **New repository**. Name it `football-site`. Keep it **Private**.
   Click Create.
3. On the next page click **uploading an existing file**.
4. Open your `football-site` folder, select everything inside it, and drag it
   into the browser. Wait for the upload, then click **Commit changes**.

Important: upload the **contents** of the folder, not the folder itself. Render
needs `server.js` at the top level.

Also make sure `.env` is **not** uploaded. The included `.gitignore` prevents it.
If you see `.env` in the upload list, remove it - that file is your key.

### Step 2. Connect Render

1. Sign up at https://render.com with your GitHub account.
2. Click **New +** then **Web Service**.
3. Pick your `football-site` repository.
4. Fill in the four boxes. **Name**: anything, for example `pitchside`.
   **Build Command**: `npm install`. **Start Command**: `node server.js`.
   **Instance Type**: Free.
5. Scroll to **Environment Variables** and add one. **Key**: `FOOTBALL_DATA_KEY`.
   **Value**: your key.
6. Click **Create Web Service**.

Wait a few minutes. Render gives you a link like:

```
https://pitchside.onrender.com
```

That link works on any phone, anywhere. Send it to whoever you like.

### Two things about the free plan

- It **sleeps** after 15 minutes with no visitors. The next visit takes about
  30 seconds to wake up. Normal, not broken.
- Free services get 750 hours a month, which is enough for one site.

### When you publish a new story later

1. On GitHub, open the file you changed (for example `data/news.json`).
2. Click the pencil icon, make the change, click **Commit changes**.
3. Render redeploys by itself in about a minute.

---

## Part 5 - Make it yours (5 minutes)

### Change the name

The site is called **Pitchside**. The name lives in one place now:
`tools/build-pages.js`, in the header block. Change it there, then run:

```
node tools/build-pages.js
node tools/build.js
```

That rewrites all nine pages and the published copy. The red square after the
name is drawn by the stylesheet, so you do not need to touch it.

### Change the colours

Open `public/assets/css/style.css`. The first block is a list of colours:

```css
--paper: #f4f0e4;
--ink: #16140e;
--red: #b3261e;
```

`--paper` is the newsprint ground, `--ink` is the text and the rules, and `--red`
is the single accent used for live states and the wordmark. Change those three
hex codes and the whole site changes. Pick colours at https://coolors.co.

### The night edition and the pictures

There are two themes now, and the reader's choice is remembered. On a first
visit the site follows whatever the phone or laptop is set to, light or dark.
The toggle is the moon/sun button in the header.

Both themes are the same list of colours. The light one is the block at the top
of `public/assets/css/style.css`; the dark one is further down, under
`html[data-theme="night"]`. Change a colour in both blocks and the whole site
follows.

The photographs live in `public/assets/img/photo/`, three sizes each
(`-640.webp`, `-1200.webp`, `-sq.webp`). Which picture a story gets is decided in
`public/assets/js/photos.js`: `BY_CATEGORY` maps a story's category to a short
list, so an analysis piece gets an analysis-looking picture. To pin one story to
one picture, add `"image": "street"` to that story in `data/news.json` and it
wins.

If you add a picture, add its photographer and licence to `site/pages/credits.html`
as well. The ones in there are free to use (CC0) except two, which need the
photographer named: keep those credits if you keep those pictures.

### Change which leagues show

In `.env`, the `COMPETITIONS` line. For football-data.org the codes are:

```
PL    Premier League        PD    La Liga
BL1   Bundesliga            SA    Serie A
FL1   Ligue 1               CL    Champions League
DED   Eredivisie            PPL   Primeira Liga
ELC   Championship          BSA   Brasileirao
WC    World Cup             EC    European Championship
```

Keep it to four or five. Every competition is another API call.

---

## Part 6 - If something goes wrong

#### "node is not recognised"

Node did not install, or you have not restarted the terminal. Close the black
window, open it again, try once more. Still failing? Reinstall Node and reboot.

#### "Error: listen EADDRINUSE"

The site is already running in another window. Close the other black window, or
change `PORT=3000` to `PORT=3001` in `.env`.

#### The page is blank or half-empty

Open Chrome, press **F12**, click the **Console** tab, and read the red line. It
names the file and the line number. Nine times out of ten it is a missing comma
in `data/news.json`.

#### Scores show but no crest images

Your internet is blocking the image server, or you are offline. The site shows
initials in a circle instead, which is why it still looks finished.

#### It says "Sample data" even after I added the key

Check three things: the file is named `.env` (not `.env.txt` - turn on "file name
extensions" in Explorer's View menu to be sure), the key is on the same line as
`FOOTBALL_DATA_KEY=`, and you restarted with Ctrl + C then `node server.js`.

#### Render shows "Application failed to start"

The Build Command or Start Command is wrong. It must be `npm install` and
`node server.js`. Also check that `server.js` is at the top level of the repo,
not inside a subfolder.

---

## What to add next, in the order I would do it

Ordered by what actually helps a football site grow, not by what is fun to build.

**1. A shareable link for every story, and Open Graph tags.**
Right now a story link is `/article?id=december-pile-up`. Fine for you, ugly in a
WhatsApp group. Add `<meta property="og:title">`, `og:description` and
`og:image` to `article.html` and set them from JavaScript. Then a shared link
shows a headline and a picture instead of a bare URL. This is the single biggest
difference between a site that spreads and one that does not, and it is about
twenty lines of code.

**2. A real image for each story.**
The gradient covers look deliberate, but photos look better and get clicked more.
Add an `image` field to each article, put files in `public/assets/img/`, and swap
the cover `div` for an `<img>`. Use your own photos or free ones from
https://unsplash.com - not pictures grabbed from news sites.

**3. An RSS feed and a sitemap.**
`/feed.xml` and `/sitemap.xml`, both generated from `data/news.json` in about
forty lines on the server. Google needs the sitemap to index you. Football
aggregators and Google News pick up RSS feeds. Cheap to add, and without them
nobody finds the site by searching.

**4. Malayalam, properly.**
You have an advantage nobody else in this space has: you can write for readers in
Kerala. Add a language toggle and a second content file, `news-ml.json`. Do not
just translate - write the story twice for two different readers. This is the
one thing a big site cannot copy.

**5. A "today's matches" push notification.**
A browser notification when a match your readers care about kicks off. Needs a
service worker and a small scheduled job. It is the feature that brings people
back, because it gives them a reason to open the site that is not "check if
anything happened".

**6. A league table page.**
`/api/standings` already works and nothing uses it yet. One page, one table, half
an hour of work. It is also the page people search for most during a season.

**7. A Kerala-specific section.**
Kerala Blasters, ISL, local leagues, Malayali players abroad. The global football
news market is saturated and you will not win it. The local one is nearly empty.
This is where the site could actually be the best at something.

**8. Comments, but not yet.**
Every beginner adds comments first. It is the fastest way to spend a weekend on
moderation and get nothing back. Wait until you have a few hundred readers a day.

### One thing I would not do

Do not try to be a live-score site. The free data is delayed, real-time data
costs money, and the big apps already own that habit. News, transfers and local
coverage are where a small site can actually be better.
