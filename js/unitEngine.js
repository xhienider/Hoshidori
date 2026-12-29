// unitEngine.js
// Aggregates a full unit (leader + 5 members) into a result set:
//  - real, validated stats and skill effects (primary output)
//  - a faithfully-ported "Overall Power" estimate from the original sheet,
//    magic constants and all, clearly labeled as an approximation
//
// See statEngine.js / skillEngine.js for the underlying validated pieces.

import { resolveMemberStats, getStatRoles } from './statEngine.js';
import { evaluateLeaderCondition, resolveEffectRecipients } from './skillEngine.js';
import { getSkillLevel, SKILL_LEVEL_TYPES } from './statEngine.js';

// Effect types that have a recipient ranking rule in skillEngine.rankingScore().
const RANKED_EFFECT_SUFFIXES = [
  '_PERFORMANCE_UP_PERMIL_UP',
  '_TECHNIQUE_UP_PERMIL_UP',
  '_SENSE_UP_PERMIL_UP',
  '_ALL_PARAMETER_UP_PERMIL_UP',
  '_LIVE_ACTIVE_SKILL_EFFECT_UP_PERMIL_UP',
];

/**
 * @typedef {object} UnitInput
 * @property {object} leaderCard - member record used as leader
 * @property {number} leaderLevel
 * @property {number} leaderBloom
 * @property {{card:object, level:number, bloom:number}[]} unit - exactly 5 entries
 */

/**
 * Compute the real (validated) stats + skill picture for a unit.
 */
export function computeUnit(input, data) {
  const { members: cardPotentials, characterGroupings } = data;
  const { leaderCard, leaderLevel, leaderBloom, unit } = input;

  if (unit.length !== 5) throw new Error('Unit must have exactly 5 members');

  // --- 1. Real per-member stats (no leader buff mixed in) ---
  const memberStats = unit.map(({ card, level, bloom }) => ({
    cardId: card.cardId,
    name: card.characterName,
    level,
    bloom,
    stats: resolveMemberStats(card, level, bloom, cardPotentials),
    roles: getStatRoles(card),
  }));

  const statTotals = memberStats.reduce(
    (acc, m) => ({
      performance: acc.performance + m.stats.performance,
      technique: acc.technique + m.stats.technique,
      sense: acc.sense + m.stats.sense,
    }),
    { performance: 0, technique: 0, sense: 0 }
  );

  const unitCards = unit.map((u) => u.card);

  // Inputs for choosing recipients when a capped effect (e.g. "2 Cute members")
  // has more qualifying members than it can reach - see rankingScore() in
  // skillEngine.js. Stats are the cards' own (level + Bloom) values; the active
  // Score Up uses the same enhanced-effect assumption as step 4 below.
  const statsByCardId = Object.fromEntries(memberStats.map((m) => [m.cardId, m.stats]));
  const activeScoreUpByCardId = Object.fromEntries(
    unit.map(({ card, bloom }) => {
      const levelData = card.activeSkill?.[String(getSkillLevel(card, bloom, cardPotentials, SKILL_LEVEL_TYPES.ACTIVE))];
      if (!levelData) return [card.cardId, 0];
      if (levelData.activationCondition && evaluateLeaderCondition(levelData.activationCondition, leaderCard, unitCards, characterGroupings) === false) {
        return [card.cardId, 0]; // gated active skill that can't fire in this unit (see step 4)
      }
      let effects = levelData.effects || [];
      if (levelData.enhancedCondition && levelData.enhancedEffects) {
        const met = evaluateLeaderCondition(levelData.enhancedCondition, leaderCard, unitCards, characterGroupings);
        if (met === true || met === 'situational') effects = levelData.enhancedEffects;
      }
      const scoreUp = effects.find((e) => e.type.endsWith('_TYPE_SCORE_UP_PERMIL_UP'));
      return [card.cardId, scoreUp ? Number(scoreUp.value) : 0];
    })
  );
  const rankingFor = (effect) => ({ effectType: effect.type, statsByCardId, activeScoreUpByCardId });

  // --- 2. Leader skill ---
  let leaderResult = null;
  if (leaderCard.leaderSkill) {
    const conditionMet = evaluateLeaderCondition(
      leaderCard.leaderSkill.condition,
      leaderCard,
      unitCards,
      characterGroupings
    );
    // Main leader-skill effects are usually a stat buff, but 10 cards in the
    // datamine have Score Support as their ONLY (main) effect instead - no
    // stat buff at all. Resolved with target-based recipients the same way
    // passive effects are, so computeLeaderScoreSupport() below can pick up
    // score-support-type entries here regardless of whether they're the
    // main effect or the additional one (see below).
    const rawEffects = conditionMet === false ? [] : leaderCard.leaderSkill.effects || [];
    const effects = rawEffects.map((effect) => {
      const recipients = conditionMet ? resolveEffectRecipients(effect.target, leaderCard, unitCards, characterGroupings, rankingFor(effect)) : [];
      return {
        type: effect.type,
        valuePermil: Number(effect.value),
        recipients: recipients.map((c) => c.cardId),
        applies: recipients.length > 0,
      };
    });

    // Some leader skills carry a SECOND effect (seen so far: always a Score
    // Support boost) gated by its own additional condition - same pattern as
    // Active Skill's enhancedEffects and Special Skill's additionalEffects,
    // just not previously extracted for leader skills. In every case checked
    // in the datamine, the additional condition is identical to the main
    // one, but it's evaluated separately here rather than assumed, in case a
    // future card differs.
    let additionalConditionMet = null;
    let additionalEffects = [];
    if (leaderCard.leaderSkill.additionalCondition) {
      additionalConditionMet = evaluateLeaderCondition(
        leaderCard.leaderSkill.additionalCondition,
        leaderCard,
        unitCards,
        characterGroupings
      );
      const rawAdditionalEffects = additionalConditionMet === false ? [] : leaderCard.leaderSkill.additionalEffects || [];
      additionalEffects = rawAdditionalEffects.map((effect) => {
        const recipients = additionalConditionMet ? resolveEffectRecipients(effect.target, leaderCard, unitCards, characterGroupings, rankingFor(effect)) : [];
        return {
          type: effect.type,
          valuePermil: Number(effect.value),
          recipients: recipients.map((c) => c.cardId),
          applies: recipients.length > 0,
        };
      });
    }
    leaderResult = {
      condition: leaderCard.leaderSkill.condition,
      conditionMet, // true / false / 'situational' (combo/life-based, can't pre-evaluate)
      effects,
      additionalCondition: leaderCard.leaderSkill.additionalCondition ?? null,
      additionalConditionMet,
      additionalEffects,
    };
  }

  // --- 3. Passive skills (per member) - two independent gates: (a) an
  // optional census-style condition on the SKILL ITSELF (e.g. "2+ Happy cards
  // in the unit"), same mechanic as Leader Skill conditions; (b) target
  // resolution (who actually receives the effect once active). A passive with
  // no condition is unconditionally active and may target itself.
  const passiveResults = unit.map(({ card, bloom }) => {
    const passiveLevel = getSkillLevel(card, bloom, cardPotentials, SKILL_LEVEL_TYPES.PASSIVE);
    const levelData = card.passiveSkill?.[String(passiveLevel)];
    if (!levelData) return { cardId: card.cardId, level: passiveLevel, effects: [] };
    const conditionMet = evaluateLeaderCondition(levelData.condition, leaderCard, unitCards, characterGroupings);
    // A passive with several effects (Luna 0121: Activation Rate UP + Sense UP)
    // applies AS A WHOLE to one set of members: every effect uses the recipient
    // choice of the first effect that has a ranking rule (stat / Score Support,
    // see rankingScore in skillEngine.js), so Activation Rate - which has no
    // rule of its own - goes to the same members as the Sense. User's call
    // 2026-11-25, pending in-game confirmation. Single-effect passives are
    // unchanged (their own effect is the ranking effect).
    const allPassiveEffects = [...(levelData.effects || []), ...(levelData.additionalEffects || [])];
    const sharedRankingEffect = levelData.additionalEffects?.length
      ? allPassiveEffects.find((e) => RANKED_EFFECT_SUFFIXES.some((suf) => e.type.endsWith(suf))) ?? null
      : null;
    const passiveRankingFor = (effect) => rankingFor(sharedRankingEffect ?? effect);
    const resolved = levelData.effects.map((effect) => {
      const recipients = conditionMet ? resolveEffectRecipients(effect.target, card, unitCards, characterGroupings, passiveRankingFor(effect)) : [];
      return {
        type: effect.type,
        valuePermil: Number(effect.value),
        recipients: recipients.map((c) => c.cardId),
        applies: recipients.length > 0,
        conditionMet,
      };
    });
    // A passive can carry a SECOND effect behind its own condition (first seen
    // on Luna 0121, "main 14": Activation Rate UP + Sense UP). Resolved exactly
    // like the main effect and appended, so every consumer that walks
    // `effects` (Overall Power, Score Support, the passive card) sees it.
    // Cards without additionalEffects are untouched.
    if (levelData.additionalEffects?.length) {
      const addMet = evaluateLeaderCondition(levelData.additionalCondition ?? null, leaderCard, unitCards, characterGroupings);
      for (const effect of levelData.additionalEffects) {
        const recipients = addMet ? resolveEffectRecipients(effect.target, card, unitCards, characterGroupings, passiveRankingFor(effect)) : [];
        resolved.push({
          type: effect.type,
          valuePermil: Number(effect.value),
          recipients: recipients.map((c) => c.cardId),
          applies: recipients.length > 0,
          conditionMet: addMet,
          isAdditional: true,
        });
      }
    }
    return { cardId: card.cardId, level: passiveLevel, condition: levelData.condition, conditionMet, effects: resolved };
  });

  // --- 4. Active skills (exact values, no High/Medium/Low bucketing) ---
  const activeResults = unit.map(({ card, bloom }) => {
    const activeLevel = getSkillLevel(card, bloom, cardPotentials, SKILL_LEVEL_TYPES.ACTIVE);
    const levelData = card.activeSkill?.[String(activeLevel)];
    if (!levelData) return { cardId: card.cardId, level: activeLevel };

    // Some active skills replace their base effect with a stronger one under a
    // condition (e.g. "Score UP 45%, or 90% with 40+ combo"). Static team-
    // composition conditions (attribute/grouping) are evaluated for real;
    // dynamic in-song state (combo/life/judgement/song) can't be pre-evaluated,
    // so - per instruction - the enhanced value is assumed for simulation
    // purposes, flagged as 'assumed' rather than silently treated as certain.
    // ACTIVATION GATE (Miko 0120 / Luna 0121, "main 14"): some active skills
    // only fire at all under a condition ("With 2 or more Cute Type Members,
    // For 10s, Score UP 110%"). Static team-composition gates are evaluated;
    // a live-state gate would be assumed met, like enhanced conditions below.
    // When the gate fails the skill never fires: no effect, 0% chance and no
    // cooldown/duration, so every downstream simulator (Unit Score, coverage
    // table, score timeline) treats it as absent. Cards without
    // activationCondition are untouched.
    if (levelData.activationCondition) {
      const gate = evaluateLeaderCondition(levelData.activationCondition, leaderCard, unitCards, characterGroupings);
      if (gate === false) {
        return {
          cardId: card.cardId,
          level: activeLevel,
          activationCondition: levelData.activationCondition,
          activationConditionMet: false,
          activationProbabilityPercent: 0,
          coolTimeSeconds: null,
          effectDurationSeconds: null,
          enhancedCondition: levelData.enhancedCondition,
          enhancedConditionMet: false,
          baseEffects: levelData.effects.map((e) => ({ type: e.type, valuePercent: Number(e.value) / 10 })),
          enhancedEffects: levelData.enhancedEffects?.map((e) => ({ type: e.type, valuePercent: Number(e.value) / 10 })) ?? [],
          effects: [],
          // gated-off skill grants nothing (kept for a consistent object shape)
          grantScoreSupportCondition: levelData.conditionalGrantCondition ?? null,
          grantScoreSupportConditionMet: false,
          grantScoreSupportRawPercent: (levelData.conditionalGrantEffects || []).find((e) => e.type.endsWith('_SCORE_UP_EFFECT_UP_PERMIL_UP')) ? Number((levelData.conditionalGrantEffects || []).find((e) => e.type.endsWith('_SCORE_UP_EFFECT_UP_PERMIL_UP')).value) / 10 : 0,
          grantScoreSupportPercent: 0,
        };
      }
    }
    const gateFields = levelData.activationCondition
      ? { activationCondition: levelData.activationCondition, activationConditionMet: true }
      : {};

    let conditionMet = null;
    let effectiveEffects = levelData.effects;
    if (levelData.enhancedCondition) {
      const evalResult = evaluateLeaderCondition(levelData.enhancedCondition, leaderCard, unitCards, characterGroupings);
      conditionMet = evalResult === 'situational' ? 'assumed' : evalResult;
      effectiveEffects = conditionMet === true || conditionMet === 'assumed' ? levelData.enhancedEffects : levelData.effects;
    }

    // Conditional GRANT on an active skill (first seen Koyori 0124, "main 15"):
    // the base Score Up stays, and a SEPARATE Score Support effect is granted
    // unit-wide when a deck condition holds ("With 2+ holoX, Grants Score
    // Support 15%"). Stored as conditionalGrant* by add_new_cards.py so it is
    // NOT confused with the enhanced-replace shape above. Only Score Support is
    // modelled; the deck condition is static (holoX count), so it is evaluated
    // like any other DECK_CARD condition (live-state would be assumed, as
    // elsewhere). computeActiveScoreSupport() reads the resolved fields below.
    let grantScoreSupportPercent = 0; // effective (0 unless met); raw kept for UI
    let grantRawPercent = 0;
    let grantConditionMet = null;
    const grantCondition = levelData.conditionalGrantCondition ?? null;
    const grantEffect = (levelData.conditionalGrantEffects || []).find((e) => e.type.endsWith('_SCORE_UP_EFFECT_UP_PERMIL_UP'));
    if (grantEffect) {
      grantRawPercent = Number(grantEffect.value) / 10;
      const ev = evaluateLeaderCondition(grantCondition, leaderCard, unitCards, characterGroupings);
      grantConditionMet = ev === 'situational' ? 'assumed' : ev;
      grantScoreSupportPercent = grantConditionMet === true || grantConditionMet === 'assumed' ? grantRawPercent : 0;
    }

    return {
      cardId: card.cardId,
      level: activeLevel,
      ...gateFields,
      activationProbabilityPercent: levelData.activationProbabilityPermil / 10,
      coolTimeSeconds: levelData.coolTimeMs / 1000,
      effectDurationSeconds: levelData.effectDurationMs / 1000,
      enhancedCondition: levelData.enhancedCondition,
      enhancedConditionMet: conditionMet,
      baseEffects: levelData.effects.map((e) => ({ type: e.type, valuePercent: Number(e.value) / 10 })),
      enhancedEffects: levelData.enhancedEffects?.map((e) => ({ type: e.type, valuePercent: Number(e.value) / 10 })) ?? [],
      effects: effectiveEffects.map((e) => ({
        type: e.type,
        valuePercent: Number(e.value) / 10,
      })),
      // Conditional active-granted Score Support (0 when absent/unmet); raw value
      // and condition carried for the card UI. See computeActiveScoreSupport.
      grantScoreSupportCondition: grantCondition,
      grantScoreSupportConditionMet: grantConditionMet,
      grantScoreSupportRawPercent: grantRawPercent,
      grantScoreSupportPercent,
    };
  });

  // --- 5. Special skills (exact values incl. the additionalEffects fix) ---
  const specialResults = unit.map(({ card, bloom }) => {
    const specialLevel = getSkillLevel(card, bloom, cardPotentials, SKILL_LEVEL_TYPES.SPECIAL);
    const levelData = card.specialSkill?.[String(specialLevel)];
    if (!levelData) return { cardId: card.cardId, level: specialLevel };
    // Two kinds of special "additional" effect exist:
    //  - a RIDER: Skill Activation Rate UP on top of the Score Support boost
    //    (every card up to "main 13") -> activationRateUpPercent, as before.
    //  - an ENHANCED boost: a bigger Score Support that REPLACES the base one
    //    when its condition holds (Luna 0121 / Ina 0122 / Shiori 0123, "main
    //    14": "Score Support 70%. With 3 or more Cute Type Members, Score
    //    Support 145%") - same replace-on-condition law as active skills'
    //    enhancedEffects. Static conditions are evaluated; live-state ones
    //    (LIFE >= 1000) are assumed met, as for active skills. Must NOT be
    //    read as a rider - that would credit +145% Activation Rate.
    const mainEffect = levelData.effects?.[0] ?? null;
    const addEffect = levelData.additionalEffects?.[0] ?? null;
    const isEnhancedBoost = !!(mainEffect && addEffect && addEffect.type === mainEffect.type);
    if (isEnhancedBoost) {
      const evalResult = evaluateLeaderCondition(levelData.additionalCondition ?? null, leaderCard, unitCards, characterGroupings);
      const met = evalResult === 'situational' ? 'assumed' : evalResult;
      const useEnhanced = met === true || met === 'assumed';
      return {
        cardId: card.cardId,
        level: specialLevel,
        effectDurationSeconds: levelData.effectDurationMs / 1000,
        supportBonusPercent: Number((useEnhanced ? addEffect : mainEffect).value) / 10,
        activationRateUpPercent: null,
        baseSupportBonusPercent: Number(mainEffect.value) / 10,
        enhancedSupportBonusPercent: Number(addEffect.value) / 10,
        enhancedCondition: levelData.additionalCondition ?? null,
        enhancedConditionMet: met,
      };
    }
    return {
      cardId: card.cardId,
      level: specialLevel,
      effectDurationSeconds: levelData.effectDurationMs / 1000,
      supportBonusPercent: levelData.effects[0] ? Number(levelData.effects[0].value) / 10 : null,
      // Only an Activation Rate add-on is a rider. 3★/4★ specials also carry
      // LIFE_RECOVERY (value = LIFE points, 300/400) or JUDGEMENT_ENHANCE (no
      // value) add-ons - before 2026-11-28 the LIFE ones were misread as
      // +30/+40% Activation Rate.
      activationRateUpPercent: (() => {
        const rider = (levelData.additionalEffects || []).find((e) => e.type.endsWith('_LIVE_ACTIVE_SKILL_ACTIVATION_PROBABILITY_UP_PERMIL_UP'));
        return rider ? Number(rider.value) / 10 : null;
      })(),
    };
  });

  return {
    memberStats,
    statTotals,
    leader: leaderResult,
    passives: passiveResults,
    actives: activeResults,
    specials: specialResults,
  };
}

