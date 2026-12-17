// Event point estimate - pure math, no DOM. Used by the Builder's Event Points
// panel (js/eventPage.js).
//
// Formula (community-derived, checked to the exact point against two in-game
// Spotlight multi results screens, 2026-11-23 - see PROJECT_STATUS "Event points"):
//   base   = 120 + ownScore/15000 [+ roomScore/divisor in multi]
//            divisor 60000 (Point Rally, Score Challenge) | 75000 (Spotlight)
//   EP     = ceil( ceil(base * (1 + earnedBonus)) * songLength * liveBoost * (2 if HoloPassport) )
//   badges = ceil(EP / 10)
// roomScore = the results screen's MULTI SCORE (all 5 players + Fever), so the
// multi rank thresholds below can be used directly as room scores.

import { NOTE_WEIGHTS_PERFECT_PLUS, SKILL_TREE_BONUS, chartScoreMultiplier } from './unitEngine.js';

export const EVENT_TYPES = {
  point_rally: { label: 'Point Rally', roomDivisor: 60000 },
  score_challenge: { label: 'Score Challenge', roomDivisor: 60000 },
  spotlight: { label: 'Spotlight', roomDivisor: 75000 },
};

/** Live Boost -> event point multiplier ("Rewards ×N"), MarathonLiveRewardUpStaminaEffect. */
export const LIVE_BOOST_MULTIPLIER = [8, 16, 24, 30, 37, 42, 46, 50, 53, 56];

/** Score rank thresholds from LiveScoreEvaluationRank (same groups for every song). */
export const MULTI_RANKS = [
  ['S', 5e6], ['S+1', 6e6], ['S+2', 7.5e6], ['S+3', 10e6], ['S+4', 12.5e6],
  ['S+5', 15e6], ['S+6', 17.5e6], ['S+7', 20e6], ['S+8', 22.5e6], ['S+9', 25e6],
];
export const SOLO_RANKS = [
  ['C', 150000], ['B', 300000], ['A', 600000], ['S', 1e6], ['S+1', 1.2e6], ['S+2', 1.5e6],
  ['S+3', 2e6], ['S+4', 2.5e6], ['S+5', 3e6], ['S+6', 3.5e6], ['S+7', 4e6], ['S+8', 4.5e6], ['S+9', 5e6],
];

export function rankFor(score, ranks) {
  let label = ranks === MULTI_RANKS ? 'below S' : 'D';
  for (const [name, from] of ranks) if (score >= from) label = name;
  return label;
}

/** Bloom bonus (percent) by rarity and Bloom level 1-5 (Bloom 0 = 0), from the in-game table. */
export const BLOOM_BONUS = {
  3: [0, 1, 1, 2, 2, 3],
  4: [0, 6, 7, 8, 9, 10],
  5: [0, 15, 18, 22, 26, 30],
};

export function rarityOf(card) {
  const m = /RARITY_(\d)/.exec(card?.rarity || '');
  return m ? Number(m[1]) : 0;
}

/**
 * One unit card's event bonus (percent). Member and holomem bonuses are PER
 * CARD (confirmed in-game): a banner card adds memberBonus, a card of a bonus
 * holomem adds holomemBonus, and a bonus holomem's own banner card gets both.
 * holomemIds: Spotlight = the chapter being played; Point Rally / Score
 * Challenge = every banner card's holomem.
 */
export function cardEventBonus(card, bloom, event, holomemIds) {
  const rarity = rarityOf(card);
  const bloomPct = BLOOM_BONUS[rarity]?.[Math.max(0, Math.min(5, bloom || 0))] ?? 0;
  const memberPct = event && (event.bannerCards || []).includes(card?.cardId) ? event.memberBonusPercent || 0 : 0;
  const holomemPct = event && (holomemIds || []).includes(card?.characterId) ? event.holomemBonusPercent || 0 : 0;
  return { bloomPct, memberPct, holomemPct, total: bloomPct + memberPct + holomemPct };
}

