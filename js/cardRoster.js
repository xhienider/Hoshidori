/**
 * Card Roster (2026-12-01): which cards the player owns, with each card's level and Bloom.
 *
 * Record: localStorage['hoshidori_cards_v1'] =
 *   { version: 1, cards: { cardId: { level, bloom } }, updatedAt }
 * A card is owned when it has an entry. Newly ticked cards start at Lv1 / Bloom 0 (owner's call).
 * Used by the Roster page (js/cardRosterPage.js) and by the Team Builder's card picker ("Cards I
 * own" filter; picking an owned card fills the slot's level and Bloom from here - app.js).
 * Backups / transfers pick the key up automatically (every hoshidori_* key, js/dataTransfer.js).
 *
 * Pure helpers + the two storage calls; no DOM.
 */

export const CARD_ROSTER_KEY = 'hoshidori_cards_v1';
export const MAX_BLOOM = 5;

/** Max level a card can reach (its level curve's top level, as the Team Builder uses). */
export function maxLevelOf(card) {
  const levels = Object.keys(card?.levelCurve || {}).map(Number);
  return levels.length ? Math.max(...levels) : 80;
}

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
};

/** Cleans a raw record: unknown cards dropped, level clamped to 1..max, Bloom to 0..5. */
export function normalizeRoster(raw, cardsById) {
  const roster = { version: 1, cards: {}, updatedAt: null };
  if (!raw || typeof raw !== 'object') return roster;
  for (const [cardId, entry] of Object.entries(raw.cards || {})) {
    const card = cardsById[cardId];
    if (!card || !entry || typeof entry !== 'object') continue;
    roster.cards[cardId] = {
      level: clampInt(entry.level, 1, maxLevelOf(card), 1),
      bloom: clampInt(entry.bloom, 0, MAX_BLOOM, 0),
    };
  }
  roster.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null;
  return roster;
}

export function readRoster(cardsById, storage = localStorage) {
  try {
    const raw = storage.getItem(CARD_ROSTER_KEY);
    return normalizeRoster(raw ? JSON.parse(raw) : null, cardsById);
  } catch {
    return normalizeRoster(null, cardsById);
  }
}

/** Saves the record. Returns false if browser storage failed. */
export function writeRoster(roster, storage = localStorage) {
  roster.updatedAt = new Date().toISOString();
  try {
    storage.setItem(CARD_ROSTER_KEY, JSON.stringify(roster));
    return true;
  } catch {
    return false;
  }
}

/** Marks a card owned (Lv1 / Bloom 0 unless already owned) or not owned. Returns the roster. */
export function setOwned(roster, card, owned) {
  if (owned) {
    if (!roster.cards[card.cardId]) roster.cards[card.cardId] = { level: 1, bloom: 0 };
  } else delete roster.cards[card.cardId];
  return roster;
}

/** Sets an owned card's level and/or Bloom (clamped). Does nothing for cards not owned. */
export function setCardStats(roster, card, { level, bloom } = {}) {
  const entry = roster.cards[card.cardId];
  if (!entry) return roster;
  if (level !== undefined) entry.level = clampInt(level, 1, maxLevelOf(card), entry.level);
  if (bloom !== undefined) entry.bloom = clampInt(bloom, 0, MAX_BLOOM, entry.bloom);
  return roster;
}

/** Owned counts: { owned, total, byRarity: { 5: {owned, total}, ... } } over `cards`. */
export function rosterCounts(roster, cards, rarityOf) {
  const byRarity = {};
  let owned = 0;
  for (const card of cards) {
    const r = rarityOf(card);
    byRarity[r] = byRarity[r] || { owned: 0, total: 0 };
    byRarity[r].total++;
    if (roster.cards[card.cardId]) {
      byRarity[r].owned++;
      owned++;
    }
  }
  return { owned, total: cards.length, byRarity };
}