/**
 * Assign each unit member's Special Skill to a fever timestamp, in performance-order
 * (matching the sheet's "Special Skill 1..5" columns mapped 1:1 to a song's fever points).
 * @param {object[]} specialResults - output of computeUnit(...).specials, in unit order
 * @param {number[]} feverSeconds - the song's fever activation timestamps (seconds), in order
 */
export function mapSpecialSkillsToSong(specialResults, feverSeconds) {
  return specialResults.map((special, i) => ({
    ...special,
    activationTimeSeconds: feverSeconds[i] ?? null,
  }));
}

// ---------------------------------------------------------------------------
// "Overall Power" ESTIMATE — faithful port of the original sheet's formula,
// including its unexplained magic constants (5319, 2137, 5139). This is NOT
// derived from datamined truth; it's the original author's regression fit
// against observed in-game power values. Keep clearly labeled as an estimate
// anywhere it's shown in the UI.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// HOLOMEM BOARD — Phase 1 (performance-relevant effects only: stat ups,
// active skill activation/cooldown, and Score Support). Board data is
// pre-grouped into categories (see board_categories.json), each a list of
// nodes sorted cheapest-first (ties broken by higher value = optimal path).
// A "count" per category means "the N cheapest/best nodes in that category
// are unlocked" — not individual node-by-node selection.
//
// NOT YET COVERED (flagged, not guessed at): Connect Effect area multipliers,
// generation-conditional nodes, leader active-skill-addition/level-up nodes,
// Life Up, and song/singer-specific score bonuses.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// HOLOMEM BOARD — Phase 1 covers the two node areas that matter for live
// performance and are unambiguous to model from the datamine:
//   - RED "Leader" area  (nodeType LEADER) - always targets the whole unit,
//     regardless of whether this character is actually leading
//   - BLUE "Member" area (nodeType CARD)   - always targets this character
//     alone, only relevant if she's placed in the performing unit
// GREEN "All Member" (nodeType ALL_MEMBER, generation-conditional) and
// YELLOW "Content" (nodeType CONTENT, song/reward-specific) areas are
// deliberately excluded for now - manual entry recommended for those.
// Category keys are "leader|EFFECT_TYPE" or "member|EFFECT_TYPE"; each a list
// of nodes sorted cheapest-first (ties broken by higher value).
// ---------------------------------------------------------------------------

/**
 * HOLOMEM BOARD - node unlocking follows the physical path: a node can only
 * be unlocked if it's directly adjacent (one grid step, no diagonals) to the
 * center or to another already-unlocked node, forming an unbroken chain back
 * to (0,0). This includes CONNECTION-type junction nodes (no stat effect of
 * their own, but real point cost) which bridge gaps between effect nodes -
 * e.g. the connect-effect anchor points themselves sit on the path this way.
 * Unlocked state is tracked as a single set of "x,y" position keys per
 * character (leader + member + connectors share one walkable graph, joined
 * at the center).
 */

/** Builds a position ("x,y") -> node-info lookup for a character's full board
 *  (effect nodes from both areas, plus structural connector nodes). */
export function buildBoardIndex(charData) {
  const index = new Map();
  for (const [key, nodes] of Object.entries(charData.categories)) {
    const [area, type] = key.split('|');
    nodes.forEach((n, i) => {
      const x = n.x || 0;
      const y = n.y || 0;
      index.set(`${x},${y}`, { kind: 'effect', key, area, type, index: i, cost: n.cost, value: n.value, grade: n.grade, requiresSinger: !!n.requiresSinger });
    });
  }
  for (const c of charData.connectors || []) {
    const posKey = `${c.x},${c.y}`;
    if (!index.has(posKey)) {
      index.set(posKey, { kind: 'connector', cost: c.cost });
    }
  }
  return index;
}

const NEIGHBOR_OFFSETS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Whether the node at (x,y) can be unlocked given the current unlocked set
 *  (must be adjacent to the center or to an already-unlocked neighbor). */
export function canUnlock(unlockedSet, x, y) {
  for (const [dx, dy] of NEIGHBOR_OFFSETS) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx === 0 && ny === 0) return true; // adjacent to center - always unlockable
    if (unlockedSet.has(`${nx},${ny}`)) return true;
  }
  return false;
}

/** Finds the shortest chain of nodes (by posKey, "x,y") from the center out
 *  to the node at (x,y), walking only through positions that actually exist
 *  in `boardIndex` (real board nodes/connectors). Returns an array of posKeys
 *  in order from nearest-the-center to the target (target included, center
 *  excluded) - i.e. exactly the set of nodes that need to become unlocked for
 *  the target to be reachable, on top of whatever's already unlocked. Returns
 *  null if (x,y) isn't a valid node or there's no path back to the center. */
export function findUnlockPath(boardIndex, x, y) {
  const targetKey = `${x},${y}`;
  if (targetKey === '0,0') return [];
  if (!boardIndex.has(targetKey)) return null;

  const visited = new Set(['0,0']);
  const parent = new Map();
  const queue = ['0,0'];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === targetKey) break;
    const [cx, cy] = cur.split(',').map(Number);
    for (const [dx, dy] of NEIGHBOR_OFFSETS) {
      const nKey = `${cx + dx},${cy + dy}`;
      if (visited.has(nKey)) continue;
      if (!boardIndex.has(nKey)) continue; // only real nodes carry the path (center already visited)
      visited.add(nKey);
      parent.set(nKey, cur);
      queue.push(nKey);
    }
  }
  if (!visited.has(targetKey)) return null;

  const path = [];
  let cur = targetKey;
  while (cur !== '0,0') {
    path.push(cur);
    cur = parent.get(cur);
  }
  path.reverse();
  return path;
}

/** Re-computes which nodes in `unlockedSet` are still reachable from the
 *  center via other unlocked nodes, and returns a trimmed set with any now-
 *  disconnected nodes removed (cascading lock after removing a node). */
export function pruneDisconnected(unlockedSet) {
  const reachable = new Set();
  const queue = ['0,0'];
  while (queue.length) {
    const posKey = queue.shift();
    if (reachable.has(posKey)) continue;
    reachable.add(posKey);
    const [x, y] = posKey.split(',').map(Number);
    for (const [dx, dy] of NEIGHBOR_OFFSETS) {
      const nKey = `${x + dx},${y + dy}`;
      if (unlockedSet.has(nKey) && !reachable.has(nKey)) queue.push(nKey);
    }
  }
  reachable.delete('0,0');
  return new Set([...unlockedSet].filter((p) => reachable.has(p)));
}

/** Total points spent across a character's unlocked set (effect nodes + connectors). */
export function boardPointsSpentFromSet(boardIndex, unlockedSet) {
  let total = 0;
  for (const posKey of unlockedSet) {
    const node = boardIndex.get(posKey);
    if (node) total += node.cost;
  }
  return total;
}

/** Merges a list of [start,end) windows into their non-overlapping union,
 *  sorted by start. Shared helper for coverage measurement below. */
function mergeWindows(windows) {
  const sorted = windows.slice().sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [s, e] of sorted) {
    if (e <= s) continue;
    if (merged.length && s <= merged[merged.length - 1][1]) {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    } else {
      merged.push([s, e]);
    }
  }
  return merged;
}

/** How much of the union of `targetWindows` is covered by `windows`. Used to
 *  score fever-window coverage separately from overall coverage. */
function coverageWithinTargets(windows, targetWindows) {
  if (!targetWindows.length) return 0;
  const merged = mergeWindows(windows);
  let covered = 0;
  for (const [ts, te] of targetWindows) {
    let cur = ts;
    for (const [s, e] of merged) {
      const os = Math.max(s, cur);
      const oe = Math.min(e, te);
      if (oe > os) {
        covered += oe - os;
        cur = Math.max(cur, oe);
      }
      if (cur >= te) break;
    }
  }
  return covered;
}

/** Merges a list of [start,end) windows (seconds) and measures how much of
 *  [lo,hi) they cover, returning both the covered total and the list of
 *  remaining gaps. Shared helper for the frequency-node optimizer below. */
function measureCoverage(windows, lo, hi) {
  const sorted = windows.slice().sort((a, b) => a[0] - b[0]);
  let cur = lo;
  let covered = 0;
  const gaps = [];
  for (const [s, e] of sorted) {
    const start = Math.max(s, lo);
    if (start > cur) {
      gaps.push([cur, start]);
      cur = start;
    }
    if (e > cur) {
      covered += e - cur;
      cur = e;
    }
  }
  if (cur < hi) gaps.push([cur, hi]);
  return { coveredSeconds: covered, gaps };
}

/**
 * Brute-forces all 4^5 = 1024 possible "Activation Frequency UP" node-tier
 * assignments (0-3 of the 3 shared blue Member-area nodes per character,
 * each +4% permil) for a 5-member unit against a given song length, and
 * returns whichever assignment maximizes active-skill coverage - ties broken
 * by fewest total nodes spent.
 *
 * If `feverWindows` is given (a list of [start,end) second ranges - e.g. this
 * song's 5 fever/Special-Skill windows), coverage is scored LEXICOGRAPHICALLY:
 * fever-window coverage is maximized first, and only among tier assignments
 * that tie on that is overall song coverage then maximized, with fewest
 * nodes as the final tiebreak. Pass an empty array (or omit) to just optimize
 * total coverage with no fever priority.
 *
 * Uses the SAME formula as applyBoardBonuses (division, not a flat cooldown
 * cut): newCooldown = baseCooldown / (1 + tier * 0.04), since "Activation
 * Frequency UP X%" boosts 1/cooldown, not cooldown itself.
 *
 * @param {{coolTimeSeconds:number, effectDurationSeconds:number}[]} activeSkills
 *        - base (pre-board-bonus) cooldown/duration for each of the 5 members,
 *          at their current Bloom-resolved skill level.
 * @param {number} songDurationSeconds
 * @param {number[][]} [feverWindows] - optional [start,end) ranges to prioritize
 * @returns {{tiers:number[], nodesUsed:number, coveredSeconds:number,
 *            totalSeconds:number, coveragePercent:number, gaps:number[][],
 *            isFullCoverage:boolean, feverTotalSeconds:number,
 *            feverCoveredSeconds:number, feverCoveragePercent:number|null,
 *            isFullFeverCoverage:boolean|null}|null}
 */
export function findOptimalFrequencyNodes(activeSkills, songDurationSeconds, feverWindows) {
  if (!Array.isArray(activeSkills) || activeSkills.length !== 5) return null;
  if (!songDurationSeconds || songDurationSeconds <= 0) return null;
  const EPS = 1e-6;

  const mergedFeverWindows = mergeWindows(
    (feverWindows || []).map(([s, e]) => [Math.max(0, s), Math.min(songDurationSeconds, e)]).filter(([s, e]) => e > s)
  );
  const feverTotal = mergedFeverWindows.reduce((sum, [s, e]) => sum + (e - s), 0);

  let best = null;
  const TIERS = [0, 1, 2, 3];
  for (const t0 of TIERS)
    for (const t1 of TIERS)
      for (const t2 of TIERS)
        for (const t3 of TIERS)
          for (const t4 of TIERS) {
            const tiers = [t0, t1, t2, t3, t4];
            const windows = [];
            for (let i = 0; i < 5; i++) {
              const skill = activeSkills[i];
              if (!skill || skill.coolTimeSeconds == null || skill.effectDurationSeconds == null) continue;
              const effCool = skill.coolTimeSeconds / (1 + tiers[i] * 0.04);
              if (effCool <= 0) continue;
              let t = effCool;
              while (t < songDurationSeconds - EPS) {
                const end = Math.min(t + skill.effectDurationSeconds, songDurationSeconds);
                windows.push([t, end]);
                t += effCool;
              }
            }
            const { coveredSeconds, gaps } = measureCoverage(windows, 0, songDurationSeconds);
            const coveredFever = feverTotal > 0 ? coverageWithinTargets(windows, mergedFeverWindows) : 0;
            const nodesUsed = tiers.reduce((a, b) => a + b, 0);

            const better =
              !best ||
              coveredFever > best.coveredFever + EPS ||
              (Math.abs(coveredFever - best.coveredFever) <= EPS && coveredSeconds > best.coveredSeconds + EPS) ||
              (Math.abs(coveredFever - best.coveredFever) <= EPS &&
                Math.abs(coveredSeconds - best.coveredSeconds) <= EPS &&
                nodesUsed < best.nodesUsed);

            if (better) {
              best = { tiers, coveredSeconds, coveredFever, gaps, nodesUsed };
            }
          }

  return {
    tiers: best.tiers,
    nodesUsed: best.nodesUsed,
    coveredSeconds: best.coveredSeconds,
    totalSeconds: songDurationSeconds,
    coveragePercent: (best.coveredSeconds / songDurationSeconds) * 100,
    gaps: best.gaps,
    isFullCoverage: best.coveredSeconds >= songDurationSeconds - EPS,
    feverTotalSeconds: feverTotal,
    feverCoveredSeconds: best.coveredFever,
    feverCoveragePercent: feverTotal > 0 ? (best.coveredFever / feverTotal) * 100 : null,
    isFullFeverCoverage: feverTotal > 0 ? best.coveredFever >= feverTotal - EPS : null,
  };
}