/** Song-length bonus (percent). Highlight replaces it with a fixed value. */
export const HIGHLIGHT_BONUS = (boosts) => (boosts <= 1 ? 54 : boosts <= 3 ? 50 : 42);
export const LENGTH_COEFFICIENT_PERCENT = 0.526; // user testing: 0.5253% < x < 0.52632%
export function songLengthBonusPercent(playingSeconds, boosts, highlight) {
  if (highlight) return HIGHLIGHT_BONUS(boosts);
  const m = boosts <= 1 ? 1.3 : boosts <= 3 ? 1.2 : 1.0;
  const raw = (playingSeconds - 90) * LENGTH_COEFFICIENT_PERCENT * m;
  return raw <= 0 ? 0 : Math.ceil(raw - 1e-9);
}

/**
 * @param {{ownScore:number, roomScore?:number, multi:boolean, eventType:string,
 *          earnedBonusPercent:number, songLengthPercent:number, boosts:number, passport:boolean}} p
 */
export function eventPoints(p) {
  const divisor = EVENT_TYPES[p.eventType]?.roomDivisor ?? 60000;
  const base = 120 + p.ownScore / 15000 + (p.multi ? (p.roomScore || 0) / divisor : 0);
  const boosted = Math.ceil(base * (1 + p.earnedBonusPercent / 100) - 1e-9);
  const mult = (1 + p.songLengthPercent / 100) * LIVE_BOOST_MULTIPLIER[Math.max(1, Math.min(10, p.boosts)) - 1] * (p.passport ? 2 : 1);
  const points = Math.ceil(boosted * mult - 1e-6);
  return { base, points, badges: Math.ceil(points / 10 - 1e-9) };
}

/**
 * Auto Live score from the same inputs as computeScoreTimeline: every tap,
 * flick and hold start/end scores 800 (the AUTO judgement), ticks score 100,
 * and there is no combo bonus. Skill timeline as in the Max score (best case) unless the caller passes
 * an expected-value timeline (Challenge Live). skillTreeBonus: Yellow as a fraction, default 10%.
 */
const AUTO_WEIGHT = { T: 800, F: 800, LS: 800, LE: 800, LFE: 800, LR: 100, LC: 100 };
export function autoScore(
  timeline,
  noteDensityEntries,
  deckPower,
  liveScoreCoefficientPermil,
  difficultyLevel,
  totalChartWeight,
  skillTreeBonus = SKILL_TREE_BONUS,
  scoreCoefficientPermyriad = 10000 // the chart's own multiplier (client 1.3.0), see unitEngine chartScoreMultiplier
) {
  const musicCoefficient = 1 + (liveScoreCoefficientPermil / 1000) * (difficultyLevel - 5);
  const chartK = chartScoreMultiplier(scoreCoefficientPermyriad);
  const baseFactor = totalChartWeight > 0 ? (deckPower * 2.3 * musicCoefficient) / totalChartWeight : 0;
  let total = 0;
  for (const point of timeline) {
    const entry = noteDensityEntries[point.t];
    if (!entry || !entry[0] || !entry[1]) continue;
    const skill = (point.maxBonus || 0) / 100;
    for (const [code, count] of Object.entries(entry[1])) {
      const key = code.endsWith('!') ? code.slice(0, -1) : code;
      const w = AUTO_WEIGHT[key] ?? (NOTE_WEIGHTS_PERFECT_PLUS[key] ? 800 : 0);
      total += Math.ceil(baseFactor * w * (1 + skill) * (1 + skillTreeBonus) * chartK) * count;
    }
  }
  return total;
}

/** The event running on `today` (YYYY-MM-DD): both dates known and today inside them; latest
 *  start wins if two overlap. Past (and undated) events are never shown. */
export function pickCurrentEvent(eventsData, today) {
  const live = (eventsData?.events || [])
    .filter((e) => e.start && e.end && e.start <= today && today <= e.end)
    .sort((a, b) => b.start.localeCompare(a.start));
  return live[0] || null;
}

