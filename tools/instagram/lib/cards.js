'use strict';

/**
 * The four cards.
 *
 * Each builder takes plain data and returns everything one post needs: the
 * page to photograph, the caption, the alt text, and the size. Nothing here
 * reads the network or the disk, so a card can be rendered from a test fixture
 * exactly the way it is rendered from the live feed.
 *
 * What goes on a card, and what never does:
 *   - scores, fixtures and tables are facts, credited to ESPN in the footer
 *   - a headline card carries only words Pitchside wrote itself
 *   - no club crests, no photographs, no wire copy: the cards are type only,
 *     which is both the paper's look and the safe thing to publish
 */

const { C, SITE_URL, tags, esc, kickoffLabel, page } = require('./identity');

const SIZE = {
  square: { width: 1080, height: 1080 },
  portrait: { width: 1080, height: 1350 },
};

const hash = (code, extra) => tags(code, extra || []);

/* ------------------------------------------------------------------ */
/* 1. full-time score                                                 */
/* ------------------------------------------------------------------ */

const scoreCss = `
  .score { display: flex; flex-direction: column; gap: 0; }
  .score-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 32px;
    padding: 46px 0;
    border-bottom: 1px solid ${C.rule};
  }
  .score-row:first-child { border-top: 1px solid ${C.rule}; }
  .score-team {
    font-family: "Gelasio", Georgia, serif;
    font-weight: 400;
    font-size: 74px;
    line-height: 1.02;
    letter-spacing: -0.015em;
    color: ${C.ink2};
    max-width: 740px;
  }
  .score-num {
    font-family: "Gelasio", Georgia, serif;
    font-weight: 400;
    font-size: 112px;
    line-height: 1;
    color: ${C.ink3};
    font-variant-numeric: tabular-nums lining-nums;
  }
  .score-row.won .score-team { color: ${C.ink}; font-weight: 600; }
  .score-row.won .score-num { color: ${C.red}; font-weight: 600; }
  .score-meta {
    display: flex;
    justify-content: space-between;
    gap: 24px;
    padding-top: 30px;
    font-family: "Inter", sans-serif;
    font-weight: 500;
    font-size: 22px;
    letter-spacing: 0.04em;
    color: ${C.ink3};
  }
  .score-meta strong { color: ${C.ink2}; font-weight: 700; }
`;

function scoreCard(match) {
  const hs = match.home.score;
  const as = match.away.score;
  const homeWon = hs != null && as != null && hs > as;
  const awayWon = hs != null && as != null && as > hs;
  const size = SIZE.square;

  const row = (team, score, won) => `
      <div class="score-row${won ? ' won' : ''}">
        <span class="score-team">${esc(team)}</span>
        <span class="score-num">${score == null ? '-' : esc(score)}</span>
      </div>`;

  const body = `
    <style>${scoreCss}</style>
    <div class="score">
      ${row(match.home.name, hs, homeWon)}
      ${row(match.away.name, as, awayWon)}
      <div class="score-meta">
        <span>${match.venue ? esc(match.venue) : ''}</span>
        <span>${match.matchday ? `<strong>Matchday ${esc(match.matchday)}</strong>` : ''}</span>
      </div>
    </div>`;

  const line = `${match.home.name} ${hs == null ? '-' : hs}-${as == null ? '-' : as} ${match.away.name}`;
  const caption = [
    `Full time: ${line}.`,
    match.venue ? `${match.venue}${match.matchday ? `, matchday ${match.matchday}` : ''}.` : '',
    `Scores from the ESPN feed. Table and the rest of the card at ${SITE_URL.replace(/^https?:\/\//, '')} - link in bio.`,
    hash(match.competition.code),
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    type: 'score',
    key: `score:${match.nativeId}`,
    slug: `score-${slugify(match.home.shortName || match.home.name)}-${slugify(match.away.shortName || match.away.name)}-${match.nativeId}`,
    size,
    html: page({
      ...size,
      kicker: match.competition.name,
      kickerRight: match.detail || 'Full time',
      body,
      footLeft: 'Scores: ESPN',
    }),
    caption,
    alt: `Full-time score: ${line}, ${match.competition.name}.`,
  };
}