/** All k-element subsets of `arr`, for small arrays (k, arr.length <= ~4 in
 *  practice here - at most 3 frequency nodes exist per board). */
function combinations(arr, k) {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [first, ...rest] = arr;
  const withFirst = combinations(rest, k - 1).map((c) => [first, ...c]);
  const withoutFirst = combinations(rest, k);
  return [...withFirst, ...withoutFirst];
}

/**
 * Finds the cheapest (fewest board points) way to reach exactly
 * `targetCount` of a character's 3 shared "Activation Frequency UP" (blue
 * Member-area) nodes unlocked - unlocking more if under target, or LOCKING
 * some back down if over target, reusing findUnlockPath / pruneDisconnected
 * so the result matches exactly what a manual click on the board would do
 * (including any connector nodes pulled in en route when unlocking, or
 * freed up when a lock cascades to now-disconnected nodes).
 *
 * Unlocking: greedy - at each step adds whichever still-needed frequency
 * node has the cheapest incremental path given what's already
 * (hypothetically) unlocked so far. Not a guaranteed global optimum if two
 * of the three nodes shared part of their path, but the 3 frequency nodes
 * sit on separate branches on every character's board, so greedy is exact
 * in practice.
 *
 * Locking: with at most 3 frequency nodes there are at most 3 choices of
 * which one(s) to lock, so this brute-forces every combination and picks
 * whichever locks free the most total board points after cascading
 * pruneDisconnected - not just count-optimal but point-optimal too.
 *
 * @param {Map<string,object>} boardIndex - from buildBoardIndex()
 * @param {Set<string>} currentUnlockedSet - this character's current unlocks
 * @param {number} targetCount - 0-3, how many frequency nodes should end up unlocked
 * @returns {{targetCount:number, currentCount:number, nodesToUnlock:string[],
 *            nodesToLock:string[], additionalPointCost:number,
 *            pointsRefunded:number, alreadySufficient:boolean}}
 */
export function planFrequencyNodeUnlock(boardIndex, currentUnlockedSet, targetCount) {
  const freqNodePositions = [];
  for (const [posKey, node] of boardIndex.entries()) {
    if (node.kind === 'effect' && node.area === 'member' && node.type === 'LIVE_ACTIVE_SKILL_COOL_TIME_SHORTEN_PERMIL_UP') {
      freqNodePositions.push(posKey);
    }
  }

  const alreadyUnlocked = freqNodePositions.filter((p) => currentUnlockedSet.has(p));
  const target = Math.max(0, Math.min(targetCount, freqNodePositions.length));
  const diff = target - alreadyUnlocked.length;

  if (diff === 0) {
    return {
      targetCount: target,
      currentCount: alreadyUnlocked.length,
      nodesToUnlock: [],
      nodesToLock: [],
      additionalPointCost: 0,
      pointsRefunded: 0,
      alreadySufficient: true,
    };
  }

  if (diff < 0) {
    // Need to lock (-diff) of the currently-unlocked frequency nodes. Try
    // every combination (cheap - at most 3 choose up to 3) and keep the
    // one whose cascade frees the most points.
    const numToLock = -diff;
    let best = null;
    for (const combo of combinations(alreadyUnlocked, numToLock)) {
      const working = new Set(currentUnlockedSet);
      for (const p of combo) working.delete(p);
      const pruned = pruneDisconnected(working);
      const removedPositions = [...currentUnlockedSet].filter((p) => !pruned.has(p));
      const pointsFreed = removedPositions.reduce((sum, p) => sum + (boardIndex.get(p)?.cost || 0), 0);
      if (!best || pointsFreed > best.pointsFreed) {
        best = { removedPositions, pointsFreed };
      }
    }
    return {
      targetCount: target,
      currentCount: alreadyUnlocked.length,
      nodesToUnlock: [],
      nodesToLock: best.removedPositions,
      additionalPointCost: 0,
      pointsRefunded: best.pointsFreed,
      alreadySufficient: false,
    };
  }

  const stillNeeded = diff;
  const working = new Set(currentUnlockedSet);
  const allNewPositions = [];
  let totalCost = 0;

  for (let i = 0; i < stillNeeded; i++) {
    let bestCand = null;
    let bestPath = null;
    let bestCost = Infinity;
    for (const cand of freqNodePositions) {
      if (working.has(cand)) continue;
      const [x, y] = cand.split(',').map(Number);
      const path = findUnlockPath(boardIndex, x, y);
      if (!path) continue;
      const newSteps = path.filter((p) => !working.has(p));
      const cost = newSteps.reduce((sum, p) => sum + (boardIndex.get(p)?.cost || 0), 0);
      if (cost < bestCost) {
        bestCost = cost;
        bestCand = cand;
        bestPath = newSteps;
      }
    }
    if (bestCand == null) break; // shouldn't happen on real board data
    for (const p of bestPath) working.add(p);
    allNewPositions.push(...bestPath);
    totalCost += bestCost;
  }

  return {
    targetCount: target,
    currentCount: alreadyUnlocked.length,
    nodesToUnlock: allNewPositions,
    nodesToLock: [],
    additionalPointCost: totalCost,
    pointsRefunded: 0,
    alreadySufficient: false,
  };
}

/**
 * @param {Record<string, Set<string>>} unlockedPositions - characterId -> Set of "x,y" unlocked position keys
 * @param {Record<string, object>} boardCategoriesData - board_categories.json
 * @param {{characterId:string, cardId:string, isLeaderSlot:boolean, isUnitMember:boolean}[]} slots
 *        - isLeaderSlot: true only for the slot actually chosen as leader this run.
 *          Leader-area (red) bonuses ONLY apply from this slot's selections.
 *        - isUnitMember: true for the 5 performing slots. Member-area (blue) bonuses
 *          only apply from a slot with this set (and only benefit that slot's own card).
 * @param {string[]} [songSingerCharacterIds] - characterIds credited as singers on the
 *        currently selected song. A handful of Leader nodes ("when included as a
 *        singer, grants...") only apply if the leader's own characterId is in this
 *        list - real datamined mechanic, not every Leader node has it. Points spent
 *        still count toward the node regardless; only the stat effect is gated.
 */
export function computeBoardBonuses(unlockedPositions, boardCategoriesData, slots, songSingerCharacterIds) {
  const unitCardIds = slots.filter((s) => s.isUnitMember).map((s) => s.cardId);
  const singerIds = songSingerCharacterIds || [];

  const statFlat = {};
  const statPermil = {};
  const activationProbabilityPermil = {};
  const cooldownShortenPermil = {};
  const scoreSupportPermil = {};
  const pointsSpent = {};

  const ensureStat = (map, cardId) => {
    if (!map[cardId]) map[cardId] = { performance: 0, technique: 0, sense: 0 };
    return map[cardId];
  };

  for (const slot of slots) {
    const unlockedSet = unlockedPositions[slot.characterId];
    const charData = boardCategoriesData[slot.characterId];
    if (!unlockedSet || !charData) continue;

    const boardIndex = buildBoardIndex(charData);
    pointsSpent[slot.characterId] = (pointsSpent[slot.characterId] || 0) + boardPointsSpentFromSet(boardIndex, unlockedSet);

    for (const posKey of unlockedSet) {
      const node = boardIndex.get(posKey);
      if (!node || node.kind !== 'effect') continue;

      if (node.area === 'leader' && !slot.isLeaderSlot) continue;
      if (node.area === 'member' && !slot.isUnitMember) continue;
      if (node.requiresSinger && !singerIds.includes(slot.characterId)) continue;

      const recipients = node.area === 'leader' ? unitCardIds : [slot.cardId];
      const sum = node.value;

      for (const cardId of recipients) {
        switch (node.type) {
          case 'ALL_PARAMETER_UP': {
            const st = ensureStat(statFlat, cardId);
            st.performance += sum;
            st.technique += sum;
            st.sense += sum;
            break;
          }
          case 'PERFORMANCE_UP':
            ensureStat(statFlat, cardId).performance += sum;
            break;
          case 'TECHNIQUE_UP':
            ensureStat(statFlat, cardId).technique += sum;
            break;
          case 'SENSE_UP':
            ensureStat(statFlat, cardId).sense += sum;
            break;
          case 'ALL_PARAMETER_UP_PERMIL_UP': {
            const st = ensureStat(statPermil, cardId);
            st.performance += sum;
            st.technique += sum;
            st.sense += sum;
            break;
          }
          case 'PERFORMANCE_UP_PERMIL_UP':
            ensureStat(statPermil, cardId).performance += sum;
            break;
          case 'TECHNIQUE_UP_PERMIL_UP':
            ensureStat(statPermil, cardId).technique += sum;
            break;
          case 'SENSE_UP_PERMIL_UP':
            ensureStat(statPermil, cardId).sense += sum;
            break;
          case 'LIVE_ACTIVE_SKILL_ACTIVATION_PROBABILITY_UP_PERMIL_UP':
            activationProbabilityPermil[cardId] = (activationProbabilityPermil[cardId] || 0) + sum;
            break;
          case 'LIVE_ACTIVE_SKILL_COOL_TIME_SHORTEN_PERMIL_UP':
            cooldownShortenPermil[cardId] = (cooldownShortenPermil[cardId] || 0) + sum;
            break;
          case 'LIVE_ACTIVE_SKILL_EFFECT_UP_PERMIL_UP':
            scoreSupportPermil[cardId] = (scoreSupportPermil[cardId] || 0) + sum;
            break;
        }
      }
    }
  }

  return { statFlat, statPermil, activationProbabilityPermil, cooldownShortenPermil, scoreSupportPermil, pointsSpent };
}

const SKILL_TREE_EFFECT_PREFIX = 'SkillTreeEffectType_SKILL_TREE_EFFECT_TYPE_';

/**
 * Green (Card-area) board bonuses: flat stat boosts, ROSTER-WIDE.
 * Unlike Red/Blue, Card/Content aren't bespoke per character - every
 * character's layout is one of only 2 shared templates (confirmed via
 * Character.json's skillTreeNodePositionGroupId - see data/green_yellow_board.json
 * and each character's greenYellowVariant field in board_categories.json).
 *
 * CONFIRMED IN-GAME (2026-11-26, user): the node text "Grants X UP N to All"
 * is literal. Removing a Green stat node from a holomem who is NOT in the
 * unit lowers the unit's Unit Score. So every holomem's unlocked Green stat
 * nodes are summed across the whole roster, and that sum goes to EACH of the
 * unit's performing members (slots with isUnitMember). No cap exists for
 * these effect types in SkillTreeEffectValueLimit.json (only Yellow's 100
 * permil and the gen boost's 900). Before this, the engine counted only the
 * member's own board, for her own card - that undercounted.
 *
 * The raw ALL_MEMBER node type (confirmed as the real "green" area via a
 * real in-game screenshot, 2026-09 - NOT SkillTreeNodeType_CARD, which is
 * actually a duplicate of the existing Blue/member data under a different
 * name) is a MIXED-PURPOSE area, not stat-only. green_yellow_board.json's
 * "card" key holds only the confirmed stat-boost subset (ALL_PARAMETER_UP /
 * PERFORMANCE_UP / SENSE_UP / TECHNIQUE_UP); "cardOther" holds everything
 * else (mostly mini-game/economy rewards - Chase, jump rope, gold, card EXP -
 * genuinely unrelated to anything this site computes) and is NOT read here.
 *
 * The three ALL_MEMBER "gen boost" nodes (G-008 / G-011 / G-021, effectType
 * *_FOR_CHARACTER_GROUPING) are NOT handled here - they boost a whole
 * generation rather than the owner's own card alone, so they live in their
 * own "cardGrouping" key and are computed by computeGreenGroupingBonuses
 * below. See that function's docstring for the confirmed mechanics.
 *
 * @param {Record<string, Set<string>>} greenYellowSelections - state.greenYellowBoardSelections
 * @param {object} greenYellowBoardData - the loaded data/green_yellow_board.json
 * @param {object} boardCategoriesData - the loaded data/board_categories.json (for each character's greenYellowVariant)
 * @param {object[]} slots - same slot shape as computeBoardBonuses/computeConnectBonuses
 */
export function computeGreenBoardBonuses(greenYellowSelections, greenYellowBoardData, boardCategoriesData, slots) {
  // Roster-wide sum of every holomem's unlocked Green stat nodes.
  const roster = { performance: 0, technique: 0, sense: 0 };
  for (const [characterId, unlockedSet] of Object.entries(greenYellowSelections || {})) {
    if (!unlockedSet || !unlockedSet.size) continue;
    const variant = boardCategoriesData[characterId]?.greenYellowVariant;
    if (!variant) continue;
    const cardNodes = greenYellowBoardData.variants[variant]?.card || [];
    for (const node of cardNodes) {
      if (!unlockedSet.has(`${node.x},${node.y}`)) continue;
      const value = Number(node.value);
      switch (node.effectType?.replace(SKILL_TREE_EFFECT_PREFIX, '')) {
        case 'ALL_PARAMETER_UP':
          roster.performance += value;
          roster.technique += value;
          roster.sense += value;
          break;
        case 'PERFORMANCE_UP':
          roster.performance += value;
          break;
        case 'TECHNIQUE_UP':
          roster.technique += value;
          break;
        case 'SENSE_UP':
          roster.sense += value;
          break;
      }
    }
  }
  // ...given to each performing member.
  const statFlat = {};
  for (const slot of slots) {
    if (!slot.isUnitMember) continue;
    statFlat[slot.cardId] = { ...roster };
  }
  return { statFlat, roster };
}

