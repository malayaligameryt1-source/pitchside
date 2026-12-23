'use strict';

/**
 * Adds the demo stories to data/news.json.
 * Run: node tools/seed-news.js
 *
 * Keeps whatever is already in the file and adds the ones below if their id is
 * missing, so running it twice does not duplicate anything. Publish dates are
 * slid to the build day.
 */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'news.json');
const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const NOW = new Date();
function ago(hours) {
  const d = new Date(NOW.getTime() - hours * 3600 * 1000);
  return d.toISOString();
}

const NEW = [
  {
    id: 'kochi-sixty-thousand',
    slug: 'kerala-blasters-kochi-crowd',
    title: 'Sixty thousand seats and a team built to fill them',
    excerpt:
      'Kerala Blasters have the loudest ground in the ISL and one of the youngest squads. The next step is not another signing, it is a way of playing that survives a bad month.',
    category: 'analysis',
    competition: 'ISL',
    author: 'Sooraj',
    publishedAt: ago(3),
    readMinutes: 5,
    featured: false,
    cover: 'cover-5',
    tags: ['Kerala Blasters', 'ISL', 'Kochi'],
    sample: true,
    body: [
      'A full Jawaharlal Nehru Stadium in Kochi does something to a football match that no tactical board can draw. The noise arrives in waves, it changes when the ball goes backwards, and it makes a goalless first half feel like an event. Very few clubs in Asia have that. Fewer still have worked out what to do with it.',
      'The temptation with a crowd like that is to buy a name. A crowd of sixty thousand will forgive a lot for a famous forward, and the signing gets more attention than a defensive midfielder who quietly fixes the shape. But the teams that have gone deepest in the ISL in the last three seasons are not the ones with the biggest names. They are the ones whose eleventh and twelfth players do the same job as the first.',
      'The other thing a big ground does is compress the pitch. Teams arrive, sit deep, and dare you to break them down in front of your own noise. That is a specific problem, and it needs a specific answer: width that stretches a back five, a midfielder who can shoot from the edge of the box, and patience that does not turn into panic at 70 minutes.',
      'None of that is solved in a transfer window. It is solved in training, over a season, by picking a way of playing and refusing to abandon it after a 1-0 defeat in Goa. The crowd will stay. The question is whether the football gives them something to be loud about in February, not just in October.',
    ],
  },
  {
    id: 'atalanta-press-milan',
    slug: 'atalanta-press-milan-analysis',
    title: 'The press that broke Milan, and why it keeps working',
    excerpt:
      'Atalanta did not press harder than Milan expected. They pressed in a shape Milan could not pass out of, and the game was decided in the first twenty minutes.',
    category: 'analysis',
    competition: 'SA',
    author: 'Sooraj',
    publishedAt: ago(9),
    readMinutes: 4,
    featured: false,
    cover: 'cover-3',
    tags: ['Atalanta', 'Serie A', 'Tactics'],
    sample: true,
    body: [
      'There is a difference between pressing a lot and pressing well, and Atalanta spent the first twenty minutes demonstrating it. They did not chase the ball. They closed the two passing lanes into midfield and let the centre-backs have it, which is the opposite of what a crowd expects from a high press.',
      'The effect is psychological as much as tactical. A defender with the ball and no forward pass starts to look for a long one, and a long one against a back three that has pushed up is a 50-50 in a bad area. Milan took that option eleven times in the first half. They won the ball back twice.',
      'What makes it repeatable is that it does not depend on running. It depends on three players standing in the right places and a fourth, the striker, curving his run to cut the return pass. That is coachable, and it survives tired legs in the seventieth minute, which is where most pressing systems fall apart.',
      'The counter is obvious and difficult: a goalkeeper who is comfortable stepping into midfield to make it a back four, and a full-back who inverts to give the centre-back an angle. Milan did neither until half time. By then the game had a shape it never lost.',
    ],
  },
  {
    id: 'league-phase-eight-points',
    slug: 'champions-league-league-phase-points',
    title: 'Eight points, three games left: what the league phase actually needs',
    excerpt:
      'The new format rewards a fast start more than a strong finish. With three rounds to play, the table is already splitting into three distinct races.',
    category: 'analysis',
    competition: 'CL',
    author: 'Sooraj',
    publishedAt: ago(20),
    readMinutes: 5,
    featured: false,
    cover: 'cover-4',
    tags: ['Champions League', 'Format'],
    sample: true,
    body: [
      'The league phase was sold as a way to make every game matter, and with three rounds left it has done something slightly different: it has made every goal difference matter. Two teams on the same points can be six places apart, and six places is the difference between a direct place in the last sixteen and an extra two-legged tie in February.',
      'The practical arithmetic is simple. Ten points has been enough for the top eight in both seasons so far. Eight points has been enough for the playoff places, but not comfortably, and seven has been a coin toss decided by goal difference and the results of teams you have never played.',
      'That changes how a manager should treat a game he is losing 1-0 away in the eightieth minute. Under the old format, the tie was already decided and the margin was cosmetic. Here, a second goal conceded can be the difference between finishing seventh and tenth, and tenth means two more matches in a month that already has too many.',
      'Watch the last round, then. The teams with nothing to play for will be the ones already safe, and they will be playing teams who need a win and a favour. That is the closest thing European football has to the last day of a domestic season, except it happens three times, in three different countries, at once.',
    ],
  },
  {
    id: 'la-liga-three-problems',
    slug: 'la-liga-january-three-problems',
    title: 'Three clubs, three different January problems',
    excerpt:
      'One needs a defender, one needs to sell, one needs a striker who will accept twelve starts. La Liga\u2019s winter market is a test of honesty more than money.',
    category: 'transfer',
    competition: 'PD',
    author: 'Sooraj',
    publishedAt: ago(30),
    readMinutes: 4,
    featured: false,
    cover: 'cover-1',
    tags: ['La Liga', 'Transfers', 'January'],
    sample: true,
    body: [
      'Every January window has the same three customers: the club that is one injury from a crisis, the club that has to balance its books before June, and the club that has decided its season is going badly enough to gamble. La Liga has one of each this year, and their problems do not overlap at all.',
      'The first needs a centre-back, and needs one badly. The market for a good centre-back in January is the worst market in football: nobody sells one mid-season unless he is unhappy, injured, or out of contract in June. The realistic options are a loan with an obligation, or a 32-year-old who has not played since October.',
      'The second needs to sell, which means it will accept a fee below its own valuation and dress it up as a project decision. This is where a well-run club can do its best business of the year: a good player, slightly cheaper than he should be, because someone else\u2019s accountant is in a hurry.',
      'The third needs a striker, and will probably overpay. The striker it should sign is the one who will accept twelve starts and score six goals, not the one who scored eighteen last season in a different system. That player costs less, complains less, and is available in January, because his club has three forwards and he is the third.',
    ],
  },
  {
    id: 'fifty-one-money',
    slug: 'bundesliga-50-1-money',
    title: 'The 50+1 rule is holding, and the money is arriving anyway',
    excerpt:
      'German clubs still cannot be bought outright. That has not stopped the league from becoming one of the most commercially aggressive in Europe, in a quieter way.',
    category: 'news',
    competition: 'BL1',
    author: 'Sooraj',
    publishedAt: ago(44),
    readMinutes: 5,
    featured: false,
    cover: 'cover-6',
    tags: ['Bundesliga', 'Finance'],
    sample: true,
    body: [
      'The 50+1 rule is usually described as a wall. In practice it is a filter, and filters change behaviour rather than stopping it. German clubs cannot sell control, so they sell everything else: naming rights, shirt sponsors, a share of the stadium, a stake in the media company that is not the club.',
      'The result is a league that looks old-fashioned and is quietly one of the best monetised in Europe. Ticket prices are still low, standing terraces still exist, and the broadcast money is still shared more evenly than in England. None of that happened by accident; it is what you get when the people who own the club are also the people who buy the tickets.',
      'The tension is at the top. Bayern and, until recently, Dortmund have a commercial reach the rest cannot match, and the gap in wage bill is wider than the gap in the table suggests. Every proposal to loosen the rule has come from a club that believes it could spend its way into that group.',
      'For a neutral the arrangement is worth defending, not because it is fair, but because it produces something no other league produces: a top division where a promoted club can keep its identity for twenty years. That is worth more than the extra television money it costs.',
    ],
  },
  {
    id: 'fourth-official',
    slug: 'what-fourth-official-does',
    title: 'Ninety minutes with the fourth official',
    excerpt:
      'The least visible person on a matchday does more than hold up a board. A look at the job that decides how much football actually gets played.',
    category: 'news',
    competition: 'PL',
    author: 'Sooraj',
    publishedAt: ago(52),
    readMinutes: 4,
    featured: false,
    cover: 'cover-2',
    tags: ['Refereeing', 'Premier League'],
    sample: true,
    body: [
      'The fourth official is the only match official the crowd can hear, and the only one whose job is mostly administrative. He manages the technical areas, checks the studs and the jewellery, keeps the two benches apart, and decides, in consultation with the referee, how much of the eight added minutes is actually played.',
      'That last part is the job nobody notices. Added time is not a fixed number; it is a running account of substitutions, injuries, celebrations and time-wasting, and the fourth official is the person keeping it. In a match with six substitutions and a long stoppage, he is the reason the board says seven and not four.',
      'He is also the referee\u2019s second pair of eyes on the bench. A manager who has spent forty minutes complaining to him is a manager who has not spent those forty minutes in the referee\u2019s face, and that is deliberate. The technical area exists to absorb pressure that would otherwise land on the pitch.',
      'It is not a glamorous job, and it is not supposed to be. But when a game ends at 96 minutes and 40 seconds and nobody can quite explain where the time came from, the answer is usually a man with a watch, a board, and a very good memory for what happened in the 78th minute.',
    ],
  },
];

const have = new Set(data.articles.map((a) => a.id));
let added = 0;
for (const a of NEW) {
  if (!have.has(a.id)) {
    data.articles.push(a);
    added += 1;
  }
}
data.articles.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
console.log(`news.json: ${data.articles.length} articles (${added} added)`);
