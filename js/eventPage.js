// Event Points panel (Builder, under the score cards). UI only - the math is in
// js/eventCalc.js. The current event comes from data/events.json, which the
// maintainer updates each event (the game data has no event setup; it's sent
// by the server). Player settings are kept in localStorage.

import {
  EVENT_TYPES,
  LIVE_BOOST_MULTIPLIER,
  MULTI_RANKS,
  SOLO_RANKS,
  rankFor,
  cardEventBonus,
  songLengthBonusPercent,
  eventPoints,
  selectableEvents,
  eventEndMs,
  eventCloseMs,
  formatCountdown,
  liveBoostsUntilEnd,
  pointsFromBoosts,
  extraBoostsForTarget,
  exchangeTemplateFor,
  exchangeBadges,
  LIVE_BOOST_RECOVERY_MINUTES,
  LIVE_BOOST_HELD_MAX,
} from './eventCalc.js';

const STORAGE_KEY = 'hoshidori_event_v1';
// held / heldAt / nextIn: Live Boosts the player had at heldAt (ms) and the in-game timer to the
// next one then (minutes) - account-wide. soFar / target: event points already earned / aimed for, per event id.
// exchangeSkip: exchange groups the player doesn't want, per event id; exchangeOpen: planner expanded.
const DEFAULTS = { multi: true, boosts: 1, passport: false, highlight: false, source: 'auto', customScore: '', holomemId: null, eventId: null, held: '', heldAt: null, nextIn: '', soFar: {}, target: {}, exchangeSkip: {}, exchangeOpen: false };

let eventsPromise = null;
let eventsData = null;
let exchangeData = null; // data/event_exchange.json - optional, the planner hides without it
const fetchJson = (url) =>
  fetch(url)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
function loadEvents() {
  if (!eventsPromise) {
    eventsPromise = Promise.all([fetchJson('data/events.json'), fetchJson('data/event_exchange.json')]).then(([d, x]) => {
      exchangeData = x || { templates: [] };
      return (eventsData = d || { events: [] });
    });
  }
  return eventsPromise;
}

function readSettings() {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}) };
  } catch {
    return { ...DEFAULTS };
  }
}
function saveSettings(s) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable - settings just won't persist */
  }
}

const fmt = (n) => Math.round(n).toLocaleString();
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// One ticker for the whole page: refreshes every countdown each second, and re-renders the panel
// when a Live Boost recovery lands (or the event closes) so the boost count and the
// "By event end" column stay current.
let ticker = null;
let lastPanel = null; // {container, ctx}
function tick() {
  const now = Date.now();
  const els = document.querySelectorAll('.ev-countdown[data-end]');
  if (!els.length) {
    clearInterval(ticker);
    ticker = null;
    return;
  }
  els.forEach((el) => {
    const left = Number(el.dataset.end) - now;
    el.textContent = left > 0 ? formatCountdown(left) : el.dataset.endedText || 'Event has ended';
    el.classList.toggle('ended', left <= 0);
  });
  const panel = lastPanel?.container;
  const sig = panel?.querySelector('[data-boost-sig]')?.dataset.boostSig;
  if (panel?.isConnected && sig && sig !== boostSignature(lastPanel.event, now)) renderEventPanel(panel, lastPanel.ctx);
}
function startTicker() {
  if (!ticker) ticker = setInterval(tick, 1000);
}

/** Live Boost state for an event at `now` (null when the event has no known end). */
function boostState(event, s, song, now) {
  const endMs = eventEndMs(event);
  if (endMs == null) return null;
  const held = Number(s.held) || 0;
  const heldAtMs = Number(s.heldAt) || now;
  const nextIn = s.nextIn === '' || s.nextIn == null ? null : Number(s.nextIn);
  const lastLiveMs = ((song?.playingSeconds || 0) + 30) * 1000; // the live must finish before the close
  return { endMs, ...liveBoostsUntilEnd({ held, heldAtMs, nextInMinutes: nextIn, endMs, lastLiveMs }) };
}
function boostSignature(event, now) {
  const b = lastPanel ? boostState(event, readSettings(), lastPanel.ctx.song, now) : null;
  return b ? `${b.total}|${b.endMs > now ? 1 : 0}` : '';
}