/**
 * Green-board "gen boost" nodes (ALL_PARAMETER_UP_FOR_CHARACTER_GROUPING) -
 * the 3 ALL_MEMBER nodes G-008 / G-011 / G-021, computed ROSTER-WIDE.
 *
 * CONFIRMED MECHANICS (2026-11-14, "main 13" datamine + in-game checks):
 *   - The node POSITIONS are shared (variants[*].cardGrouping), but the
 *     VALUE and TARGET are per character: SkillTreeNode.json has one row per
 *     character per node, extracted by tools/extract_green_grouping_nodes.py
 *     into greenYellowBoardData.characterGroupingNodes[characterId][nodeGroupId]
 *     = { value, targetGroupingId }. (An earlier extraction used one row -
 *     Kobo's, 75/225/150 -> grp-indonesia-gen_3 - as everyone's template
 *     value, which is where the old "stored target doesn't match the shown
 *     gen" puzzle came from. There is no dynamic target resolution.)
 *   - Values: gens with 3 members in-game 75/225/150 (450 per board); gens
 *     with 4+ members 50/150/100 (300 per board); Fubuki (Gen 1 + GAMERS)
 *     100 -> Gen 1, 300 -> GAMERS, 200 -> Gen 1. All confirmed in-game.
 *   - Targets are generation-level groupings only (never the country-wide
 *     grp-indonesia). Every member of the target grouping receives the
 *     value as a flat All Stats boost - INCLUDING the board owner herself
 *     (confirmed in-game).
 *   - Each RECIPIENT is capped at greenYellowBoardData.groupingValueLimit
 *     (900, from SkillTreeEffectValueLimit.json) summed across EVERY
 *     character's board. That's why this takes the whole selections map,
 *     not the current unit: a recipient's boost depends on her gen-mates'
 *     boards whether or not they're in the unit.
 *
 * Pure data function - not yet fed into Overall Power (same deferred status
 * as computeGreenBoardBonuses; see PROJECT_STATUS.md Open Item 1).
 *
 * @param {Record<string, Set<string>>} greenYellowSelections - state.greenYellowBoardSelections (every character)
 * @param {object} greenYellowBoardData - the loaded data/green_yellow_board.json
 * @param {object} boardCategoriesData - the loaded data/board_categories.json (for each character's greenYellowVariant)
 * @param {Record<string, string[]>} characterGroupings - the loaded data/character_groupings.json
 * @returns {{
 *   received: Record<string, number>,   // capped All Stats boost per recipient characterId
 *   raw: Record<string, number>,        // uncapped total per recipient
 *   contributions: Record<string, {fromCharacterId:string,nodeGroupId:string,value:number,targetGroupingId:string}[]>,
 *   given: Record<string, Record<string, number>>, // per owner: { targetGroupingId: total value unlocked }
 *   limit: number
 * }}
 */
export function computeGreenGroupingBonuses(greenYellowSelections, greenYellowBoardData, boardCategoriesData, characterGroupings) {
  const limit = Number(greenYellowBoardData?.groupingValueLimit ?? 900);
  const perCharacter = greenYellowBoardData?.characterGroupingNodes || {};
  const raw = {};
  const contributions = {};
  const given = {};

  for (const [ownerId, unlockedSet] of Object.entries(greenYellowSelections || {})) {
    if (!unlockedSet || !unlockedSet.size) continue;
    const variant = boardCategoriesData[ownerId]?.greenYellowVariant;
    const nodes = greenYellowBoardData?.variants?.[variant]?.cardGrouping || [];
    const own = perCharacter[ownerId];
    if (!own) continue;
    for (const node of nodes) {
      if (!unlockedSet.has(`${node.x},${node.y}`)) continue;
      const eff = own[node.nodeGroupId];
      if (!eff) continue;
      const value = Number(eff.value);
      const gid = eff.targetGroupingId;
      if (!given[ownerId]) given[ownerId] = {};
      given[ownerId][gid] = (given[ownerId][gid] || 0) + value;
      for (const recipientId of characterGroupings[gid] || []) {
        raw[recipientId] = (raw[recipientId] || 0) + value;
        if (!contributions[recipientId]) contributions[recipientId] = [];
        contributions[recipientId].push({ fromCharacterId: ownerId, nodeGroupId: node.nodeGroupId, value, targetGroupingId: gid });
      }
    }
  }

  const received = {};
  for (const [recipientId, total] of Object.entries(raw)) received[recipientId] = Math.min(total, limit);
  return { received, raw, contributions, given, limit };
}

/**
 * Yellow (Content-area) Score Bonus contribution for the CURRENTLY SELECTED
 * SONG. Checked against the credited singers' OWN unlocked yellow nodes,
 * REGARDLESS of whether those singers are in the current 5-member unit -
 * confirmed empirically (a credited singer's own yellow investment applies
 * to a song even when they're not in your active team).
 *
 * A node's "solo"/"group"/"all" singerType is matched against the SONG's
 * own musicSingerType (data/music.json's musicSingerType field) - NOT
 * against any hardcoded characterId on the node itself. The one exception
 * (FuwaMoco): their solo songs credit BOTH members jointly as "FUWAMOCO",
 * so their solo-type nodes only apply when the song's singer list includes
 * both chr-04016 and chr-04017 together - handled naturally here since
 * both would independently appear in songSingerCharacterIds and each
 * contribute their own unlocked nodes.
 *
 * Optional connect-effect support (connectorSelections/cardConnectInfo/
 * cardsById/cardPotentials): unlike Red/Blue, this is a GLOBAL per-character
 * assignment (state.greenYellowConnectSelections), not team-scoped - matches
 * how the rest of Yellow already applies regardless of current unit.
 *
 * ANCHOR (confirmed 2026-09 against real in-game behavior): Yellow's
 * connect-effect slot is anchored at the character's OWN Content-area
 * CONNECTION-type bridge node - i.e. greenYellowBoardData's
 * contentConnector position for that character's variant ((7,0) for
 * tree-model-001/003, (-7,0) for tree-model-002/004) - NOT at the shared
 * board center (0,0). This mirrors exactly how Red/Blue's existing
 * "member" slot is anchored at ITS OWN CONNECTION-node position (confirmed:
 * board_categories.json's member anchor {-7,0} matches Suisei's own
 * tree-model-001 member-side CONNECTION node exactly) - Yellow simply
 * never had a slot exposed for this before now. A connector's own pattern
 * offsets are then relative to THIS anchor, same convention as every other
 * slot (e.g. Tokino Sora's own connector pattern {-1},{-2},{-3}, applied to
 * her own tree-model-001 anchor of (7,0), correctly targets the real nodes
 * at (6,0),(5,0),(4,0)).
 *
 * Per the user's direct observation: the game does NOT filter which
 * connector cards can be assigned here by their own `area` tag - any
 * connector card is selectable regardless of whether it's tagged
 * leader/member/content/center. Only whether its PATTERN happens to land on
 * a real, unlocked node (once anchored here) determines whether it does
 * anything - so this function (and the picker UI) must not filter by area.
 *
 * A connector only amplifies a node the character has ALREADY unlocked
 * (same rule as Red/Blue - it boosts existing investment, doesn't grant new
 * nodes for free).
 *
 * Returns permil, capped at 100 (10%) per the in-game "Effects over the
 * limit are not applied" rule - confirmed via the in-game tooltip.
 *
 * @param {Record<string, Set<string>>} greenYellowSelections - state.greenYellowBoardSelections
 * @param {object} greenYellowBoardData - the loaded data/green_yellow_board.json
 * @param {object} boardCategoriesData - the loaded data/board_categories.json
 * @param {string[]} songSingerCharacterIds - the selected song's characterIds
 * @param {string} songSingerType - the selected song's musicSingerType ('solo'|'group'|'all')
 * @param {Record<string, {connectorCardId:string, connectorBloom:number}>} [connectorSelections] - state.greenYellowConnectSelections
 * @param {object} [cardConnectInfo] - card_connect_info.json
 * @param {object} [cardsById] - members.json indexed by cardId
 * @param {object} [cardPotentials] - card_potentials.json
 * @param {object} [globalConnectSelections] - state.connectSelections (the SAME data Red/Blue's team-scoped computeConnectBonuses reads for its own "center" slot, read here globally for any credited singer instead)
 */
/** Applies one connector's pattern (anchored at `anchor`) to `contentNodes`,
 *  adding boosted value for each already-unlocked, singer-type-matching node
 *  it lands on. Shared helper for Yellow's two distinct connector sources -
 *  its own Content-area bridge connector and the (global) Center slot. */
function applyYellowConnectorPattern(contentNodes, unlockedSet, songSingerType, anchor, connectorInfo) {
  if (!connectorInfo?.boostPermil || !connectorInfo.pattern || !anchor) return 0;
  const byPosition = new Map();
  for (const node of contentNodes) byPosition.set(`${node.x},${node.y}`, node);
  let sum = 0;
  for (const offset of connectorInfo.pattern) {
    const posKey = `${anchor.x + (offset.x || 0)},${anchor.y + (offset.y || 0)}`;
    const node = byPosition.get(posKey);
    if (!node || node.singerType !== songSingerType) continue;
    if (!unlockedSet.has(posKey)) continue; // amplifies an already-unlocked node, same rule as Red/Blue
    sum += Math.ceil(Number(node.value) * (connectorInfo.boostPermil / 1000));
  }
  return sum;
}

export function computeYellowScoreBonus(
  greenYellowSelections,
  greenYellowBoardData,
  boardCategoriesData,
  songSingerCharacterIds,
  songSingerType,
  connectorSelections,
  cardConnectInfo,
  cardsById,
  cardPotentials,
  globalConnectSelections
) {
  if (!songSingerCharacterIds?.length || !songSingerType) return 0;
  let total = 0;
  for (const characterId of songSingerCharacterIds) {
    const variant = boardCategoriesData[characterId]?.greenYellowVariant;
    if (!variant) continue;
    const unlockedSet = greenYellowSelections[characterId];
    const contentNodes = greenYellowBoardData.variants[variant]?.contentScoreBonus || [];

    if (unlockedSet?.size) {
      for (const node of contentNodes) {
        if (node.singerType !== songSingerType) continue;
        const posKey = `${node.x},${node.y}`;
        if (!unlockedSet.has(posKey)) continue;
        total += Number(node.value);
      }
    }

    if (!unlockedSet?.size || !cardConnectInfo || !cardsById) continue;

    // Content's own dedicated bridge connector - anchored at THIS character's
    // own Content-area CONNECTION-node position (see docstring above for how
    // this was confirmed).
    const bridgeSetup = connectorSelections?.[characterId];
    if (bridgeSetup?.connectorCardId) {
      const connectorCard = cardsById[bridgeSetup.connectorCardId];
      const anchor = greenYellowBoardData.variants[variant]?.contentConnector?.[0];
      if (connectorCard) {
        const info = getConnectorInfo(connectorCard, bridgeSetup.connectorBloom || 0, cardConnectInfo, cardPotentials);
        total += applyYellowConnectorPattern(contentNodes, unlockedSet, songSingerType, anchor, info);
      }
    }

    // The Center slot - SAME underlying assignment Red/Blue's board editor
    // already uses (state.connectSelections[characterId].center), read here
    // globally (any credited singer, not just current unit members) rather
    // than duplicating a second "center" assignment - a character has ONE
    // Center connector, same as in the real game, and it contributes to
    // Yellow regardless of current team exactly like everything else Yellow
    // computes. This does NOT change Red/Blue's own team-scoped Overall
    // Power calculation (computeConnectBonuses) at all - that function is
    // untouched and still only reads this same data for current unit
    // members, as before.
    const centerSetup = globalConnectSelections?.[characterId]?.center;
    if (centerSetup?.connectorCardId) {
      const connectorCard = cardsById[centerSetup.connectorCardId];
      if (connectorCard) {
        const info = getConnectorInfo(connectorCard, centerSetup.connectorBloom || 0, cardConnectInfo, cardPotentials);
        total += applyYellowConnectorPattern(contentNodes, unlockedSet, songSingerType, { x: 0, y: 0 }, info);
      }
    }
  }
  return Math.min(100, total);
}

/** Merges two board-bonus-shaped objects (e.g. base board + connect bonuses) into one. */
export function mergeBoardBonuses(a, b) {
  const mergeStatMap = (m1, m2) => {
    const out = { ...m1 };
    for (const [cardId, stats] of Object.entries(m2)) {
      const existing = out[cardId] || { performance: 0, technique: 0, sense: 0 };
      out[cardId] = {
        performance: existing.performance + stats.performance,
        technique: existing.technique + stats.technique,
        sense: existing.sense + stats.sense,
      };
    }
    return out;
  };
  const mergeNumMap = (m1, m2) => {
    const out = { ...m1 };
    for (const [cardId, v] of Object.entries(m2)) out[cardId] = (out[cardId] || 0) + v;
    return out;
  };
  return {
    statFlat: mergeStatMap(a.statFlat, b.statFlat),
    statPermil: mergeStatMap(a.statPermil, b.statPermil),
    activationProbabilityPermil: mergeNumMap(a.activationProbabilityPermil, b.activationProbabilityPermil),
    cooldownShortenPermil: mergeNumMap(a.cooldownShortenPermil, b.cooldownShortenPermil),
    scoreSupportPermil: mergeNumMap(a.scoreSupportPermil, b.scoreSupportPermil),
    pointsSpent: { ...(a.pointsSpent || {}), ...(b.pointsSpent || {}) },
  };
}

/** Mutates a computeUnit() result in place, folding in board bonuses so every
 * existing panel (stats, actives, coverage, power) picks them up automatically.
 * Stat order of operations: card's own permil bonuses are already baked into
 * memberStats; board permil bonuses scale that same total again, then board
 * flat bonuses are added on top.
 */
export function applyBoardBonuses(result, boardBonuses) {
  for (const m of result.memberStats) {
    const permil = boardBonuses.statPermil[m.cardId];
    if (permil) {
      m.stats.performance = Math.round(m.stats.performance * (1 + permil.performance / 1000));
      m.stats.technique = Math.round(m.stats.technique * (1 + permil.technique / 1000));
      m.stats.sense = Math.round(m.stats.sense * (1 + permil.sense / 1000));
    }
    const flat = boardBonuses.statFlat[m.cardId];
    if (flat) {
      m.stats.performance += flat.performance;
      m.stats.technique += flat.technique;
      m.stats.sense += flat.sense;
    }
  }

  result.statTotals = result.memberStats.reduce(
    (acc, m) => ({
      performance: acc.performance + m.stats.performance,
      technique: acc.technique + m.stats.technique,
      sense: acc.sense + m.stats.sense,
    }),
    { performance: 0, technique: 0, sense: 0 }
  );

  result.actives.forEach((a, i) => {
    const cardId = result.memberStats[i].cardId;
    const actUp = boardBonuses.activationProbabilityPermil[cardId];
    // Remember the unboosted chance and the summed Activation Rate UP, so a
    // special skill window's Activation Rate add-on can join the SAME sum
    // (simulateActiveTimeline) instead of compounding on the boosted value.
    if (a.activationProbabilityPercent != null && a.baseActivationProbabilityPermil == null) {
      a.baseActivationProbabilityPermil = Math.round(a.activationProbabilityPercent * 10);
      a.activationProbabilityUpPermil = actUp || 0;
    }
    if (actUp && a.activationProbabilityPercent != null) {
      // Board "Activation Rate UP" is a RELATIVE multiplier on the card's own
      // chance, not added percentage points - the same law the Unit Score's
      // boosted pass uses (computeBoostedActiveSkillPercent):
      //   prob' = ceil(prob * (1000 + probUp) / 1000), in permil
      // e.g. 45% with a full Blue board (300) -> ceil(450*1.3) = 585 -> 58.5%,
      // not 75%. Integer-numerator form avoids float noise before the ceil.
      const basePermil = Math.round(a.activationProbabilityPercent * 10);
      // Capped at 100% - a chance can't go higher (2026-11-28; no current
      // card reaches it from board/passive alone, but stacking can).
      a.activationProbabilityPercent = Math.min(1000, Math.ceil((basePermil * (1000 + actUp)) / 1000)) / 10;
    }
    const freqUp = boardBonuses.cooldownShortenPermil[cardId];
    if (freqUp && a.coolTimeSeconds != null) {
      // The internal name is "cool time shorten" but the in-game description
      // text is "Activation Frequency UP X%" - it's a frequency increase, not
      // a direct time reduction. frequency = 1/cooldown, so:
      //   new_frequency = base_frequency * (1 + freqUp%)
      //   new_cooldown = 1 / new_frequency = base_cooldown / (1 + freqUp%)
      a.coolTimeSeconds = a.coolTimeSeconds / (1 + freqUp / 1000);
    }
  });

  return result;
}