/** Events a player can pick in the panel on `today`: every running event (latest start first),
 *  then every announced upcoming one (both dates known, start after today; soonest first), so a
 *  team can be tested before the event opens. Each entry is `{event, status: 'live'|'upcoming'}`.
 *  Past and undated events are never offered. */
export function selectableEvents(eventsData, today) {
  const dated = (eventsData?.events || []).filter((e) => e.start && e.end);
  const live = dated.filter((e) => e.start <= today && today <= e.end).sort((a, b) => b.start.localeCompare(a.start));
  const upcoming = dated.filter((e) => e.start > today).sort((a, b) => a.start.localeCompare(b.start));
  return [...live.map((event) => ({ event, status: 'live' })), ...upcoming.map((event) => ({ event, status: 'upcoming' }))];
}

// ---------------------------------------------------------------------------
// Event clock and Live Boosts until the end (2026-11-28).
//
// Live Boosts recover naturally 1 every 45 minutes while fewer than 10 are held
// (Setting.json liveRewardUpStaminaRecoveryMinutes = 45, liveRewardUpStaminaMax = 10;
// items / Red Diamonds can push the count past 10, up to 99 = ...OverflowMax).
// Events close at 19:00 SGT on their end date (Condition cd-event_end-<event>:
// relay-004 endTime 2026-11-30 18:59:59, normal-010 startTime 2026-12-10 19:00:00).

export const LIVE_BOOST_RECOVERY_MINUTES = 45;
export const LIVE_BOOST_NATURAL_MAX = 10;
export const LIVE_BOOST_HELD_MAX = 99;
const BOOST_PERIOD_MS = LIVE_BOOST_RECOVERY_MINUTES * 60000;

/** The moment the event closes in-game (ms since epoch): `endAt` (ISO, from
 *  tools/extract_events.py) or the end date at 19:00 SGT, which every event so far has used.
 *  For Point Rally this is when the exchange closes, which can be days after the ranking
 *  ends (see eventEndMs). null when the end is unknown. */
export function eventCloseMs(event) {
  const t = event?.endAt ? Date.parse(event.endAt) : NaN;
  if (!Number.isNaN(t)) return t;
  return event?.end ? Date.parse(`${event.end}T19:00:00+08:00`) : null;
}

/** The moment event points stop counting for the ranking: `rankingEndAt` when set, else the
 *  close (eventCloseMs). The ranking end is NOT in the game data (server-side): Joyful Twinkle
 *  Night's data only closes it on 10 Dec, while the in-game screen says ranking runs until
 *  4 Dec 18:59 SGT (user, 2026-11-28) - the remaining days are for the exchange. So
 *  rankingEndAt is entered by hand in events.json from the in-game event screen. The countdown,
 *  Live Boost count and "By event end" / target columns all use this moment. */
export function eventEndMs(event) {
  const t = event?.rankingEndAt ? Date.parse(event.rankingEndAt) : NaN;
  return Number.isNaN(t) ? eventCloseMs(event) : t;
}