/* ------------------------------------------------------------------ */
/* 2. the table, and who moved                                        */
/* ------------------------------------------------------------------ */

const tableCss = `
  .table { display: flex; flex-direction: column; }
  .table-head, .table-row {
    display: grid;
    grid-template-columns: 78px 1fr 78px 78px 104px;
    align-items: center;
    gap: 10px;
  }
  .table-head {
    padding: 0 0 12px;
    font-family: "Inter", sans-serif;
    font-weight: 700;
    font-size: 17px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: ${C.ink3};
    border-bottom: 1px solid ${C.rule2};
  }
  .table-head span:not(:nth-child(2)) { text-align: right; }
  .table-row {
    padding: 19px 0;
    border-bottom: 1px solid ${C.rule};
  }
  .table-row .pos {
    font-family: "Inter", sans-serif;
    font-weight: 700;
    font-size: 26px;
    color: ${C.ink3};
    font-variant-numeric: tabular-nums;
  }
  .table-row .team {
    font-family: "Gelasio", Georgia, serif;
    font-size: 40px;
    line-height: 1.1;
    color: ${C.ink};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .table-row .stat {
    font-family: "Inter", sans-serif;
    font-weight: 500;
    font-size: 27px;
    color: ${C.ink2};
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .table-row .pts {
    font-family: "Inter", sans-serif;
    font-weight: 700;
    font-size: 32px;
    color: ${C.ink};
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .table-row.mover {
    background: ${C.redSoft};
    border-bottom-color: ${C.red};
    margin: 0 -18px;
    padding: 19px 18px;
  }
  .table-row.mover .pos, .table-row.mover .pts { color: ${C.redDeep}; }
  .move {
    font-family: "Inter", sans-serif;
    font-weight: 700;
    font-size: 17px;
    letter-spacing: 0.06em;
    color: ${C.red};
    margin-left: 10px;
    white-space: nowrap;
  }
  .move.down { color: ${C.ink3}; }
  .table-note {
    padding-top: 22px;
    font-family: "Inter", sans-serif;
    font-size: 22px;
    font-weight: 500;
    color: ${C.ink3};
    letter-spacing: 0.03em;
  }
`;

function tableCard({ competition, matchday, rows, mover, window = 6 }) {
  const size = SIZE.square;
  const shown = rows.slice(0, window);

  const rowHtml = (r) => {
    const isMover = mover && String(mover.team) === String(r.team.name);
    const delta = isMover ? mover.delta : 0;
    const arrow = delta > 0 ? `<span class="move">&#9650; ${delta}</span>` : delta < 0 ? `<span class="move down">&#9660; ${Math.abs(delta)}</span>` : '';
    return `
      <div class="table-row${isMover ? ' mover' : ''}">
        <span class="pos">${esc(r.position)}</span>
        <span class="team">${esc(r.team.name)}${arrow}</span>
        <span class="stat">${esc(r.played == null ? '-' : r.played)}</span>
        <span class="stat">${esc(r.goalDiff == null ? '-' : r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff)}</span>
        <span class="pts">${esc(r.points == null ? '-' : r.points)}</span>
      </div>`;
  };

  const body = `
    <style>${tableCss}</style>
    <div class="table">
      <div class="table-head"><span>Pos</span><span>Club</span><span>P</span><span>GD</span><span>Pts</span></div>
      ${shown.map(rowHtml).join('')}
      <div class="table-note">${
        mover
          ? `${esc(mover.team)} ${mover.delta > 0 ? 'up' : 'down'} ${Math.abs(mover.delta)} ${Math.abs(mover.delta) === 1 ? 'place' : 'places'} since the last card.`
          : 'Standings as they stand this morning.'
      }</div>
    </div>`;

  const caption = [
    mover
      ? `${competition.name} table${matchday ? ` after matchday ${matchday}` : ''}: ${mover.team} ${mover.delta > 0 ? 'up' : 'down'} ${Math.abs(mover.delta)}.`
      : `${competition.name} table${matchday ? ` after matchday ${matchday}` : ''}, this morning.`,
    `${rows[0] ? `${rows[0].team.name} lead on ${rows[0].points} points.` : ''}`,
    `Standings from the ESPN feed. Every table at ${SITE_URL.replace(/^https?:\/\//, '')} - link in bio.`,
    hash(competition.code),
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    type: 'table',
    key: `table:${competition.code}:${new Date().toISOString().slice(0, 10)}`,
    slug: `table-${competition.code.toLowerCase()}-${new Date().toISOString().slice(0, 10)}`,
    size,
    html: page({
      ...size,
      kicker: `${competition.name} table`,
      kickerRight: matchday ? `Matchday ${matchday}` : '',
      body,
      footLeft: 'Standings: ESPN',
    }),
    caption,
    alt: `${competition.name} table. ${shown.map((r) => `${r.position}. ${r.team.name} ${r.points} points`).join('; ')}.`,
  };
}