/** Merges board-sourced (permil) and leader-sourced (percent, already
 *  resolved via computeLeaderScoreSupport) Score Support into the passive-
 *  derived Score Support map. leaderScoreSupportPercent is optional so
 *  existing callers that haven't been updated yet still work. */
export function mergeScoreSupport(passiveScoreSupport, boardScoreSupportPermil, leaderScoreSupportPercent) {
  const merged = { ...passiveScoreSupport };
  for (const [cardId, permil] of Object.entries(boardScoreSupportPermil)) {
    merged[cardId] = (merged[cardId] || 0) + permil / 10;
  }
  if (leaderScoreSupportPercent) {
    for (const [cardId, percent] of Object.entries(leaderScoreSupportPercent)) {
      merged[cardId] = (merged[cardId] || 0) + percent;
    }
  }
  return merged;
}

// ---------------------------------------------------------------------------
// HOLOMEM BOARD - CONNECT EFFECTS ("manually bounded" approach)
// Each card that has a skillTreeConnectEffectId can be placed as a connector
// in one of 3 slots on another character's board (center/leader/member),
// determined by its own area type. The connector's bloom level decides which
// boost tier applies (bloom 5 -> level 2, matching the real
// SKILL_TREE_CONNECT_EFFECT_LEVEL_UP potential unlock; below that -> level 1).
// The connector's nodeCount is a budget: the user allocates that many
// "boosted node" slots across the RECEIVING character's own board categories
// (within the matching area), and the top N already-unlocked nodes (by value)
// in each chosen category receive the % boost. Node identity/position
// matching is not attempted - this is the "manually bounded" tier.
// ---------------------------------------------------------------------------

/**
 * @param {object} connectorCard - the connecting character's card (member record)
 * @param {number} connectorBloom
 * @param {Record<string, object>} cardConnectInfo - card_connect_info.json
 * @param {object} cardPotentials - card_potentials.json, needed to resolve the real
 *        bloom-5 threshold (rarity-dependent) for the level-1 vs level-2 boost tier
 */
export function getConnectorInfo(connectorCard, connectorBloom, cardConnectInfo, cardPotentials) {
  const info = cardConnectInfo[connectorCard.cardId];
  if (!info) return null;
  const level = getSkillLevel(connectorCard, connectorBloom, cardPotentials, SKILL_LEVEL_TYPES.TREE_CONNECT) === 2 ? 2 : 1;
  const boostPermil = level === 2 ? info.boostPermilLevel2 : info.boostPermilLevel1;
  return { area: info.area, nodeCount: info.nodeCount, level, boostPermil, pattern: info.pattern };
}

/**
 * @param {Record<string, {center?:object, leader?:object, member?:object}>} connectSelections
 *        - receivingCharacterId -> per-slot { connectorCardId, connectorBloom }
 * @param {Record<string, object>} boardCategoriesData - board_categories.json (now includes `anchors`
 *        per character: {center:{x,y}, leader:{x,y}, member:{x,y}} - real connect-point positions)
 * @param {Record<string, Set<string>>} boardSelections - characterId -> Set of "x,y" unlocked position keys
 * @param {Record<string, object>} cardConnectInfo - card_connect_info.json (now includes `pattern`:
 *        relative offsets from the connector's own anchor)
 * @param {Record<string, object>} cardsById - members.json indexed by cardId
 * @param {object} cardPotentials - card_potentials.json (for bloom-level resolution)
 * @param {{characterId:string, cardId:string, isLeaderSlot:boolean, isUnitMember:boolean}[]} slots
 */
export function computeConnectBonuses(
  connectSelections,
  boardCategoriesData,
  boardSelections,
  cardConnectInfo,
  cardsById,
  cardPotentials,
  slots,
  songSingerCharacterIds,
  greenYellowSelections,
  greenYellowBoardData
) {
  const singerIds = songSingerCharacterIds || [];
  const statFlat = {};
  const statPermil = {};
  const activationProbabilityPermil = {};
  const cooldownShortenPermil = {};
  const scoreSupportPermil = {};

  const ensureStat = (map, cardId) => {
    if (!map[cardId]) map[cardId] = { performance: 0, technique: 0, sense: 0 };
    return map[cardId];
  };

  const applyValue = (cardId, type, value) => {
    switch (type) {
      case 'ALL_PARAMETER_UP': {
        const st = ensureStat(statFlat, cardId);
        st.performance += value;
        st.technique += value;
        st.sense += value;
        break;
      }
      case 'PERFORMANCE_UP':
        ensureStat(statFlat, cardId).performance += value;
        break;
      case 'TECHNIQUE_UP':
        ensureStat(statFlat, cardId).technique += value;
        break;
      case 'SENSE_UP':
        ensureStat(statFlat, cardId).sense += value;
        break;
      case 'ALL_PARAMETER_UP_PERMIL_UP': {
        const st = ensureStat(statPermil, cardId);
        st.performance += value;
        st.technique += value;
        st.sense += value;
        break;
      }
      case 'PERFORMANCE_UP_PERMIL_UP':
        ensureStat(statPermil, cardId).performance += value;
        break;
      case 'TECHNIQUE_UP_PERMIL_UP':
        ensureStat(statPermil, cardId).technique += value;
        break;
      case 'SENSE_UP_PERMIL_UP':
        ensureStat(statPermil, cardId).sense += value;
        break;
      case 'LIVE_ACTIVE_SKILL_ACTIVATION_PROBABILITY_UP_PERMIL_UP':
        activationProbabilityPermil[cardId] = (activationProbabilityPermil[cardId] || 0) + value;
        break;
      case 'LIVE_ACTIVE_SKILL_COOL_TIME_SHORTEN_PERMIL_UP':
        cooldownShortenPermil[cardId] = (cooldownShortenPermil[cardId] || 0) + value;
        break;
      case 'LIVE_ACTIVE_SKILL_EFFECT_UP_PERMIL_UP':
        scoreSupportPermil[cardId] = (scoreSupportPermil[cardId] || 0) + value;
        break;
    }
  };

  for (const slot of slots) {
    const config = connectSelections[slot.characterId];
    const charData = boardCategoriesData[slot.characterId];
    if (!config || !charData) continue;

    // Build a position -> node lookup once per receiving character (across
    // both leader and member areas - a pattern isn't restricted to "its own"
    // area, per the real game's behavior).
    const byPosition = new Map();
    for (const [key, nodes] of Object.entries(charData.categories)) {
      const [area, type] = key.split('|');
      nodes.forEach((n, index) => {
        const x = n.x || 0;
        const y = n.y || 0;
        byPosition.set(`${x},${y}`, { key, area, type, index, value: n.value, requiresSinger: !!n.requiresSinger });
      });
    }
    // Card(green)-area nodes, from the shared green_yellow_board.json layout
    // this character maps to (see greenYellowVariant) - kept in a SEPARATE
    // map, not merged into byPosition. Card/Content positions share the same
    // (x,y) coordinate space as Leader/Member (confirmed: all 31 of Suisei's
    // Card positions collide with existing Leader/Member positions) - they're
    // independent overlapping layers, not mutually exclusive slots, so a
    // single merged map would let one silently overwrite the other (this WAS
    // a real bug here - fixed by keeping them separate and checking both).
    // Content(yellow) score-bonus nodes are DELIBERATELY excluded here -
    // their song-dependent singerType matching doesn't fit this function's
    // simple "unlocked -> apply value" shape, so connector-boosted yellow
    // score-bonus is handled separately inside computeYellowScoreBonus instead.
    const byPositionCard = new Map();
    const greenYellowVariant = charData.greenYellowVariant;
    if (greenYellowVariant && greenYellowBoardData?.variants?.[greenYellowVariant]) {
      for (const n of greenYellowBoardData.variants[greenYellowVariant].card) {
        const shortType = n.effectType?.replace(SKILL_TREE_EFFECT_PREFIX, '');
        byPositionCard.set(`${n.x},${n.y}`, { area: 'card', type: shortType, value: Number(n.value), requiresSinger: false });
      }
    }

    for (const [slotType, setup] of Object.entries(config)) {
      if (!setup?.connectorCardId) continue;
      if (slotType === 'leader' && !slot.isLeaderSlot) continue;
      if (slotType === 'member' && !slot.isUnitMember) continue;

      const connectorCard = cardsById[setup.connectorCardId];
      if (!connectorCard) continue;
      const connectorInfo = getConnectorInfo(connectorCard, setup.connectorBloom || 0, cardConnectInfo, cardPotentials);
      if (!connectorInfo?.boostPermil || !connectorInfo.pattern) continue;

      const anchor = charData.anchors?.[slotType];
      if (!anchor || anchor.x == null) continue; // e.g. no member path resolvable

      const unlockedSet = boardSelections[slot.characterId];
      const greenUnlockedSet = greenYellowSelections?.[slot.characterId];
      const recipients = {
        leader: slots.filter((s) => s.isUnitMember).map((s) => s.cardId),
        member: [slot.cardId],
        card: [slot.cardId],
      };

      for (const offset of connectorInfo.pattern) {
        const px = anchor.x + (offset.x || 0);
        const py = anchor.y + (offset.y || 0);
        const posKey = `${px},${py}`;
        // Both maps checked independently - a pattern cell can legitimately
        // hit a Leader/Member node AND a Card node at the same (x,y), since
        // they're separate overlapping layers, not one shared position set.
        const candidates = [byPosition.get(posKey), byPositionCard.get(posKey)].filter(Boolean);
        for (const node of candidates) {
          const relevantUnlockedSet = node.area === 'card' ? greenUnlockedSet : unlockedSet;
          if (!relevantUnlockedSet?.has(posKey)) continue; // node exists but isn't unlocked - nothing to boost
          // A connector's pattern can extend beyond its own connect-slot's
          // "native" area (e.g. a Member-slot connector's pattern reaching a
          // Leader-area position). Leader-area nodes never contribute unless
          // this slot is actually the leader, regardless of which connect slot
          // the connector was assigned to - same rule as plain board nodes.
          if (node.area === 'leader' && !slot.isLeaderSlot) continue;
          if (node.requiresSinger && !singerIds.includes(slot.characterId)) continue;
          if (!recipients[node.area]) continue; // e.g. content-area - not modeled/reachable, but guard anyway

          const extraValue = Math.ceil(node.value * (connectorInfo.boostPermil / 1000));
          for (const cardId of recipients[node.area]) {
            applyValue(cardId, node.type, extraValue);
          }
        }
      }
    }
  }

  return { statFlat, statPermil, activationProbabilityPermil, cooldownShortenPermil, scoreSupportPermil };
}

const STAT_EFFECT_TYPES = {
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_PERFORMANCE_UP_PERMIL_UP: 'performance',
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_TECHNIQUE_UP_PERMIL_UP: 'technique',
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_SENSE_UP_PERMIL_UP: 'sense',
};
const ALL_PARAMETER_TYPE =
  'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_ALL_PARAMETER_UP_PERMIL_UP';
export const SCORE_SUPPORT_TYPE =
  'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_LIVE_ACTIVE_SKILL_EFFECT_UP_PERMIL_UP';

/**
 * Real, recipient-driven Passive Skill contribution to the Overall Power estimate.
 * Mirrors the original sheet's fitted-formula shape (LARGE() of qualifying members'
 * stats, minus a flat per-member offset, times the effect %) but uses ACTUAL passive
 * targeting (resolveEffectRecipients) instead of manually-entered Type/Stat/Bonus
 * columns. Score-Support-type effects are excluded here — per the sheet's own model,
 * they don't contribute to Overall Power (see computeScoreSupport instead).
 *
 * Same caveat as estimateOverallPower: the per-member offsets (2137/5, 5139/5) are
 * the original author's fitted constants, not datamined truth.
 */
/**
 * Real (non-fitted) Overall Power breakdown, matching the in-game "Unit Score
 * Details" screen's left-hand side. Each bucket is computed independently
 * against the unbuffed base stat (never stacking on another bucket's output),
 * matching the game's simple additive total.
 *
 * @param {object} result - computeUnit() output, AFTER applyBoardBonuses (so
 *        result.memberStats holds the final board/connect-buffed values).
 * @param {{cardId:string, stats:{performance,technique,sense}}[]} baseStats
 *        - the pre-board snapshot (level + bloom only) for the same 5 unit
 *        members, in the same order as result.memberStats.
 * @param {{cardId:string, stats:{performance,technique,sense}}[]} [memberOnlyBaseStats]
 *        - optional: a snapshot with ONLY member-area (blue) board nodes and
 *        the member-portion of connect patterns applied (no leader-area/red).
 *        When given, holomemBoardBonus splits into redBonus (leader-area
 *        nodes + leader-portion of connects - the delta between this and the
 *        fully-buffed result.memberStats) and blueBonus (member-area nodes +
 *        member-portion of connects - the delta between this and baseStats).
 *        Without it, holomemBoardBonus is still returned as their sum, but
 *        redBonus/blueBonus individually aren't meaningful (both 0/lumped).
 */