// Times are shown as the last minute before the close (e.g. 18:59), the way the game words them.
const timeFmt = (ms) =>
  new Date(ms - 60000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * The event the Event Points panel is showing (the player's pick, else the first running /
 * upcoming one) - shared with the Builder's "Event Holomems" picker filter so both always
 * agree. Returns null until data/events.json has loaded (call loadEvents() and retry) or when
 * no event is running or announced. {event, status, holomemIds, bannerCards, songIds,
 * highlightHolomemIds}; holomemIds = every event holomem (all Spotlight chapters, or every banner
 * card holomem otherwise); songIds = the event's own songs; highlightHolomemIds = whose songs
 * Highlight can pick (the panel's chosen Spotlight chapter, else every event holomem).
 */
/** Shows the multi-live board-node bug notice in the panel (see multiBugNote in renderEventPanel).
 *  Off since 2026-12-06: the game fixed the bug (owner). */
const MULTI_NODE_BUG_NOTICE = false;

export function currentPanelEvent() {
  if (!eventsData) return null;
  const choices = selectableEvents(eventsData, todayIso());
  if (!choices.length) return null;
  const s = readSettings();
  const chosen = choices.find((c) => c.event.id === s.eventId) || choices[0];
  // Highlight holomems = the panel's bonusHolomems: the picked Spotlight chapter's holomem (default
  // the last chapter), or every event holomem for Point Rally / Score Challenge.
  const holomems = chosen.event.holomems || [];
  const isSpotlight = chosen.event.type === 'spotlight';
  const chapterHolomem = holomems.includes(s.holomemId) ? s.holomemId : holomems[holomems.length - 1] || null;
  return {
    ...chosen,
    holomemIds: holomems,
    bannerCards: chosen.event.bannerCards || [],
    songIds: chosen.event.songIds || [], // the event's own songs (song picker's Event filter)
    highlightHolomemIds: isSpotlight ? (chapterHolomem ? [chapterHolomem] : []) : holomems,
  };
}
export { loadEvents };

/**
 * @param {HTMLElement} container - emptied and filled
 * @param {{unit:{card:object,bloom:number}[], song:object, maxScore:number, autoScore:number|null,
 *          characterName:(id:string)=>string}} ctx
 */
export function renderEventPanel(container, ctx) {
  if (!eventsData) {
    container.innerHTML = '<div class="panel-label">Event Points</div><div class="estimate-note">Loading event…</div>';
    loadEvents().then(() => container.isConnected && renderEventPanel(container, ctx));
    return;
  }

  const s = readSettings();
  const choices = selectableEvents(eventsData, todayIso());
  if (!choices.length) {
    container.innerHTML = `<div class="panel-label">Event Points</div>
      <div class="ev-none">No event is running or announced right now. The event points estimate will appear here once the next event is announced.</div>`;
    return;
  }
  const chosen = choices.find((c) => c.event.id === s.eventId) || choices[0];
  const event = chosen.event;
  const isUpcoming = chosen.status === 'upcoming';
  const isSpotlight = event?.type === 'spotlight';
  const holomems = event?.holomems || [];
  const holomemId = holomems.includes(s.holomemId) ? s.holomemId : holomems[holomems.length - 1] || null;
  const bonusHolomems = isSpotlight ? (holomemId ? [holomemId] : []) : holomems;
  const eventType = EVENT_TYPES[event.type] ? event.type : 'point_rally';

  const now = Date.now();
  lastPanel = { container, ctx, event };
  const bs = boostState(event, s, ctx.song, now);
  const ended = bs ? bs.endMs <= now : false;
  // Upcoming events: the game data has no start time, so recoveries can't be counted yet.
  const showBoosts = bs && !isUpcoming && !ended;
  const soFar = Number(s.soFar?.[event.id]) || 0;
  const target = Number(s.target?.[event.id]) || 0;
  // Target columns: running events compare against "By event end" (extra boosts beyond the ones
  // still coming); upcoming events have no boost count yet, so they show the boosts needed in total.
  const showTarget = target > 0 && !ended && !!bs;

  const rerender = (patch) => {
    saveSettings({ ...s, ...patch });
    renderEventPanel(container, ctx);
  };

  // --- bonus per card ---
  const perCard = ctx.unit.map((u) => ({ card: u.card, ...cardEventBonus(u.card, u.bloom, event, bonusHolomems) }));
  const earned = perCard.reduce((sum, c) => sum + c.total, 0);

  // --- own score ---
  const custom = Number(String(s.customScore).replace(/[^\d]/g, '')) || 0;
  const scores = { auto: ctx.autoScore, max: ctx.maxScore, custom };
  const source = s.source === 'custom' && !custom ? 'auto' : s.source === 'auto' && ctx.autoScore == null ? 'max' : s.source;
  const ownScore = scores[source] || 0;

  // --- song length / Highlight ---
  const boosts = Math.max(1, Math.min(10, Number(s.boosts) || 1));
  const lengthPct = songLengthBonusPercent(ctx.song.playingSeconds || 0, boosts, s.highlight);
  const songSingers = ctx.song.characterIds || [];
  const singsIt = !bonusHolomems.length || bonusHolomems.some((id) => songSingers.includes(id));

  const common = { ownScore, eventType, earnedBonusPercent: earned, songLengthPercent: lengthPct, boosts, passport: s.passport };

  // --- rows ---
  // "By event end": points so far + every remaining Live Boost spent at the chosen boosts per
  // live (the leftover live priced at its own boost count - its song-length bonus differs).
  const pointsFor = (extra) => (b) =>
    eventPoints({ ...common, ...extra, boosts: b, songLengthPercent: songLengthBonusPercent(ctx.song.playingSeconds || 0, b, s.highlight) }).points;
  const available = showBoosts ? bs.total : 0;
  const endCell = (extra) => {
    if (!showBoosts && !showTarget) return '';
    const pf = pointsFor(extra);
    const byEnd = soFar + pointsFromBoosts(available, boosts, pf).points;
    let html = showBoosts ? `<td class="n ev-end">${fmt(byEnd)}</td>` : '';
    if (showTarget) {
      const diff = byEnd - target;
      const extraBoosts = extraBoostsForTarget(target, soFar, available, boosts, pf);
      html += `<td class="n ${diff >= 0 ? 'ev-ahead' : 'ev-short'}">${diff >= 0 ? `+${fmt(diff)}` : `−${fmt(-diff)}`}</td>`;
      html += `<td class="n ${extraBoosts ? 'ev-short' : 'ev-ahead'}">${extraBoosts == null ? '—' : extraBoosts ? `${showBoosts ? '+' : ''}${fmt(extraBoosts)}` : '✓'}</td>`;
    }
    return html;
  };
  const row = (label, scoreShown, extra) => {
    const r = eventPoints({ ...common, ...extra });
    return `<tr><td>${label}</td><td class="n">${fmt(scoreShown)}</td><td class="n ev-pts">${fmt(r.points)}</td><td class="n">${fmt(r.badges)}</td><td class="n">${fmt(r.points / boosts)}</td>${endCell(extra)}</tr>`;
  };
  const rowsHtml = s.multi
    ? MULTI_RANKS.map(([name, room]) => row(name, room, { multi: true, roomScore: room })).join('')
    : row(rankFor(ownScore, SOLO_RANKS), ownScore, { multi: false });

  // --- time left + Live Boosts block ---
  const plan = showBoosts ? pointsFromBoosts(bs.total, boosts, () => 0) : null;
  // Point Rally: the ranking can end days before the event closes (exchange stays open).
  const closeMs = eventCloseMs(event);
  const hasRankingEnd = bs && closeMs != null && closeMs > bs.endMs;
  const endedText = hasRankingEnd ? 'Ranking has ended' : 'Event has ended';
  const clockHtml = bs
    ? `<div class="ev-clock"><span class="ev-clock-label">${ended ? '' : hasRankingEnd ? 'Ranking ends in' : 'Ends in'}</span><span class="ev-countdown${ended ? ' ended' : ''}" data-end="${bs.endMs}" data-ended-text="${endedText}">${ended ? endedText : formatCountdown(bs.endMs - now)}</span><span class="ev-clock-at">until ${esc(timeFmt(bs.endMs))}${
        hasRankingEnd ? ` · exchange open until ${esc(timeFmt(closeMs))}` : ''
      }</span></div>`
    : '';
  const heldAtNote = s.heldAt && s.held !== '' ? ` <span class="ev-dim">(entered ${esc(new Date(Number(s.heldAt)).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }))})</span>` : '';
  const boostsHtml = !bs || ended
    ? ''
    : `<div class="ev-boostplan" data-boost-sig="${showBoosts ? `${bs.total}|1` : ''}">
        <div class="ev-boostplan-inputs">
          <label class="ev-field">Live Boosts you hold now <input class="mini-input ev-held" inputmode="numeric" placeholder="0" value="${esc(s.held)}"></label>
          <label class="ev-field">Next boost in <input class="mini-input ev-nextin" inputmode="numeric" placeholder="${LIVE_BOOST_RECOVERY_MINUTES}" value="${esc(s.nextIn)}"> min</label>
          <label class="ev-field">Event points so far <input class="mini-input ev-sofar" inputmode="numeric" placeholder="0" value="${soFar ? soFar : ''}"></label>
          <label class="ev-field">Target event points <input class="mini-input ev-target" inputmode="numeric" placeholder="e.g. 5000000" value="${target ? target : ''}"></label>
        </div>
        ${
          showBoosts
            ? `<div class="ev-boostplan-total">Live Boosts until the end <b>${fmt(bs.total)}</b>
                 <span class="ev-dim">= ${fmt(bs.held)} held${heldAtNote} + ${fmt(bs.recoveries)} recoveries (1 every ${LIVE_BOOST_RECOVERY_MINUTES} min) · ${fmt(plan.lives)} live${plan.lives === 1 ? '' : 's'} of ${boosts}${plan.rest ? ` + 1 live of ${plan.rest}` : ''}</span></div>`
            : `<div class="ev-field-note">Live Boosts until the end show once the event starts.</div>`
        }
      </div>`;

  const cardRows = perCard
    .map((c) => {
      const parts = [];
      if (c.memberPct) parts.push(`Member +${c.memberPct}%`);
      if (c.holomemPct) parts.push(`holomem +${c.holomemPct}%`);
      parts.push(`Bloom +${c.bloomPct}%`);
      return `<div class="ev-card"><span class="ev-card-name">${esc(c.card?.shortName || c.card?.characterName || '?')}</span><span class="ev-card-parts">${parts.join(' · ')}</span><span class="ev-card-total">+${c.total}%</span></div>`;
    })
    .join('');

  const typeLabel = EVENT_TYPES[eventType]?.label || eventType;
  const dates = event?.start ? ` · ${esc(event.start)} – ${esc(event.end || '?')}` : '';
  const eventSelect =
    choices.length > 1
      ? `<label class="ev-field">Event <select class="ev-event-pick">${choices
          .map((c) => `<option value="${esc(c.event.id)}"${c === chosen ? ' selected' : ''}>${esc(c.event.name)} (${c.status === 'live' ? 'running now' : `starts ${esc(c.event.start)}`})</option>`)
          .join('')}</select></label>`
      : '';
  const upcomingNote = isUpcoming
    ? `<div class="ev-field-note">Upcoming event (starts ${esc(event.start)}) — test your team for it ahead of time.</div>`
    : '';
  // --- exchange planner: badges to buy out the chosen groups -> event-point target ---
  const exTemplate = exchangeTemplateFor(exchangeData, event.id);
  const exSkip = s.exchangeSkip?.[event.id] || [];
  const exChapters = Math.max(1, (event.chapters || []).length);
  const ex = exTemplate ? exchangeBadges(exTemplate, exSkip, exChapters) : null;
  const hasChapterBooths = !!exTemplate?.items.some((it) => it.booth === 'chapter');
  let exchangeHtml = '';
  if (ex) {
    const groupItems = (g) =>
      exTemplate.items
        .filter((it) => it.group === g && it.limit != null)
        .map((it) => `${esc(it.name)} ×${fmt(it.qty)} for ${fmt(it.cost)} (${fmt(it.limit)}×${it.booth === 'chapter' ? ` from each holomem’s booth, ${exChapters} holomems` : ''})`)
        .join(' · ');
    const rowsEx = [...ex.byGroup]
      .map(
        ([g, b]) =>
          `<tr><td><label class="ev-ex-pick"><input type="checkbox" class="ev-ex-group" data-group="${esc(g)}"${exSkip.includes(g) ? '' : ' checked'}> ${esc(g)}</label><div class="ev-ex-items">${groupItems(g)}</div></td><td class="n">${fmt(b)}</td></tr>`
      )
      .join('');
    const exTarget = ex.badges * 10;
    const earned = Math.ceil(soFar / 10);
    const sinks = exTemplate.items.filter((it) => it.limit == null).map((it) => `${esc(it.name.replace(/ \(tier \d\)/, ''))} ×${fmt(it.qty)} for ${fmt(it.cost)}`);
    const unverified = exTemplate.verifiedOn && exTemplate.verifiedOn !== event.id;
    exchangeHtml = `<details class="ev-exchange"${s.exchangeOpen ? ' open' : ''}>
      <summary>Exchange planner · <b>${fmt(ex.badges)}</b> Event Badges for what's ticked <span class="ev-dim">≈ ${fmt(exTarget)} event points</span></summary>
      <div class="scroll"><table class="ev-table ev-ex-table"><tr><th>Buy out</th><th class="n">Badges</th></tr>${rowsEx}
        <tr class="ev-ex-total"><td>Total</td><td class="n">${fmt(ex.badges)}</td></tr></table></div>
      <div class="ev-ex-foot">
        ${soFar ? `<span>Earned so far ≈ ${fmt(earned)} badges · ${earned >= ex.badges ? 'enough for everything ticked' : `${fmt(ex.badges - earned)} more to go (≈ ${fmt((ex.badges - earned) * 10)} event points)`}</span>` : ''}
        <button type="button" class="mini-btn ev-ex-settarget"${target === exTarget ? ' disabled' : ''}>${target === exTarget ? 'Target set' : `Set target to ${fmt(exTarget)}`}</button>
      </div>
      ${
        hasChapterBooths && ex.perChapter
          ? `<div class="ev-ex-foot"><span>Each holomem’s own booth: <b>${fmt(ex.perChapter)}</b> of her badges (≈ ${fmt(ex.perChapter * 10)} event points in her chapter) · the rest, ${fmt(ex.badges - ex.perChapter * exChapters)}, from any chapter</span></div>`
          : ''
      }
      <div class="estimate-note">Each live gives Event Badges = event points ÷ 10 (rounded up), so badges × 10 event points is always enough.${
        hasChapterBooths
          ? ' In a Spotlight event each holomem’s chapter pays in her own badges. Her booth sells her Event Memory and the Hexa, and turns her badges into Event Badges (Shared) one for one; those buy everything else in the shared booth.'
          : ''
      } Tiers unlock in order: tier 2 opens once tier 1 is sold out. Leftover badges can go on the unlimited items (${sinks.join(', ')}).${
        unverified ? ` ${esc(exTemplate.costNote || 'Costs were read from Joyful Twinkle Night’s shop; this event has the same items and limits in the game data.')}` : ''
      }</div>
    </details>`;
  }

  const eventHeader = `${eventSelect}<div class="ev-event"><span class="ev-event-name">${esc(event.name)}</span><span class="ev-event-meta">${esc(typeLabel)}${dates}${event.banner ? ` · banner: ${esc(event.banner)}` : ''}</span></div>
       ${clockHtml}
       ${upcomingNote}
       ${event.verified ? '' : `<div class="ev-warn">Not yet checked against this event’s in-game bonus screen: banner cards and bonus sizes (Member +${event.memberBonusPercent}%, holomem +${event.holomemBonusPercent}%) are worked out from the game data.</div>`}`;

  // Temporary notice (added 2026-12-01, owner's report): an in-game bug stops Yellow nodes and Red
  // singer nodes from switching on in multi lives. Set MULTI_NODE_BUG_NOTICE to false once the game
  // fixes it (and drop the What's New mention if it's still near the top).
  const multiBugNote = MULTI_NODE_BUG_NOTICE
    ? `<div class="ev-warn ev-bug"><b>Game bug in multi lives:</b> Yellow nodes and Red singer nodes may not switch on, so multi scores can be well below the site’s estimates (players report 15–20% lower). <b>Workaround:</b> on the difficulty selection screen in the multi room, change your leader to someone else, then change back. Your leader reloads with those nodes on.</div>`
    : '';

  const holomemSelect =
    isSpotlight && holomems.length > 1
      ? `<label class="ev-field">Chapter <select class="ev-holomem">${holomems
          .map((id) => `<option value="${id}"${id === holomemId ? ' selected' : ''}>${esc(ctx.characterName(id))}</option>`)
          .join('')}</select></label>`
      : '';

  const highlightWarn =
    s.highlight && !singsIt
      ? `<div class="ev-warn">Highlight only picks songs sung by ${esc(bonusHolomems.map(ctx.characterName).join(', '))}; this song isn’t one, so its score is just a stand-in.</div>`
      : '';

  const scoreOpt = (key, label, value) =>
    `<label class="ev-radio"><input type="radio" name="ev-src" value="${key}"${source === key ? ' checked' : ''}${value == null ? ' disabled' : ''}> ${label}${value != null && key !== 'custom' ? ` <b>${fmt(value)}</b>` : ''}</label>`;

  container.innerHTML = `
    <div class="panel-label">Event Points</div>
    ${eventHeader}
    ${multiBugNote}
    <div class="ev-grid">
      <div class="ev-bonus">
        ${holomemSelect}
        <div class="ev-cards">${cardRows}</div>
        <div class="ev-bonus-total">Bonus Total <b>+${earned}%</b></div>
      </div>
      <div class="ev-controls">
        <div class="ev-seg"><button class="ev-mode${s.multi ? '' : ' on'}" data-multi="0">Solo</button><button class="ev-mode${s.multi ? ' on' : ''}" data-multi="1">Multi</button></div>
        <label class="ev-field">Live Boosts <select class="ev-boosts">${LIVE_BOOST_MULTIPLIER.map((m, i) => `<option value="${i + 1}"${i + 1 === boosts ? ' selected' : ''}>${i + 1} (×${m})</option>`).join('')}</select></label>
        <label class="ev-check"><input type="checkbox" class="ev-passport"${s.passport ? ' checked' : ''}> HoloPassport (×2)</label>
        <label class="ev-check"><input type="checkbox" class="ev-highlight"${s.highlight ? ' checked' : ''}> Highlight song</label>
        <div class="ev-field-note">Song-length bonus: <b>+${lengthPct}%</b>${s.highlight ? ' (Highlight)' : ` (${ctx.song.playingSeconds || 0} s)`}</div>
        <div class="ev-field">Your score
          ${scoreOpt('auto', 'Auto', ctx.autoScore)}
          ${scoreOpt('max', 'Max', ctx.maxScore)}
          <label class="ev-radio"><input type="radio" name="ev-src" value="custom"${source === 'custom' ? ' checked' : ''}> My score <input class="mini-input ev-custom" inputmode="numeric" placeholder="e.g. 2086000" value="${esc(s.customScore)}"></label>
        </div>
      </div>
    </div>
    ${highlightWarn}
    ${boostsHtml}
    ${exchangeHtml}
    <div class="scroll"><table class="ev-table">
      <tr><th>${s.multi ? 'Room rank' : 'Rank'}</th><th class="n">${s.multi ? 'Room score from' : 'Your score'}</th><th class="n">Event Pts</th><th class="n">Badges</th><th class="n">Pts per boost</th>${showBoosts ? `<th class="n" title="Points so far + every remaining Live Boost spent at ${boosts} per live">By event end</th>` : ''}${
        showTarget
          ? `<th class="n" title="${showBoosts ? '“By event end” minus your target' : 'Points so far minus your target'} (${fmt(target)})">vs target</th><th class="n" title="${showBoosts ? `Live Boosts needed on top of the ${fmt(available)} you’ll have, at ${boosts} per live` : `Live Boosts needed in total, at ${boosts} per live`}">${showBoosts ? 'Extra boosts' : 'Boosts needed'}</th>`
          : ''
      }</tr>
      ${rowsHtml}
    </table></div>
    <div class="estimate-note">${s.multi ? `Room score = the MULTI SCORE on the results screen (all 5 players plus Fever); each row uses the lowest score for that rank. ${esc(typeLabel)} divides it by ${fmt(EVENT_TYPES[eventType]?.roomDivisor ?? 60000)}. ` : ''}Your score: “Max” assumes every note Perfect+ and every skill firing on every cooldown; “Auto” scores notes the Auto way (no combo bonus) with the same skills, so real Auto runs land somewhat lower. Typing your real score from a results screen is most accurate. The formula itself matched real results screens to the exact point.${showBoosts ? ` “By event end” adds every Live Boost you can still spend at ${boosts} per live (natural recovery only, assuming you spend often enough that the bar never sits full at 10 — a full bar stops recovering) to your points so far.` : ''}${showTarget ? ` “vs target” is ${showBoosts ? '“By event end”' : 'your points so far'} minus your target of ${fmt(target)}; “${showBoosts ? 'Extra boosts' : 'Boosts needed'}” is how many ${showBoosts ? 'more Live Boosts than you’ll recover naturally' : 'Live Boosts'} it takes to reach it at ${boosts} per live${showBoosts ? ' (from items or Red Diamonds)' : ''}.` : ''}</div>
  `;

  container.querySelectorAll('.ev-mode').forEach((b) => (b.onclick = () => rerender({ multi: b.dataset.multi === '1' })));
  container.querySelector('.ev-boosts').onchange = (e) => rerender({ boosts: Number(e.target.value) });
  container.querySelector('.ev-passport').onchange = (e) => rerender({ passport: e.target.checked });
  container.querySelector('.ev-highlight').onchange = (e) => rerender({ highlight: e.target.checked });
  container.querySelectorAll('input[name="ev-src"]').forEach((r) => (r.onchange = () => rerender({ source: r.value })));
  const customEl = container.querySelector('.ev-custom');
  customEl.onchange = () => rerender({ customScore: customEl.value.replace(/[^\d]/g, ''), source: 'custom' });
  container.querySelector('.ev-event-pick')?.addEventListener('change', (e) => rerender({ eventId: e.target.value }));
  container.querySelector('.ev-holomem')?.addEventListener('change', (e) => rerender({ holomemId: e.target.value }));
  const digits = (el) => el.value.replace(/[^\d]/g, '');
  const heldEl = container.querySelector('.ev-held');
  if (heldEl) heldEl.onchange = () => rerender({ held: digits(heldEl) === '' ? '' : String(Math.min(LIVE_BOOST_HELD_MAX, Number(digits(heldEl)))), heldAt: Date.now() });
  const nextEl = container.querySelector('.ev-nextin');
  if (nextEl) nextEl.onchange = () => rerender({ nextIn: digits(nextEl) === '' ? '' : String(Math.min(LIVE_BOOST_RECOVERY_MINUTES, Number(digits(nextEl)))), heldAt: Date.now() });
  const soFarEl = container.querySelector('.ev-sofar');
  if (soFarEl) soFarEl.onchange = () => rerender({ soFar: { ...(s.soFar || {}), [event.id]: Number(digits(soFarEl)) || 0 } });
  container.querySelector('.ev-exchange')?.addEventListener('toggle', (e) => {
    if (e.target.open !== !!s.exchangeOpen) saveSettings({ ...readSettings(), exchangeOpen: e.target.open });
  });
  container.querySelectorAll('.ev-ex-group').forEach((cb) => {
    cb.onchange = () => {
      const skip = new Set(s.exchangeSkip?.[event.id] || []);
      if (cb.checked) skip.delete(cb.dataset.group);
      else skip.add(cb.dataset.group);
      rerender({ exchangeSkip: { ...(s.exchangeSkip || {}), [event.id]: [...skip] }, exchangeOpen: true });
    };
  });
  const setTargetBtn = container.querySelector('.ev-ex-settarget');
  if (setTargetBtn && ex) setTargetBtn.onclick = () => rerender({ target: { ...(s.target || {}), [event.id]: ex.badges * 10 }, exchangeOpen: true });
  const targetEl = container.querySelector('.ev-target');
  if (targetEl) targetEl.onchange = () => rerender({ target: { ...(s.target || {}), [event.id]: Number(digits(targetEl)) || 0 } });
  if (bs && !ended) startTicker();
}

/**
 * The Event Points numbers for one team without drawing the panel - used by Compare, which shows
 * two teams side by side with the SAME event and settings (the ones saved by the Builder's Events
 * tab: event, solo/multi, Live Boosts per live, HoloPassport, Highlight, score source, chapter
 * holomem, held boosts / points so far). Mirrors renderEventPanel's maths.
 * ctx: {unit: [{card, bloom}], song, maxScore, autoScore}
 * Returns null when no event is running or announced.
 */
export async function eventPointsSummary(ctx) {
  await loadEvents();
  const s = readSettings();
  const choices = selectableEvents(eventsData, todayIso());
  if (!choices.length) return null;
  const chosen = choices.find((c) => c.event.id === s.eventId) || choices[0];
  const event = chosen.event;
  const isUpcoming = chosen.status === 'upcoming';
  const isSpotlight = event?.type === 'spotlight';
  const holomems = event?.holomems || [];
  const holomemId = holomems.includes(s.holomemId) ? s.holomemId : holomems[holomems.length - 1] || null;
  const bonusHolomems = isSpotlight ? (holomemId ? [holomemId] : []) : holomems;
  const eventType = EVENT_TYPES[event.type] ? event.type : 'point_rally';

  const now = Date.now();
  const bs = boostState(event, s, ctx.song, now);
  const ended = bs ? bs.endMs <= now : false;
  const showBoosts = !!bs && !isUpcoming && !ended;
  const soFar = Number(s.soFar?.[event.id]) || 0;

  const perCard = ctx.unit.map((u) => ({ card: u.card, ...cardEventBonus(u.card, u.bloom, event, bonusHolomems) }));
  const earned = perCard.reduce((sum, c) => sum + c.total, 0);

  const custom = Number(String(s.customScore).replace(/[^\d]/g, '')) || 0;
  const scores = { auto: ctx.autoScore, max: ctx.maxScore, custom };
  const source = s.source === 'custom' && !custom ? 'auto' : s.source === 'auto' && ctx.autoScore == null ? 'max' : s.source;
  const ownScore = scores[source] || 0;

  const boosts = Math.max(1, Math.min(10, Number(s.boosts) || 1));
  const lengthPct = songLengthBonusPercent(ctx.song.playingSeconds || 0, boosts, s.highlight);
  const common = { ownScore, eventType, earnedBonusPercent: earned, songLengthPercent: lengthPct, boosts, passport: s.passport };
  const pointsFor = (extra) => (b) =>
    eventPoints({ ...common, ...extra, boosts: b, songLengthPercent: songLengthBonusPercent(ctx.song.playingSeconds || 0, b, s.highlight) }).points;
  const available = showBoosts ? bs.total : 0;
  const row = (label, extra) => {
    const r = eventPoints({ ...common, ...extra });
    return {
      label,
      points: r.points,
      badges: r.badges,
      byEnd: showBoosts ? soFar + pointsFromBoosts(available, boosts, pointsFor(extra)).points : null,
    };
  };
  const rows = s.multi
    ? MULTI_RANKS.map(([name, room]) => row(name, { multi: true, roomScore: room }))
    : [row(rankFor(ownScore, SOLO_RANKS), { multi: false })];

  return {
    event,
    eventName: event.name,
    typeLabel: EVENT_TYPES[eventType]?.label || eventType,
    isUpcoming,
    multi: !!s.multi,
    boosts,
    passport: !!s.passport,
    highlight: !!s.highlight,
    source,
    earned,
    perCard,
    ownScore,
    rows,
    showBoosts,
    boostsTotal: showBoosts ? bs.total : null,
  };
}