/* ------------------------------------------------------------------ */
/* 3. what is next                                                    */
/* ------------------------------------------------------------------ */

const fixtureCss = `
  .fixtures { display: flex; flex-direction: column; }
  .fixture {
    display: grid;
    grid-template-columns: 190px 1fr;
    gap: 28px;
    align-items: start;
    padding: 30px 0;
    border-bottom: 1px solid ${C.rule};
  }
  .fixture:first-child { border-top: 1px solid ${C.rule}; }
  .when { font-family: "Inter", sans-serif; }
  .when .day {
    display: block;
    font-weight: 700;
    font-size: 20px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: ${C.red};
  }
  .when .time {
    display: block;
    padding-top: 6px;
    font-weight: 600;
    font-size: 30px;
    color: ${C.ink2};
    font-variant-numeric: tabular-nums;
  }
  .who { font-family: "Gelasio", Georgia, serif; }
  .who .teams {
    font-size: 46px;
    line-height: 1.12;
    letter-spacing: -0.005em;
    color: ${C.ink};
  }
  .who .comp {
    padding-top: 8px;
    font-family: "Inter", sans-serif;
    font-weight: 500;
    font-size: 21px;
    letter-spacing: 0.05em;
    color: ${C.ink3};
  }
`;

function fixtureCard({ competition, matches }) {
  const size = SIZE.square;
  const body = `
    <style>${fixtureCss}</style>
    <div class="fixtures">
      ${matches
        .map((m) => {
          const when = kickoffLabel(m.kickoff);
          return `
      <div class="fixture">
        <div class="when"><span class="day">${esc(when.day)}</span><span class="time">${esc(when.time)}</span></div>
        <div class="who">
          <div class="teams">${esc(m.home.name)} v ${esc(m.away.name)}</div>
          <div class="comp">${[m.competition.name !== competition.name ? m.competition.name : '', m.venue || ''].filter(Boolean).map(esc).join(' &middot; ')}</div>
        </div>
      </div>`;
        })
        .join('')}
    </div>`;

  const first = matches[0];
  const when = kickoffLabel(first.kickoff);
  const caption = [
    `Next up: ${first.home.name} v ${first.away.name}, ${when.stamp}.`,
    matches.length > 1 ? `Also ahead: ${matches.slice(1).map((m) => `${m.home.name} v ${m.away.name}`).join('; ')}.` : '',
    `Kick-offs in IST. Full fixture list at ${SITE_URL.replace(/^https?:\/\//, '')} - link in bio.`,
    hash(competition.code),
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    type: 'fixture',
    key: `fixture:${first.nativeId}`,
    slug: `fixture-${slugify(first.home.shortName || first.home.name)}-${slugify(first.away.shortName || first.away.name)}-${first.nativeId}`,
    size,
    html: page({
      ...size,
      kicker: 'Next up',
      kickerRight: competition.name,
      body,
      footLeft: 'Kick-offs in IST. Fixtures: ESPN',
    }),
    caption,
    alt: `Upcoming fixtures: ${matches.map((m) => `${m.home.name} versus ${m.away.name}, ${kickoffLabel(m.kickoff).stamp}`).join('; ')}.`,
  };
}