export function computeOverallPowerBreakdown(result, baseStats, memberOnlyBaseStats) {
  const baseByCardId = Object.fromEntries(baseStats.map((m) => [m.cardId, m.stats]));
  const memberOnlyByCardId = memberOnlyBaseStats ? Object.fromEntries(memberOnlyBaseStats.map((m) => [m.cardId, m.stats])) : null;

  // Per-member accumulators, keyed by cardId (per-member breakdown for
  // display/debugging). Member Power-Up Bonus does NOT use these: the game
  // rounds it per component on the team totals (see app.js
  // computeMemberPowerUpBonus).
  const perMember = {};
  const ensure = (cardId) => (perMember[cardId] ??= { cardId, memberParameter: 0, outfitSkill: 0, passiveSkill: 0, redBonus: 0, blueBonus: 0 });

  // Member Parameter: base (level + bloom, no board) stats, summed. Also
  // exposes each member's raw P/T/S individually (not just the summed
  // total) - Memory Bonus needs per-member-PER-STAT ceiling, matching the
  // Outfit/Passive Skill rounding rule, confirmed against the reverse-
  // engineering doc's worked example (112,960 x 5.6% ceil'd per-stat = 6,336,
  // vs 6,326 from a single aggregate round).
  let memberParameter = 0;
  const perMemberStats = [];
  for (const m of baseStats) {
    const total = m.stats.performance + m.stats.technique + m.stats.sense;
    memberParameter += total;
    ensure(m.cardId).memberParameter = total;
    perMemberStats.push({ cardId: m.cardId, performance: m.stats.performance, technique: m.stats.technique, sense: m.stats.sense });
  }

  // Blue Bonus: member-area board nodes + member-portion of connect patterns
  // (isolated via the memberOnly snapshot vs the pure base).
  // Red Bonus: leader-area nodes + leader-portion of connect patterns -
  // whatever's left when the fully-buffed result is diffed against the
  // blue-only snapshot instead of the pure base.
  let blueBonus = 0;
  let redBonus = 0;
  for (const m of result.memberStats) {
    const base = baseByCardId[m.cardId];
    if (!base) continue;
    const full = m.stats.performance + m.stats.technique + m.stats.sense;
    const pure = base.performance + base.technique + base.sense;
    const memberOnly = memberOnlyByCardId?.[m.cardId];
    let memberBlue, memberRed;
    if (memberOnly) {
      const memberOnlyTotal = memberOnly.performance + memberOnly.technique + memberOnly.sense;
      memberBlue = memberOnlyTotal - pure;
      memberRed = full - memberOnlyTotal;
    } else {
      memberBlue = full - pure; // no split possible - lump it all as before
      memberRed = 0;
    }
    blueBonus += memberBlue;
    redBonus += memberRed;
    const acc = ensure(m.cardId);
    acc.blueBonus = memberBlue;
    acc.redBonus = memberRed;
  }
  const holomemBoardBonus = blueBonus + redBonus;

  // Outfit Skill: the leader's own leader-skill stat buff (if any - some
  // leader skills are Score Support only, contributing 0 here but picked up
  // by computeLeaderScoreSupport() instead). Sum of roundup(affected stat *
  // bonus), per member per stat - not one roundup of the aggregated total,
  // since ceil(a)+ceil(b) generally != ceil(a+b). Iterates every leader
  // effect, not just the first, in case a future card has more than one.
  let outfitSkill = 0;
  if (result.leader?.conditionMet === true) {
    for (const leaderEffect of result.leader.effects || []) {
      const permil = Number(leaderEffect.valuePermil ?? 0);
      const bonus = permil / 1000;
      const isAllParam = leaderEffect.type?.includes('ALL_PARAMETER');
      const statKey = isAllParam
        ? null
        : leaderEffect.type?.includes('PERFORMANCE')
        ? 'performance'
        : leaderEffect.type?.includes('TECHNIQUE')
        ? 'technique'
        : leaderEffect.type?.includes('SENSE')
        ? 'sense'
        : null;
      if (!isAllParam && !statKey) continue; // not a stat-buff type (e.g. Score Support) - doesn't belong here
      for (const m of baseStats) {
        let contribution = 0;
        if (isAllParam) {
          contribution += Math.ceil(m.stats.performance * bonus);
          contribution += Math.ceil(m.stats.technique * bonus);
          contribution += Math.ceil(m.stats.sense * bonus);
        } else {
          contribution += Math.ceil(m.stats[statKey] * bonus);
        }
        outfitSkill += contribution;
        ensure(m.cardId).outfitSkill += contribution;
      }
    }
  }

  // Passive Skill: only the stat-boosting passive effect types (ALL/PERF/
  // TECH/SENSE _UP_PERMIL_UP) - Score Support is a different mechanic and
  // belongs to the Score Bonus side, not Overall Power. Same roundup-per-
  // member-per-stat rule as Outfit Skill.
  const STAT_KEY_BY_TYPE = {
    LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_PERFORMANCE_UP_PERMIL_UP: 'performance',
    LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_TECHNIQUE_UP_PERMIL_UP: 'technique',
    LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_SENSE_UP_PERMIL_UP: 'sense',
  };
  const ALL_PARAM_TYPE = 'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_ALL_PARAMETER_UP_PERMIL_UP';
  let passiveSkill = 0;
  for (const p of result.passives) {
    for (const effect of p.effects) {
      if (!effect.applies) continue;
      const statKey = STAT_KEY_BY_TYPE[effect.type];
      const isAllParam = effect.type === ALL_PARAM_TYPE;
      if (!statKey && !isAllParam) continue;
      const bonus = effect.valuePermil / 1000;
      for (const recipientId of effect.recipients) {
        const base = baseByCardId[recipientId];
        if (!base) continue;
        let contribution = 0;
        if (isAllParam) {
          contribution += Math.ceil(base.performance * bonus);
          contribution += Math.ceil(base.technique * bonus);
          contribution += Math.ceil(base.sense * bonus);
        } else {
          contribution += Math.ceil(base[statKey] * bonus);
        }
        passiveSkill += contribution;
        ensure(recipientId).passiveSkill += contribution;
      }
    }
  }

  return {
    memberParameter,
    outfitSkill,
    holomemBoardBonus,
    redBonus,
    blueBonus,
    passiveSkill,
    perMember: Object.values(perMember),
    perMemberStats,
  };
}

export function estimatePassivePower(passiveResults, memberStats) {
  const statsByCardId = Object.fromEntries(memberStats.map((m) => [m.cardId, m.stats]));
  let total = 0;

  for (const p of passiveResults) {
    for (const effect of p.effects) {
      if (!effect.applies) continue;
      if (effect.type === SCORE_SUPPORT_TYPE) continue; // doesn't contribute to Power

      const statKey = STAT_EFFECT_TYPES[effect.type];
      const isAllParam = effect.type === ALL_PARAMETER_TYPE;
      if (!statKey && !isAllParam) continue;

      const perMemberOffset = isAllParam ? 5139 / 5 : 2137 / 5;
      for (const recipientId of effect.recipients) {
        const stats = statsByCardId[recipientId];
        if (!stats) continue;
        const rawValue = isAllParam ? stats.performance + stats.technique + stats.sense : stats[statKey];
        const contribution = (rawValue - perMemberOffset) * (effect.valuePermil / 1000);
        total += contribution;
      }
    }
  }
  return Math.round(total);
}

/**
 * Real Score Support: total % boost to Active Skill score-effect that each unit
 * member receives from teammates' (or their own SELF-target) Score-Support-type
 * passives. This is a genuine gameplay mechanic (amplifies active skill Score Up %
 * when it fires), not a Power-estimate component — matches the sheet's separate
 * "Score Support" table, but computed from real targeting instead of manual entry.
 *
 * NOTE: does not yet include the leader's board-specific "Score Support UP" stat
 * (sheet's D16) — that requires the Holomem Board "which nodes are unlocked" UI,
 * not yet built.
 * @returns {Record<string, number>} cardId -> total Score Support percent received
 */
export function computeScoreSupport(passiveResults) {
  const support = {};
  for (const p of passiveResults) {
    for (const effect of p.effects) {
      if (!effect.applies || effect.type !== SCORE_SUPPORT_TYPE) continue;
      for (const recipientId of effect.recipients) {
        support[recipientId] = (support[recipientId] || 0) + effect.valuePermil / 10;
      }
    }
  }
  return support;
}

const PASSIVE_ACTIVATION_UP_TYPE =
  'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_LIVE_ACTIVE_SKILL_ACTIVATION_PROBABILITY_UP_PERMIL_UP';

/**
 * Activation Rate UP granted by teammates' passives (first seen on Luna 0121,
 * "main 14": +14% to 2 Cute members). Confirmed in-game (2026-11-25) to behave
 * exactly like board Activation Rate UP - a RELATIVE multiplier on the
 * recipient's own chance, prob' = ceil(prob * (1000 + up) / 1000) - so callers
 * add it to the board's activationProbabilityPermil map (sources sum).
 * @returns {Record<string, number>} cardId -> permil received (empty for units without such a passive)
 */
/**
 * Total Score Support granted by members' ACTIVE skills whose condition holds
 * (first seen Koyori 0124, "main 15": "With 2+ holoX, Grants Score Support
 * 15%"). Display/summary only. The scoring itself is WINDOW-GATED (working
 * model 2026-12-06, user's call until proven in-game): the grant applies only
 * in seconds the granter's own skill is ON, to every member ON then (itself too) -
 * in the Unit Score base pass (mag*(1+G)), the boosted pass (mag*(1+E+G)) and
 * the song coverage timeline. See meanOfTimeline / simulateActiveTimeline.
 * @returns {number} unit-wide Score Support percent to add to every member
 */
export function computeActiveScoreSupport(activeResults) {
  let total = 0;
  for (const a of activeResults || []) {
    // A gated-off active (activationConditionMet === false) grants nothing.
    if (a.activationConditionMet === false) continue;
    total += a.grantScoreSupportPercent || 0;
  }
  return total;
}

export function computePassiveActivationUp(passiveResults) {
  const up = {};
  for (const p of passiveResults) {
    for (const effect of p.effects) {
      if (!effect.applies || effect.type !== PASSIVE_ACTIVATION_UP_TYPE) continue;
      for (const recipientId of effect.recipients) {
        up[recipientId] = (up[recipientId] || 0) + effect.valuePermil;
      }
    }
  }
  return up;
}

/** Same idea as computeScoreSupport(), but for the leader's OWN leader-skill
 *  effects - checks both the main effect (10 cards have Score Support as
 *  their entire leader skill, e.g. Oozora Subaru's Vibrant Sun Splash!: +60%
 *  to the whole team, unconditional, no stat buff at all) and the additional
 *  effect (12 cards, e.g. Watame's Floatie Float Time: +25% once 2+
 *  Attribute-3 cards are in the deck, stacked on top of a stat buff). Most
 *  leader skills have neither and this returns {}. */
export function computeLeaderScoreSupport(leaderResult) {
  const support = {};
  if (!leaderResult) return support;
  for (const effect of [...(leaderResult.effects || []), ...(leaderResult.additionalEffects || [])]) {
    if (!effect.applies || effect.type !== SCORE_SUPPORT_TYPE) continue;
    for (const recipientId of effect.recipients) {
      support[recipientId] = (support[recipientId] || 0) + effect.valuePermil / 10;
    }
  }
  return support;
}

// ---------------------------------------------------------------------------
// UNIT SCORE - "Active Skill %" line of the in-game Unit Score Details panel.
// A completely separate simulator from simulateActiveTimeline() above: fixed
// synthetic 200-second timeline (not any real song's duration/fever seconds),
// probability-weighted MEAN per second (not "strongest wins"), no combo-gate
// onset handling yet (deferred, per product decision - see chat).
// ---------------------------------------------------------------------------

const UNIT_SCORE_TIMELINE_SECONDS = 200;
const ACTIVE_SCORE_UP_TYPE_SUFFIX = '_TYPE_SCORE_UP_PERMIL_UP';
const COMBO_GTE_TYPE = 'LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_COMBO_GTE';

/**
 * Per-card inputs for the Unit Score simulator, extracted from
 * computeUnit()'s activeResults - magnitude and probability converted to
 * PERMIL (the doc's convention: 95% = 950), matching the worked-example
 * numbers exactly (e.g. Lui: mag=950, prob=460, cooldown=21, duration=8).
 *
 * COMBO-GATE ONSET: a card whose enhanced magnitude sits behind a "Combo >=
 * N" condition doesn't use it for the whole timeline - only from t0 onward
 * (t0 = N/2, assuming 2 combo/sec; confirmed exactly at N=40 -> t0=20 against
 * real deck data, extrapolated for other N since the doc flags those as
 * untested). LIFE-gated and static deck-composition conditions are NOT
 * time-gated - life starts full (t=0) and composition is either true for the
 * whole run or not, matching computeUnit()'s existing effects resolution, so
 * only combo-gated cards get comboOnsetT/enhancedMagPermil set here; every
 * other card's magPermil is already the single correct value from
 * activeResults[i].effects, unchanged from before.
 *
 * @param {object[]} activeResults - computeUnit(...).actives, in unit order
 * @param {object[]} unitCards - the 5 unit member cards, same order
 * @returns {{cardId:string, magPermil:number, probPermil:number, cooldown:number, duration:number, comboOnsetT?:number, enhancedMagPermil?:number}[]}
 */
export function extractActiveSkillInputs(activeResults, unitCards) {
  return activeResults.map((a, i) => {
    const isComboGated = a.enhancedCondition?.type === COMBO_GTE_TYPE && a.enhancedConditionMet === 'assumed';
    const baseEffect = a.baseEffects?.find((e) => e.type.endsWith(ACTIVE_SCORE_UP_TYPE_SUFFIX));
    const scoreEffect = a.effects?.find((e) => e.type.endsWith(ACTIVE_SCORE_UP_TYPE_SUFFIX));

    const card = {
      cardId: unitCards[i].cardId,
      magPermil: scoreEffect ? Math.round(scoreEffect.valuePercent * 10) : 0,
      probPermil: Math.round((a.activationProbabilityPercent || 0) * 10),
      cooldown: a.coolTimeSeconds,
      duration: a.effectDurationSeconds,
    };

    if (isComboGated && baseEffect) {
      const enhancedEffect = a.enhancedEffects?.find((e) => e.type.endsWith(ACTIVE_SCORE_UP_TYPE_SUFFIX));
      card.magPermil = Math.round(baseEffect.valuePercent * 10); // base magnitude for t < onset
      card.enhancedMagPermil = enhancedEffect ? Math.round(enhancedEffect.valuePercent * 10) : card.magPermil;
      card.comboOnsetT = Number(a.enhancedCondition.threshold) / 2;
    }

    // Window-gated Score Support granted by this card's active (Koyori 0124):
    // while THIS card's skill is ON, every ON card's magnitude (its own too) gets +G.
    // Set only when the grant's condition holds (see meanOfTimeline).
    if (a.grantScoreSupportPercent > 0 && a.activationConditionMet !== false) {
      card.grantPermil = Math.round(a.grantScoreSupportPercent * 10);
    }

    return card;
  });
}

/**
 * Whether a card's active skill is ON at integer second t, per the doc's
 * definition: ON(card) = seconds t with k*cooldown <= t < k*cooldown+duration
 * for some integer k >= 1 (first activation at t=cooldown, not t=0 - matches
 * the coverage table's existing convention elsewhere in this file).
 */
function isActiveOnAt(card, t) {
  if (!card.cooldown || !card.duration) return false;
  const k = Math.floor(t / card.cooldown);
  for (const kk of [k, k + 1]) {
    if (kk < 1) continue;
    const start = kk * card.cooldown;
    if (t >= start && t < start + card.duration) return true;
  }
  return false;
}

/** The magnitude a card contributes at second t, applying the combo-gate
 *  onset law when the card is combo-gated (see extractActiveSkillInputs). */
function magAt(card, t) {
  if (card.comboOnsetT != null && t >= card.comboOnsetT) return card.enhancedMagPermil;
  return card.magPermil;
}