/** "51h 24m 10s" (hours not wrapped into days, as asked). */
export function formatCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s % 60).padStart(2, '0')}s`;
}

/**
 * Live Boosts a player can still spend before the event closes: the ones held at `heldAtMs`
 * plus every natural recovery that lands early enough to start (and finish) one more live.
 * Assumes the player keeps spending, so the bar never sits full at 10 (a full bar stops
 * recovering - sleeping through 8 hours loses ~1 boost).
 * @param {{held:number, heldAtMs:number, nextInMinutes?:number|null, endMs:number, lastLiveMs?:number}} p
 *   nextInMinutes: the in-game timer to the next boost (0-45; default 45 = worst case).
 *   lastLiveMs: time one live takes - a boost recovering later than end - lastLiveMs can't be used.
 */
export function liveBoostsUntilEnd({ held, heldAtMs, nextInMinutes, endMs, lastLiveMs = 0 }) {
  const h = Math.max(0, Math.min(LIVE_BOOST_HELD_MAX, Math.floor(held || 0)));
  const next = nextInMinutes == null || Number.isNaN(nextInMinutes) ? LIVE_BOOST_RECOVERY_MINUTES : Math.max(0, Math.min(LIVE_BOOST_RECOVERY_MINUTES, nextInMinutes));
  const cutoff = endMs - lastLiveMs;
  const first = heldAtMs + next * 60000;
  const recoveries = cutoff >= first ? 1 + Math.floor((cutoff - first) / BOOST_PERIOD_MS) : 0;
  return { held: h, recoveries, total: h + recoveries };
}

/**
 * Event points from spending `totalBoosts` at `boostsPerLive` each: full lives, plus one live
 * with the leftover boosts. pointsFor(b) = event points of one live using b boosts (the
 * song-length bonus and Rewards ×N both depend on b, so the leftover live is priced on its own).
 */
export function pointsFromBoosts(totalBoosts, boostsPerLive, pointsFor) {
  const b = Math.max(1, Math.min(10, Math.floor(boostsPerLive) || 1));
  const total = Math.max(0, Math.floor(totalBoosts) || 0);
  const lives = Math.floor(total / b);
  const rest = total % b;
  return { lives, rest, points: lives * pointsFor(b) + (rest ? pointsFor(rest) : 0) };
}

/**
 * Extra Live Boosts (beyond `availableBoosts`) needed so that pointsSoFar + the points from
 * spending all boosts reaches `target`, spending `boostsPerLive` per live (leftover live priced
 * on its own, as pointsFromBoosts). 0 when already on track; null when it can't be reached
 * (pointsFor returns nothing positive). Points grow with every extra boost, so binary search.
 */
export function extraBoostsForTarget(target, pointsSoFar, availableBoosts, boostsPerLive, pointsFor) {
  const reach = (n) => pointsSoFar + pointsFromBoosts(n, boostsPerLive, pointsFor).points >= target;
  const have = Math.max(0, Math.floor(availableBoosts) || 0);
  if (reach(have)) return 0;
  if (!(pointsFor(1) > 0)) return null;
  let lo = have; // not enough
  let hi = have + 1;
  while (!reach(hi)) {
    lo = hi;
    hi = have + (hi - have) * 2;
    if (hi > 1e7) return null;
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (reach(mid)) hi = mid;
    else lo = mid;
  }
  return hi - have;
}

// ---------------------------------------------------------------------------
// Event exchange (2026-11-30). data/event_exchange.json: items, tiers and purchase limits from
// the game data; costs / quantities from in-game screenshots (not in the data). Paid in Event
// Badges - each live gives ceil(event points / 10), so badges × 10 event points is always
// enough (the per-live rounding up only ever adds badges).

/** The exchange template that lists `eventId`, or null. */
export function exchangeTemplateFor(exchangeData, eventId) {
  return exchangeData?.templates?.find((t) => t.events?.includes(eventId)) || null;
}

/** Badges to buy out every limited item in the groups not in `skipGroups`. Unlimited items
 *  (limit null) are leftover sinks and never counted. Spotlight templates mark the items of each
 *  chapter holomem's own booth with booth: 'chapter' (Event Memory, Hexa); those are bought with
 *  that holomem's badges and repeat for every chapter, so they count `chapters` times.
 *  Returns {badges, byGroup: Map, perChapter} - perChapter = ticked chapter-booth badges for ONE
 *  holomem (0 for single-booth events). */
export function exchangeBadges(template, skipGroups = [], chapters = 1) {
  const skip = new Set(skipGroups);
  const byGroup = new Map();
  let badges = 0;
  let perChapter = 0;
  for (const it of template?.items || []) {
    if (it.limit == null) continue;
    const one = it.cost * it.limit;
    const cost = it.booth === 'chapter' ? one * chapters : one;
    byGroup.set(it.group, (byGroup.get(it.group) || 0) + cost);
    if (!skip.has(it.group)) {
      badges += cost;
      if (it.booth === 'chapter') perChapter += one;
    }
  }
  return { badges, byGroup, perChapter };
}