/* ------------------------------------------------------------------ */
/* 4. a headline in Pitchside's own words                             */
/* ------------------------------------------------------------------ */

const headlineCss = `
  .headline { display: flex; flex-direction: column; height: 100%; padding-top: 64px; }
  .headline .label {
    font-family: "Inter", sans-serif;
    font-weight: 700;
    font-size: 21px;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: ${C.red};
    padding-bottom: 26px;
  }
  .headline h1 {
    font-family: "Gelasio", Georgia, serif;
    font-weight: 600;
    font-size: 92px;
    line-height: 1.03;
    letter-spacing: -0.02em;
    color: ${C.ink};
  }
  .headline h1.long { font-size: 78px; }
  .headline h1.very-long { font-size: 66px; }
  .headline .standfirst {
    padding-top: 30px;
    font-family: "Gelasio", Georgia, serif;
    font-size: 36px;
    line-height: 1.36;
    color: ${C.ink2};
    max-width: 900px;
  }
  .headline .byline {
    display: flex;
    align-items: baseline;
    gap: 14px;
    padding-top: 40px;
    border-top: 1px solid ${C.rule};
    margin-top: 40px;
    font-family: "Inter", sans-serif;
    font-weight: 600;
    font-size: 22px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${C.ink3};
  }
  .headline .byline strong { color: ${C.ink}; font-weight: 700; }
  .headline .tail {
    margin-top: auto;
    padding-top: 30px;
    border-top: 3px solid ${C.ink};
    font-family: "Inter", sans-serif;
    font-weight: 700;
    font-size: 26px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: ${C.red};
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 20px;
  }
  .headline .tail span:last-child { color: ${C.ink3}; font-weight: 600; letter-spacing: 0.1em; }
`;

function headlineCard(article) {
  const size = SIZE.portrait;
  const title = String(article.title || '');
  const long = title.length > 58 ? ' very-long' : title.length > 38 ? ' long' : '';

  const body = `
    <style>${headlineCss}</style>
    <div class="headline">
      <div class="label">${esc(article.category || 'Pitchside')}</div>
      <h1 class="${long.trim()}">${esc(title)}</h1>
      ${article.excerpt ? `<p class="standfirst">${esc(article.excerpt)}</p>` : ''}
      <div class="byline"><span>Words</span><strong>${esc(article.author || 'Pitchside')}</strong></div>
      <div class="tail"><span>Full story</span><span>Link in bio</span></div>
    </div>`;

  const url = `${SITE_URL}/article.html?id=${encodeURIComponent(article.id)}`;
  const caption = [
    title,
    article.excerpt ? `${article.excerpt}` : '',
    `The full piece is on Pitchside - link in bio.`,
    hash(article.competition || 'default'),
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    type: 'headline',
    key: `headline:${article.id}`,
    slug: `headline-${slugify(article.id)}`,
    size,
    html: page({
      ...size,
      kicker: article.competition ? String(article.competition) : 'The paper',
      kickerRight: '',
      body,
      footLeft: 'Written for Pitchside',
    }),
    caption,
    alt: `${title}. ${article.excerpt || ''}`.trim(),
    url,
  };
}

/* ------------------------------------------------------------------ */

function slugify(value) {
  return String(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

module.exports = { scoreCard, tableCard, fixtureCard, headlineCard, SIZE, slugify };