/**
 * Base-pass Active Skill % - the doc's core formula:
 *   v(t) = Σ_ON(mag(t)*prob) / max(1000, Σ_ON prob), per second
 *   Active = ceil(mean of v(1..200))
 *
 * ACTIVE-GRANTED SCORE SUPPORT (Koyori 0124, Polka 0127: "with 2+ X members,
 * grants Score Support G%"). Confirmed in-game on two units (2026-12-07 Koyori
 * check #2: 66.5%; 2026-12-20 Polka check #3: 74.8% + Special 43.1%): the grant
 * is NOT a +G on every skill that is on (that over-shot both by 1+ point). It is
 * added like an expected value, weighted by the granter's own activation chance:
 *   X = Σ_granters Σ_{t: granter ON} pK/1000 × G/1000 × v_off(t) / 200
 *   Active = ceil(mean(v_off) + X)
 * where v_off(t) is the ordinary grant-free v(t) (the granter's own skill
 * included) and there is no per-card rounding. The grant does NOT touch the
 * boosted pass, so the Outfit/Passive/Holomem Board lines are unchanged by it
 * (owner-confirmed 2026-12-29): callers apportion the boost against
 * `activeOffPermil`, and Special uses `activePermil` (grant included).
 * @param {ReturnType<typeof extractActiveSkillInputs>} cards
 * @returns {{activePermil:number, activePercent:number, activeOffPermil:number, grantPermil:number, perSecond:{t:number, v:number}[], meanRaw:number}}
 */
export function computeBaseActiveSkillPercent(cards) {
  const { perSecond, meanRaw } = meanOfTimeline(cards);
  let grantSum = 0;
  for (const g of cards) {
    if (!(g.grantPermil > 0)) continue;
    for (const { t, v } of perSecond) {
      if (isActiveOnAt(g, t)) grantSum += (g.probPermil / 1000) * (g.grantPermil / 1000) * v;
    }
  }
  const grantPermil = grantSum / UNIT_SCORE_TIMELINE_SECONDS;
  const activePermil = Math.ceil(meanRaw + grantPermil);
  const activeOffPermil = Math.ceil(meanRaw);
  return { activePermil, activePercent: activePermil / 10, activeOffPermil, grantPermil, perSecond, meanRaw };
}

/** Shared v(t)-over-200-seconds core, used by both the base and boosted
 *  passes - identical formula, just fed different (mag,prob,cooldown) sets.
 *  Grant-free: active-granted Score Support is added afterwards by
 *  computeBaseActiveSkillPercent. */
function meanOfTimeline(cards) {
  const perSecond = [];
  let sum = 0;
  for (let t = 1; t <= UNIT_SCORE_TIMELINE_SECONDS; t++) {
    let sumMagProb = 0;
    let sumProb = 0;
    for (const c of cards) {
      if (!isActiveOnAt(c, t)) continue;
      sumMagProb += magAt(c, t) * c.probPermil;
      sumProb += c.probPermil;
    }
    const v = sumMagProb / Math.max(1000, sumProb);
    perSecond.push({ t, v });
    sum += v;
  }
  return { perSecond, meanRaw: sum / UNIT_SCORE_TIMELINE_SECONDS };
}

/**
 * Boosted pass (doc section 6): rerun the same 200s timeline with boosted
 * per-card parameters reflecting Outfit+Passive+Board Score Support (E),
 * board activation-probability nodes (probUp), and board cooldown-shorten
 * nodes (shorten):
 *   mag' = ceil(mag * (1 + E/1000))
 *   prob' = ceil(prob * (1 + probUp/1000))
 *   cd' = cooldown / (1 + shorten/1000)
 * E is exactly the site's existing merged `scoreSupport` map (mergeScoreSupport
 * already combines leader/passive/board Score Support into one number per
 * card) - no new resolution needed, confirmed against the datamine that
 * LIVE_ACTIVE_SKILL_EFFECT_UP_PERMIL_UP board nodes are exclusively
 * SET_LIVE_LEADER-triggered, matching the doc's "leader-scope only" E_board.
 *
 * @param {ReturnType<typeof extractActiveSkillInputs>} baseCards
 * @param {Record<string, number>} scoreSupportPercent - E(card), percent (not permil)
 * @param {Record<string, number>} probUpPermil - board activation-probability-up nodes, per cardId
 * @param {Record<string, number>} shortenPermil - board cooldown-shorten nodes, per cardId
 * @returns {{boostedPermil:number, boostedPercent:number, perSecond:{t:number,v:number}[], meanRaw:number, boostedCards:object[]}}
 */
export function computeBoostedActiveSkillPercent(baseCards, scoreSupportPercent, probUpPermil, shortenPermil) {
  const boostedCards = baseCards.map((c) => {
    const E = Math.round((scoreSupportPercent[c.cardId] || 0) * 10); // percent -> permil
    const probUp = probUpPermil[c.cardId] || 0;
    const shorten = shortenPermil[c.cardId] || 0;
    const boosted = {
      cardId: c.cardId,
      // integer-numerator arithmetic throughout - "mag * (1 + E/1000)" as
      // written accumulates floating-point noise (1200*(1+680/1000) comes
      // out 2016.0000000000002 in JS, one ULP over the exact integer 2016,
      // which then wrongly ceils to 2017). "(mag*(1000+E))/1000" does the
      // same math with a single division at the end and lands exactly on
      // 2016 - confirmed against the doc's worked example after this fix.
      magPermil: Math.ceil((c.magPermil * (1000 + E)) / 1000),
      probPermil: Math.min(1000, Math.ceil((c.probPermil * (1000 + probUp)) / 1000)), // capped at 100%
      cooldown: (c.cooldown * 1000) / (1000 + shorten),
      duration: c.duration,
      boostE: E,
      baseMagPermil: c.magPermil,
    };
    // "the same time-gated magnitude feeds the boosted pass" - the combo-gate
    // onset still applies here, with E boosting whichever of base/enhanced is
    // active at that second.
    if (c.comboOnsetT != null) {
      boosted.comboOnsetT = c.comboOnsetT;
      boosted.enhancedMagPermil = Math.ceil((c.enhancedMagPermil * (1000 + E)) / 1000);
      boosted.baseEnhancedMagPermil = c.enhancedMagPermil;
    }
    return boosted;
  });
  const { perSecond, meanRaw } = meanOfTimeline(boostedCards);
  const boostedPermil = Math.ceil(meanRaw);
  return { boostedPermil, boostedPercent: boostedPermil / 10, perSecond, meanRaw, boostedCards };
}

/**
 * Adams' divisor apportionment (doc section 6): allocates an integer target
 * total across N quotas such that every nonzero-quota line gets ceil(quota/D)
 * for a single shared divisor D, chosen so the lines sum EXACTLY to the
 * target. Guarantees every nonzero line is allocated >= 1 (Adams' defining
 * property - it rounds UP, unlike Hamilton/Jefferson's methods). Zero-quota
 * lines are excluded entirely (not "visible") and always get 0.
 *
 * Implementation: sum(ceil(q_i/D)) is a non-increasing step function of D,
 * so binary-search D until the sum matches the target exactly.
 *
 * @param {number[]} quotas - one per line (0 for a line that doesn't apply)
 * @param {number} target - the integer total the lines must sum to (Boost)
 * @returns {number[]} integer allocation per line, same order/length as quotas, summing to target
 */
export function adamsApportionment(quotas, target) {
  const result = quotas.map(() => 0);
  const nonzero = quotas.map((q, i) => ({ q, i })).filter((x) => x.q > 0);
  if (nonzero.length === 0 || target <= 0) return result;

  let lo = 0;
  let hi = Math.max(...nonzero.map((x) => x.q)); // at D=hi, the largest quota's line gets ceil(1)=1
  const sumAt = (D) => nonzero.reduce((s, x) => s + Math.ceil(x.q / D), 0);

  // sumAt(lo=0) is +Infinity (division by 0), sumAt(hi) = however many lines
  // that is (each >=1). If target is below that floor, clamp - can't go
  // lower than 1 per visible line (matches "every visible line >= 1").
  const floor = sumAt(hi);
  if (target <= floor) {
    for (const x of nonzero) result[x.i] = 1;
    return result;
  }

  for (let iter = 0; iter < 200; iter++) {
    const mid = (lo + hi) / 2;
    if (mid === lo || mid === hi) break; // float precision floor reached
    if (sumAt(mid) > target) lo = mid;
    else hi = mid;
  }
  for (const x of nonzero) result[x.i] = Math.ceil(x.q / hi);
  return result;
}

/**
 * Computes the three Outfit/Passive/Board quotas (doc section 6) from raw
 * per-card inputs, ready to feed into adamsApportionment() alongside Boost.
 * w(card) uses BASE mag/prob but the BOOSTED cooldown's ON-count ("the
 * shortened lattice") - this mixed base/boosted convention is explicit in
 * the doc and easy to get wrong.
 *
 * @param {ReturnType<typeof extractActiveSkillInputs>} baseCards
 * @param {object[]} boostedCards - from computeBoostedActiveSkillPercent(...).boostedCards
 * @param {Record<string,number>} outfitPercent - E_outfit per card, PERCENT (computeLeaderScoreSupport() output)
 * @param {Record<string,number>} passivePercent - E_passive per card, PERCENT (computeScoreSupport() output)
 * @param {Record<string,number>} boardPermil - E_board per card, PERMIL (computeBoardBonuses(...).scoreSupportPermil)
 * @param {Record<string,number>} probUpPermil
 * @param {Record<string,number>} shortenPermil
 * @returns {{qOutfit:number, qPassive:number, qBoard:number, W:number}}
 */
export function computeBoostQuotas(baseCards, boostedCards, outfitPercent, passivePercent, boardPermil, probUpPermil, shortenPermil, passiveProbUpPermil = {}) {
  const boostedByCardId = Object.fromEntries(boostedCards.map((c) => [c.cardId, c]));
  const w = {};
  let W = 0;
  for (const c of baseCards) {
    const boosted = boostedByCardId[c.cardId];
    let onCount = 0;
    for (let t = 1; t <= UNIT_SCORE_TIMELINE_SECONDS; t++) {
      if (isActiveOnAt({ cooldown: boosted.cooldown, duration: boosted.duration }, t)) onCount++;
    }
    // w(card) uses a single "mag" per the doc, but a combo-gated card's
    // magnitude is time-varying - not addressed by either worked example.
    // Using the enhanced value here (applies for 180 of the 200 seconds,
    // vs 20 at base) as the more representative single figure; genuinely
    // untested against real data for this specific combination.
    const cardMag = c.comboOnsetT != null ? c.enhancedMagPermil : c.magPermil;
    w[c.cardId] = cardMag * c.probPermil * onCount;
    W += w[c.cardId];
  }

  // E_outfit is uniform across the whole team when it applies at all - any
  // nonzero entry gives the right value.
  const eOutfitPercent = Math.max(0, ...Object.values(outfitPercent).map((v) => v || 0));
  const qOutfit = eOutfitPercent * 10 * W; // percent -> permil to match doc's permil quotas

  let qPassive = 0;
  let weightedBoard = 0;
  let weightedProbUp = 0;
  let weightedShorten = 0;
  for (const c of baseCards) {
    const cardW = w[c.cardId];
    qPassive += (passivePercent[c.cardId] || 0) * 10 * cardW; // percent -> permil
    // Passive Activation Rate UP (Luna 0121) is credited to the Passive line,
    // linearly like Score Support passives; probUpPermil stays board-only.
    // The in-game line attribution is unverified; the boosted-pass TOTAL uses
    // board + passive together (see computeUnitScoreBreakdown in app.js).
    qPassive += (passiveProbUpPermil[c.cardId] || 0) * cardW;
    weightedBoard += (boardPermil[c.cardId] || 0) * cardW;
    weightedProbUp += (probUpPermil[c.cardId] || 0) * cardW;
    weightedShorten += (shortenPermil[c.cardId] || 0) * cardW;
  }
  const eBar = W > 0 ? weightedBoard / W : 0;
  const pBar = W > 0 ? weightedProbUp / W : 0;
  const sBar = W > 0 ? weightedShorten / W : 0;
  const qBoard = 1000 * W * ((1 + eBar / 1000) * (1 + pBar / 1000) * (1 + sBar / 1000) - 1);

  return { qOutfit, qPassive, qBoard, W };
}

/**
 * Bridges computeUnit()'s specialResults into computeSpecialSkillLine()'s
 * input shape (percent -> permil, field renames). A member with no special
 * skill contributes magPermil=0, correctly skipped by computeSpecialSkillLine.
 * @param {object[]} specialResults - computeUnit(...).specials, in unit order
 */
export function extractSpecialSkillInputs(specialResults) {
  return specialResults.map((s) => ({
    magPermil: s.supportBonusPercent ? Math.round(s.supportBonusPercent * 10) : 0,
    durationSeconds: s.effectDurationSeconds || 0,
    riderPermil: s.activationRateUpPercent ? Math.round(s.activationRateUpPercent * 10) : 0,
  }));
}

/**
 * Special Skill line (doc section 5):
 *   pool = Σ specials(magS * durS * (1 + riderS/2000))
 *   Special = ceil(Active * pool / 120,000)
 * riderS (the special's own activation-rate-up bonus, from
 * additionalEffects) counts at HALF value (divide by 2000, not 1000).
 * Special multiplies the ACTIVE line, not the boosted one.
 *
 * The SPECIAL GATE-RIDER law (a special loses its rider, but keeps its
 * magnitude, when its own deck-composition condition isn't met) is NOT
 * implemented - deferred as a minor accuracy gap, per product decision.
 * Every special's rider is included in full regardless of its condition.
 *
 * @param {number} activePermil - the base-pass Active Skill line, in PERMIL (computeBaseActiveSkillPercent(...).activePermil)
 * @param {{magPermil:number, durationSeconds:number, riderPermil:number}[]} specials - one entry per unit member's special skill (magPermil=0 or entry omitted if the card has none)
 * @returns {{specialPermil:number, specialPercent:number, pool:number}}
 */
export function computeSpecialSkillLine(activePermil, specials) {
  let pool = 0;
  for (const s of specials) {
    if (!s.magPermil || !s.durationSeconds) continue;
    const rider = s.riderPermil || 0;
    pool += (s.magPermil * s.durationSeconds * (2000 + rider)) / 2000; // integer-numerator form of magS*durS*(1+riderS/2000)
  }
  const specialPermil = Math.ceil((activePermil * pool) / 120000);
  return { specialPermil, specialPercent: specialPermil / 10, pool };
}

/**
 * Second-by-second simulation of Active Skill coverage across a song, mirroring
 * the original sheet's model (rows 60-241): each member's active skill is assumed
 * to fire deterministically every `coolTimeSeconds`, staying active for
 * `effectDurationSeconds` each time (a best-case coverage envelope, not a dice-roll
 * simulation of the real activation %). Score Support and Special Skill overlap
 * combine MULTIPLICATIVELY with the base bonus, per the sheet's own formula:
 *   finalBonus = baseBonus * (1 + (scoreSupport + specialOverlapBonus) / 100)
 * This stacking behavior is the original author's assumption, not confirmed
 * against real game mechanics.
 *
 * @param {object[]} activeResults - unitEngine.computeUnit(...).actives, in unit order
 * @param {object[]} specialResults - unitEngine.computeUnit(...).specials, in unit order
 * @param {object[]} unitCards - the 5 unit member cards, same order as above
 * @param {Record<string,number>} scoreSupport - output of computeScoreSupport(...)
 * @param {number[]} feverSeconds - the song's 5 fever timestamps (special skill activation times)
 * @param {number} durationSeconds - song length
 * @returns {{t:number, perMember:{cardId:string,active:boolean,effectiveBonus:number,baseBonus:number,totalSupportBonus:number,activationChance:number|null,activationStart:number|null,unitIndex:number}[], maxBonus:number, winnerCardId:string|null, inSpecialWindow:boolean, noBonusDuringSpecial:boolean}[]}
 */
export function simulateActiveTimeline({
  activeResults,
  specialResults,
  unitCards,
  scoreSupport,
  feverSeconds,
  durationSeconds,
}) {
  const points = [];

  for (let t = 0; t <= Math.round(durationSeconds); t++) {
    // Which (if any) member's special skill window covers this second, and its
    // support-bonus contribution (first match wins, mirroring the sheet's IF-chain;
    // fever windows rarely overlap in practice).
    let specialBonus = 0;
    let inSpecialWindow = false;
    let specialWindowIndex = -1;
    for (let j = 0; j < specialResults.length; j++) {
      const start = feverSeconds[j];
      const dur = specialResults[j]?.effectDurationSeconds;
      if (start != null && dur != null && t >= start && t < start + dur) {
        specialBonus = specialResults[j].supportBonusPercent || 0;
        inSpecialWindow = true;
        specialWindowIndex = j;
        break;
      }
    }

    // Window-gated active-granted Score Support (Koyori 0124, Polka 0127): when the
    // granter's skill is ON (this timeline assumes every skill fires), +G% to every
    // active member, the granter included. (The Unit Score instead weights the grant
    // by the granter's activation chance - see computeBaseActiveSkillPercent.)
    const isOn = (a) => (a.coolTimeSeconds && a.effectDurationSeconds ? t >= a.coolTimeSeconds && t % a.coolTimeSeconds < a.effectDurationSeconds : false);
    let grantOn = 0;
    for (const a of activeResults) if (a.grantScoreSupportPercent > 0 && a.activationConditionMet !== false && isOn(a)) grantOn += a.grantScoreSupportPercent;

    const perMember = activeResults.map((a, i) => {
      const cardId = unitCards[i].cardId;
      const cooldown = a.coolTimeSeconds;
      const dur = a.effectDurationSeconds;
      const scoreEffect = a.effects?.find((e) => e.type.endsWith('_TYPE_SCORE_UP_PERMIL_UP'));
      const baseBonus = scoreEffect ? scoreEffect.valuePercent : 0;
      const active = cooldown && dur ? t >= cooldown && t % cooldown < dur : false;
      const grant = grantOn; // the granter's own skill is boosted too
      const support = (scoreSupport[cardId] || 0) + grant;
      const effectiveBonus = active ? baseBonus * (1 + (support + specialBonus) / 100) : 0;

      const specialActivationUp = inSpecialWindow
        ? specialResults[specialWindowIndex]?.activationRateUpPercent || 0
        : 0;
      // A special's Activation Rate add-on is ADDED to the card's other
      // Activation Rate UP (boards, connects, passives) and the sum is applied
      // once to the base chance - the same law every other source follows:
      //   chance = min(100%, ceil(base * (1000 + boardUp + specialUp) / 1000))
      // (user's call 2026-11-28; it used to multiply the already-boosted chance,
      // which compounded: 55% x 1.4 x 1.4 = 107.8%). Capped at 100%.
      // Unverified in-game, like the add-on itself.
      let activationChance = null;
      if (active) {
        if (specialActivationUp && a.baseActivationProbabilityPermil != null) {
          const upPermil = (a.activationProbabilityUpPermil || 0) + Math.round(specialActivationUp * 10);
          activationChance = Math.min(1000, Math.ceil((a.baseActivationProbabilityPermil * (1000 + upPermil)) / 1000)) / 10;
        } else {
          activationChance = Math.min(100, Math.round((a.activationProbabilityPercent || 0) * (1 + specialActivationUp / 100) * 100) / 100);
        }
      }

      // When this member's current activation window began (the start of this
      // specific cooldown cycle) - used to break ties: earlier activation wins.
      const activationStart = active ? t - (t % cooldown) : null;

      return {
        cardId,
        active,
        effectiveBonus,
        baseBonus,
        totalSupportBonus: support + specialBonus,
        activationChance,
        activationStart,
        unitIndex: i,
      };
    });

    const maxBonus = Math.max(0, ...perMember.map((m) => m.effectiveBonus));
    const winnerCardId = resolveWinner(perMember);
    points.push({
      t,
      perMember,
      maxBonus,
      winnerCardId,
      inSpecialWindow,
      noBonusDuringSpecial: inSpecialWindow && maxBonus === 0,
    });
  }

  return points;
}

/**
 * Resolves which member's active-skill bonus actually applies this second when
 * multiple are active at once: highest effective bonus wins; on a tie, whichever
 * activation started earlier wins; if both started in the same second, earlier
 * performance/unit order (leader-adjacent first) wins. Confirmed rule, not a guess.
 */
export function resolveWinner(perMember) {
  const candidates = perMember.filter((m) => m.active && m.effectiveBonus > 0);
  if (!candidates.length) return null;
  let winner = candidates[0];
  for (const m of candidates.slice(1)) {
    if (
      m.effectiveBonus > winner.effectiveBonus ||
      (m.effectiveBonus === winner.effectiveBonus && m.activationStart < winner.activationStart) ||
      (m.effectiveBonus === winner.effectiveBonus &&
        m.activationStart === winner.activationStart &&
        m.unitIndex < winner.unitIndex)
    ) {
      winner = m;
    }
  }
  return winner.cardId;
}

// ---------------------------------------------------------------------------
// Theoretical max score (all-PERFECT_PLUS) per-second calculation
// ---------------------------------------------------------------------------

/** PERFECT_PLUS scoreCoefficientPermilMultiply per note type, from LiveNote.json.
 *  Same value regardless of critical/non-critical - the game's note-scoring
 *  table has no separate critical dimension, only note type x judgement. */
export const NOTE_WEIGHTS_PERFECT_PLUS = {
  T: 1000, // tap
  F: 1050, // flick
  LS: 1000, // long start
  LE: 1000, // long end
  LFE: 1000, // long flick end
  LR: 100, // long relay
  LC: 100, // long hold/continuation
};

// LiveCombo.json's live_combo-1 curve (used by every song): +1% per 100 combo, capped at +10% from 1000+.
const COMBO_BONUS_BREAKPOINTS = [
  [1000, 0.1],
  [900, 0.09],
  [800, 0.08],
  [700, 0.07],
  [600, 0.06],
  [500, 0.05],
  [400, 0.04],
  [300, 0.03],
  [200, 0.02],
  [100, 0.01],
  [0, 0],
];
export function comboBonusAt(cumulativeCombo) {
  for (const [threshold, bonus] of COMBO_BONUS_BREAKPOINTS) {
    if (cumulativeCombo >= threshold) return bonus;
  }
  return 0;
}

// Fixed per product decision - the Content(Yellow)-area "song/singer-specific"
// board bonus is assumed maxed rather than computed from real node selections.
export const SKILL_TREE_BONUS = 0.1;

function strippedTypeCode(code) {
  return code.endsWith('!') ? code.slice(0, -1) : code;
}

/**
 * Chart score multiplier K (game client 1.3.0, added 2026-12-01; community finding confirmed against
 * the "main 14" data): K = MusicDifficultyChart.scoreCoefficientPermyriadMultiply / 10000 as a
 * float32, multiplied into each note's score right after (1 + Yellow), before the note's ceil:
 *   ceil(OP × 2.3 × MC / weights × w × (1 + combo) × (1 + skill) × (1 + Yellow) × K)
 * Same K on all four difficulties of a song so far; 10000 (K = 1, no change) on every other chart.
 */
export function chartScoreMultiplier(scoreCoefficientPermyriad = 10000) {
  const p = Number(scoreCoefficientPermyriad);
  return Number.isFinite(p) && p > 0 && p !== 10000 ? Math.fround(p / 10000) : 1;
}

/**
 * Theoretical-maximum (every note PERFECT_PLUS) per-second score:
 *   NoteScore = ceil(deckPower * 2.3 * musicCoefficient / totalChartWeight
 *                     * judgementCoefficient[type] * (1+comboBonus) * (1+skillBonus) * (1+skillTreeBonus) * K)
 *   K = the chart's own multiplier (chartScoreMultiplier; 1 on almost every chart)
 *   musicCoefficient = 1 + (liveScoreCoefficientPermil/1000) * (difficultyLevel - 5)
 * skillBonus is read straight from the coverage timeline's maxBonus (already
 * "strongest active skill wins", already includes score support multiplicatively).
 * comboBonus uses the cumulative note count at the START of each second for
 * every note in that second - an approximation on the rare second that
 * crosses a 100-combo threshold mid-second, exact otherwise (per-second data
 * doesn't preserve note-by-note order within a second).
 *
 * totalChartWeight is passed in rather than derived from noteDensityEntries -
 * it must include chart-wide notes that the per-second display data omits
 * (slide relay points with critical=None, which don't independently earn
 * combo but still occupy a slot in the PERFECT_PLUS coefficient pool -
 * confirmed against a real in-game score discrepancy, see note_density
 * generation script). Summing noteDensityEntries directly under-counts.
 *
 * @param {object[]} timeline - simulateActiveTimeline() output (gives maxBonus per second)
 * @param {(number[]|undefined)[]} noteDensityEntries - per-second [count, {code:count}] from note_density/{musicId}.json's perSecond array, for the chosen difficulty
 * @param {number} deckPower - Overall Power total (memberParameter+outfitSkill+passiveSkill+holomemBoardBonus+memoryBonus+powerUpBonus)
 * @param {number} liveScoreCoefficientPermil - song's own coefficient (Music.json)
 * @param {number} difficultyLevel - numeric difficulty rating for the chosen difficulty
 * @param {number} totalChartWeight - from note_density/{musicId}.json's totalChartWeight field, for the chosen difficulty
 * @param {number} [skillTreeBonus] - Yellow (Content-area) bonus as a fraction (0.1 = 10%); defaults to the
 *        assumed-maxed SKILL_TREE_BONUS. Only the Challenge Live page passes a real per-song value.
 * @param {number} [scoreCoefficientPermyriad] - the chart's own score multiplier (game client 1.3.0;
 *        MusicDifficultyChart.scoreCoefficientPermyriadMultiply, music.json
 *        `scoreCoefficientPermyriad[difficulty]`, default 10000 = ×1). Applied LAST in each note's
 *        chain, right after (1 + Yellow) and before the ceil, as the client does (see
 *        chartScoreMultiplier). Only 5 charts differ in "main 14" (the Christmas songs).
 * @returns {{perSecond:{t:number,score:number}[], totalChartWeight:number, musicCoefficient:number, grandTotal:number}}
 */
export function computeScoreTimeline(
  timeline,
  noteDensityEntries,
  deckPower,
  liveScoreCoefficientPermil,
  difficultyLevel,
  totalChartWeight,
  skillTreeBonus = SKILL_TREE_BONUS,
  scoreCoefficientPermyriad = 10000
) {
  const musicCoefficient = 1 + (liveScoreCoefficientPermil / 1000) * (difficultyLevel - 5);
  const chartK = chartScoreMultiplier(scoreCoefficientPermyriad);

  const baseFactor = totalChartWeight > 0 ? (deckPower * 2.3 * musicCoefficient) / totalChartWeight : 0;

  /** Score for one second at a given skillBonus (0-100 scale, i.e. 60 = +60%),
   *  summed across every note-type in that second - shared by both the
   *  winner-based total and each member's own hypothetical score. */
  function secondScoreAt(entry, comboBonus, skillBonusPercent) {
    if (!entry || !entry[0] || !entry[1]) return 0;
    const skillBonus = (skillBonusPercent || 0) / 100;
    let total = 0;
    for (const [code, count] of Object.entries(entry[1])) {
      const weight = NOTE_WEIGHTS_PERFECT_PLUS[strippedTypeCode(code)] || 0;
      const noteScore = Math.ceil(baseFactor * weight * (1 + comboBonus) * (1 + skillBonus) * (1 + skillTreeBonus) * chartK);
      total += noteScore * count;
    }
    return total;
  }

  let cumulativeCombo = 0;
  let grandTotal = 0;
  const perSecond = [];
  const perMemberScores = {}; // cardId -> [{t, score}], using that member's OWN effectiveBonus (0 if inactive that second)
  for (const point of timeline) {
    const entry = noteDensityEntries[point.t];
    const comboBonus = comboBonusAt(cumulativeCombo);

    const secondScore = secondScoreAt(entry, comboBonus, point.maxBonus);

    for (const m of point.perMember) {
      const memberScore = secondScoreAt(entry, comboBonus, m.effectiveBonus);
      (perMemberScores[m.cardId] ??= []).push({ t: point.t, score: memberScore });
    }

    if (entry && entry[0] > 0) cumulativeCombo += entry[0];
    grandTotal += secondScore;
    perSecond.push({ t: point.t, score: secondScore });
  }

  return { perSecond, totalChartWeight, musicCoefficient, grandTotal, perMemberScores };
}

/**
 * @param {object} statTotals - {performance, technique, sense} summed across the unit
 * @param {{buffStat:string, buffScorePercent:number, conditionMet:boolean}} leaderBuff
 *        - buffStat: 'performance'|'technique'|'sense'|'all'
 * @param {number} manualBoardBonus - Holomem Board Bonus (still requires manual input;
 *        automating this from skilltree.json needs a "which nodes has the player
 *        unlocked" UI, not yet built)
 * @param {number} manualMemoryBonus
 * @param {number} manualPowerUpBonus
 */
export function estimateOverallPower({
  statTotals,
  leaderBuff,
  passivePowerEstimate = 0, // see NOTE below
  manualBoardBonus = 0,
  manualMemoryBonus = 0,
  manualPowerUpBonus = 0,
}) {
  const totalStat = statTotals.performance + statTotals.technique + statTotals.sense;

  // Member Parameter = N18 - 5319
  const memberParameter = totalStat - 5319;

  // Outfit Skill (leader buff contribution)
  let outfitSkill = 0;
  if (leaderBuff?.conditionMet) {
    if (leaderBuff.buffStat === 'all') {
      outfitSkill = Math.ceil((totalStat * leaderBuff.buffScorePercent) / 100);
    } else {
      const statSum = statTotals[leaderBuff.buffStat] ?? 0;
      outfitSkill = Math.ceil((statSum - 2137) * (leaderBuff.buffScorePercent / 100));
    }
  }

  // Passive Power: the original array formula (LARGE() over qualifying members,
  // minus 2137/5 per entry) is complex enough that porting it exactly requires
  // per-member "Passive Stat"/"Passive Type" classification identical to the
  // sheet's manual Member List columns. NOT yet ported — pass a precomputed
  // `passivePowerEstimate` if you want this included, otherwise it's 0.
  const passiveSkill = passivePowerEstimate;

  const total =
    memberParameter + outfitSkill + passiveSkill + manualBoardBonus + manualMemoryBonus + manualPowerUpBonus;

  return {
    memberParameter,
    outfitSkill,
    passiveSkill,
    boardBonus: manualBoardBonus,
    memoryBonus: manualMemoryBonus,
    powerUpBonus: manualPowerUpBonus,
    total,
    _isEstimate: true,
    _note:
      'Derived from the original spreadsheet\u2019s fitted formula (magic constants 5319/2137), not from datamined truth. Treat as approximate.',
  };
}
