/**
 * Materials tracking (Cubes / Hexas per board color) - pure functions, no DOM.
 * Used by js/materialsPage.js. Deliberately SEPARATE from the Team Builder's
 * boardSelections and the Board Manager's greenYellowBoardSelections for now:
 * the account record here is the player's real, whole-account board state
 * (every holomem, all 4 colors), stored under its own localStorage key.
 *
 * Data: data/board_materials.json (tools/extract_board_materials.py).
 *   - models[layout] = the non-center nodes of that board layout (155 since "main 14"), each
 *     { id, x, y, area, kind: 'node'|'connector', grade, points, cost: {itemId: qty}, effect, icon }
 *   - characters[characterId] = { name, model, groups }
 *   - characterOverrides[characterId][nodeId] = { effect, icon } (per-holomem
 *     effect text - e.g. the Green gen-boost nodes; costs never vary)
 *   - materials[itemId] = { name, color, tier }
 *
 * Why this works without resetting anything in-game: every unlocked node is
 * visible on the in-game board and every node's cost is fixed, so
 *   spent (sum over unlocked nodes) + held (in-game item count) = total ever earned.
 *
 * Unlock/lock behaviour mirrors the Board Manager: a node can be unlocked
 * when it's next to the center or to an unlocked node OF THE SAME AREA;
 * clicking a far node unlocks the shortest same-area path to it; locking a
 * node also locks everything that's no longer connected to the center.
 * Connector slots (S-002..S-004) cost no materials (1 board point each)
 * and are unlocked automatically whenever a path passes through them.
 */

export const AREAS = ['red', 'blue', 'green', 'yellow'];
export const AREA_LABELS = {
  red: 'Red (Leader)',
  blue: 'Blue (Member)',
  green: 'Green (Card)',
  yellow: 'Yellow (Content)',
};
export const STORAGE_KEY = 'hoshidori_materials_v1';

const NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const posKey = (x, y) => `${x},${y}`;

/** One holomem's full board: her layout's nodes with her per-holomem effect
 *  overrides applied, plus lookup maps. */
export function getCharacterBoard(boardMaterials, characterId) {
  const ch = boardMaterials.characters[characterId];
  if (!ch) return null;
  const overrides = boardMaterials.characterOverrides?.[characterId] || {};
  const nodes = (boardMaterials.models[ch.model] || []).map((n) => (overrides[n.id] ? { ...n, ...overrides[n.id] } : n));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const byPos = new Map(nodes.map((n) => [posKey(n.x, n.y), n]));
  return { characterId, name: ch.name, model: ch.model, nodes, byId, byPos };
}

/** Which board area each connect slot sits in ('center' is the board's middle, no slot node). */
export const CONNECT_SLOT_AREAS = { leader: 'red', member: 'blue', content: 'yellow', center: null };

/**
 * Where a connect slot's pattern lands on a holomem's real layout (2026-12-01).
 * slotType: 'leader' (Red) | 'member' (Blue) | 'content' (Yellow) | 'center'. The pattern's offsets
 * are added to the slot's own position (the connector node of that area; Center = 0,0), the same
 * anchoring the engine uses. Returns { slotNode (null for Center), slotUnlocked, cells: [{x, y, node}] }
 * - node is the board node at that cell (any area) or null for empty space; or null when the
 * holomem's layout has no such slot.
 */
export function connectorPatternCells(board, slotType, pattern, unlockedIds) {
  const unlocked = unlockedIds instanceof Set ? unlockedIds : new Set(unlockedIds || []);
  const area = CONNECT_SLOT_AREAS[slotType];
  let slotNode = null;
  let anchor = { x: 0, y: 0 };
  if (area) {
    slotNode = board.nodes.find((n) => n.kind === 'connector' && n.area === area) || null;
    if (!slotNode) return null;
    anchor = { x: slotNode.x, y: slotNode.y };
  }
  const cells = (pattern || []).map((o) => {
    const x = anchor.x + (o.x || 0);
    const y = anchor.y + (o.y || 0);
    return { x, y, node: board.byPos.get(posKey(x, y)) || null };
  });
  return { slotNode, slotUnlocked: !slotNode || unlocked.has(slotNode.id), cells };
}

/** Adds up costs: { cost: {itemId: qty}, points } for the given nodes. */
export function sumCost(nodes) {
  const cost = {};
  let points = 0;
  for (const n of nodes) {
    points += n.points || 0;
    for (const [itemId, qty] of Object.entries(n.cost || {})) cost[itemId] = (cost[itemId] || 0) + qty;
  }
  return { cost, points };
}

/** Per-area spent and remaining for one holomem. */
export function summarizeCharacter(board, unlockedIds) {
  const unlocked = unlockedIds instanceof Set ? unlockedIds : new Set(unlockedIds || []);
  const out = {};
  for (const area of AREAS) {
    const areaNodes = board.nodes.filter((n) => n.area === area && n.kind === 'node');
    const done = areaNodes.filter((n) => unlocked.has(n.id));
    const left = areaNodes.filter((n) => !unlocked.has(n.id));
    out[area] = {
      unlockedCount: done.length,
      totalCount: areaNodes.length,
      spent: sumCost(done),
      remaining: sumCost(left),
    };
  }
  return out;
}

/** Account-wide totals. account.boards = { characterId: [nodeId...] }.
 *  Returns { spent, remaining, points, perCharacter } where spent/remaining
 *  are {itemId: qty}. "remaining" = what finishing EVERY board of EVERY
 *  holomem in boardMaterials would still cost. */
export function computeAccountTotals(boardMaterials, account) {
  const spent = {};
  const remaining = {};
  const perCharacter = {};
  let points = 0;
  const add = (target, cost) => {
    for (const [k, v] of Object.entries(cost)) target[k] = (target[k] || 0) + v;
  };
  for (const characterId of Object.keys(boardMaterials.characters)) {
    const board = getCharacterBoard(boardMaterials, characterId);
    const summary = summarizeCharacter(board, account?.boards?.[characterId]);
    perCharacter[characterId] = summary;
    for (const area of AREAS) {
      add(spent, summary[area].spent.cost);
      add(remaining, summary[area].remaining.cost);
      points += summary[area].spent.points;
    }
  }
  return { spent, remaining, points, perCharacter };
}

/** Can `node` be unlocked right now (adjacent to center or to an unlocked
 *  node of the same area)? */
export function canUnlockNode(board, unlocked, node) {
  for (const [dx, dy] of NEIGHBORS) {
    const nx = node.x + dx;
    const ny = node.y + dy;
    if (nx === 0 && ny === 0) return true;
    const nb = board.byPos.get(posKey(nx, ny));
    if (nb && nb.area === node.area && unlocked.has(nb.id)) return true;
  }
  return false;
}

/** Shortest chain of same-area node ids from the center to `targetId`
 *  (target included). Null if unreachable. */
export function findPath(board, targetId) {
  const target = board.byId.get(targetId);
  if (!target) return null;
  const start = '0,0';
  const parent = new Map();
  const visited = new Set([start]);
  const queue = [start];
  const goal = posKey(target.x, target.y);
  while (queue.length) {
    const cur = queue.shift();
    if (cur === goal) break;
    const [cx, cy] = cur.split(',').map(Number);
    for (const [dx, dy] of NEIGHBORS) {
      const key = posKey(cx + dx, cy + dy);
      if (visited.has(key)) continue;
      const nb = board.byPos.get(key);
      if (!nb || nb.area !== target.area) continue;
      visited.add(key);
      parent.set(key, cur);
      queue.push(key);
    }
  }
  if (!visited.has(goal)) return null;
  const path = [];
  let cur = goal;
  while (cur !== start) {
    path.push(board.byPos.get(cur).id);
    cur = parent.get(cur);
  }
  return path.reverse();
}

/** Keeps only unlocked nodes still connected to the center through
 *  unlocked same-area nodes. */
export function pruneUnlocked(board, unlocked) {
  const kept = new Set();
  const queue = [];
  for (const id of unlocked) {
    const n = board.byId.get(id);
    if (n && Math.abs(n.x) + Math.abs(n.y) === 1) {
      kept.add(id);
      queue.push(n);
    }
  }
  while (queue.length) {
    const n = queue.shift();
    for (const [dx, dy] of NEIGHBORS) {
      const nb = board.byPos.get(posKey(n.x + dx, n.y + dy));
      if (!nb || nb.area !== n.area || kept.has(nb.id) || !unlocked.has(nb.id)) continue;
      kept.add(nb.id);
      queue.push(nb);
    }
  }
  return kept;
}

/** Click handler logic: returns a NEW Set. Unlocked node -> lock it (and
 *  anything cut off). Locked node -> unlock it, plus the shortest path to it
 *  if it isn't reachable yet. */
export function toggleNode(board, unlockedIds, nodeId) {
  const unlocked = new Set(unlockedIds || []);
  const node = board.byId.get(nodeId);
  if (!node) return unlocked;
  if (unlocked.has(nodeId)) {
    unlocked.delete(nodeId);
    return pruneUnlocked(board, unlocked);
  }
  if (canUnlockNode(board, unlocked, node)) {
    unlocked.add(nodeId);
    return unlocked;
  }
  const path = findPath(board, nodeId);
  if (path) for (const id of path) unlocked.add(id);
  return unlocked;
}

/** Unlock / clear a whole area. Returns a NEW Set. */
export function setArea(board, unlockedIds, area, on) {
  const unlocked = new Set(unlockedIds || []);
  for (const n of board.nodes) {
    if (n.area !== area) continue;
    if (on) unlocked.add(n.id);
    else unlocked.delete(n.id);
  }
  return unlocked;
}

/** Board presets (data/board_presets.json): adds a preset's nodes to the
 *  board - existing unlocks are kept, so presets stack. Presets are stored as
 *  node ids, which sit at mirrored positions on flipped layouts, so one list
 *  works for every holomem. Anything the preset can't connect to the center
 *  is dropped. Returns a NEW Set. */
export function applyPreset(board, unlockedIds, presetNodeIds) {
  const unlocked = new Set(unlockedIds || []);
  for (const id of presetNodeIds || []) if (board.byId.has(id)) unlocked.add(id);
  return pruneUnlocked(board, unlocked);
}

/** Nodes (not connectors) a preset would newly unlock, and their cost. */
export function presetDelta(board, unlockedIds, presetNodeIds) {
  const unlocked = unlockedIds instanceof Set ? unlockedIds : new Set(unlockedIds || []);
  const after = applyPreset(board, unlocked, presetNodeIds);
  const added = [...after].filter((id) => !unlocked.has(id)).map((id) => board.byId.get(id)).filter((n) => n.kind === 'node');
  return { added, ...sumCost(added) };
}

/** Generation order used for sorting and the generation filter. Matched
 *  case-insensitively against board_materials.json's group labels. A holomem
 *  in two groups (Fubuki: Gen 1 + GAMERS) sorts under the earlier one. */
export const GEN_ORDER = ['Gen 0', 'Gen 1', 'Gen 2', 'GAMERS', 'Gen 3', 'Gen 4', 'Gen 5', 'holoX', 'ID Gen 1', 'ID Gen 2', 'ID Gen 3', 'Myth', 'Promise', 'Advent', 'ReGLOSS'];
const GEN_RANK = new Map(GEN_ORDER.map((g, i) => [g.toLowerCase(), i]));
export const genRank = (group) => GEN_RANK.get(String(group).toLowerCase()) ?? GEN_ORDER.length;
const characterGenRank = (c) => Math.min(GEN_ORDER.length, ...(c.groups || []).map(genRank));

/** Unlocked board slots for one holomem - nodes AND connect-effect slots
 *  (the list's "x/155" count and the Holoboard sort use this). */
export function unlockedNodeCount(boardMaterials, account, characterId) {
  const ids = account?.boards?.[characterId];
  if (!ids?.length) return 0;
  const board = getCharacterBoard(boardMaterials, characterId);
  return ids.filter((id) => board.byId.has(id)).length;
}

/** Total board slots for one holomem, connect-effect slots included. */
export function totalNodeCount(boardMaterials, characterId) {
  return getCharacterBoard(boardMaterials, characterId)?.nodes.length || 0;
}

/** Sorts holomems ({ characterId, name, groups }) for the list. Returns a new array.
 *  - 'name'      : A - Z
 *  - 'gen'       : GEN_ORDER, then debut order (character id) within a gen
 *  - 'holoboard' : most unlocked nodes first, then A - Z */
export function sortCharacters(chars, mode, boardMaterials, account) {
  const byName = (a, b) => a.name.localeCompare(b.name);
  const list = [...chars];
  if (mode === 'gen') {
    return list.sort((a, b) => characterGenRank(a) - characterGenRank(b) || a.characterId.localeCompare(b.characterId));
  }
  if (mode === 'holoboard') {
    const count = new Map(list.map((c) => [c.characterId, unlockedNodeCount(boardMaterials, account, c.characterId)]));
    return list.sort((a, b) => count.get(b.characterId) - count.get(a.characterId) || byName(a, b));
  }
  return list.sort(byName);
}

/** Normalises a stored/imported account object; drops ids that aren't real
 *  nodes of that holomem's layout. */
/** Connect slots kept in the record's `connectSlots` (Yellow's own slot lives in `connectors`). */
export const CONNECT_SLOT_TYPES = ['leader', 'member', 'center'];

export function normalizeAccount(raw, boardMaterials) {
  const account = { version: 1, boards: {}, held: {}, connectors: {}, connectSlots: {}, updatedAt: null };
  if (!raw || typeof raw !== 'object') return account;
  for (const [characterId, ids] of Object.entries(raw.boards || {})) {
    const board = getCharacterBoard(boardMaterials, characterId);
    if (!board || !Array.isArray(ids)) continue;
    const kept = pruneUnlocked(board, new Set(ids.filter((id) => board.byId.has(id))));
    if (kept.size) account.boards[characterId] = [...kept].sort();
  }
  for (const [itemId, qty] of Object.entries(raw.held || {})) {
    const n = Math.max(0, Math.floor(Number(qty)));
    if (boardMaterials.materials[itemId] && Number.isFinite(n)) account.held[itemId] = n;
  }
  // Yellow's own bridge-connector picks (moved here from the Board Manager, 2026-11-29):
  // characterId -> { connectorCardId, connectorBloom }.
  for (const [characterId, sel] of Object.entries(raw.connectors || {})) {
    if (!boardMaterials.characters?.[characterId] || !sel || typeof sel !== 'object' || typeof sel.connectorCardId !== 'string') continue;
    account.connectors[characterId] = { connectorCardId: sel.connectorCardId, connectorBloom: Math.max(0, Math.min(5, Math.floor(Number(sel.connectorBloom) || 0))) };
  }
  // The other connect slots (added 2026-12-01): the player's real in-game Red (leader), Blue (member)
  // and Center connectors - characterId -> { leader?, member?, center?: {connectorCardId, connectorBloom} }.
  // Yellow's own slot stays in `connectors` above, so older records and backups keep working.
  // Teams copy these with "Sync Red/Blue from Holomem Boards"; older code just drops the field.
  for (const [characterId, slots] of Object.entries(raw.connectSlots || {})) {
    if (!boardMaterials.characters?.[characterId] || !slots || typeof slots !== 'object') continue;
    const kept = {};
    for (const slotType of CONNECT_SLOT_TYPES) {
      const sel = slots[slotType];
      if (!sel || typeof sel !== 'object' || typeof sel.connectorCardId !== 'string') continue;
      kept[slotType] = { connectorCardId: sel.connectorCardId, connectorBloom: Math.max(0, Math.min(5, Math.floor(Number(sel.connectorBloom) || 0))) };
    }
    if (Object.keys(kept).length) account.connectSlots[characterId] = kept;
  }
  account.updatedAt = raw.updatedAt || null;
  return account;
}

/** Saves the account record (the one boards record since the Roster merge). Returns false if storage failed. */
export function writeTrackerAccount(account) {
  account.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Roster merge (2026-11-29): the Board Manager's own Green/Yellow record
// (localStorage 'hoshidori_gy_boards_v1': {boards: {characterId: ["x,y"...]},
// connectors: {characterId: {connectorCardId, connectorBloom}}}) is folded into
// this account record, which becomes the only place boards are saved.
// Rule (user's call): UNION - a node unlocked in either place stays unlocked.
// Connector picks: the account's own pick wins, otherwise the Board Manager's.
// The old record is then kept under GY_LEGACY_BACKUP_KEY and the original key
// removed, so the merge runs once (and again only if a transfer/backup brings
// the old key back - harmless, since a union never loses anything).
// ---------------------------------------------------------------------------
export const GY_LEGACY_KEY = 'hoshidori_gy_boards_v1';
export const GY_LEGACY_BACKUP_KEY = 'hoshidori_gy_boards_v1_merged';

/** Pure: returns a new account with `legacy` (the Board Manager record) merged in, plus
 *  { addedNodes, holomems, connectors } counts. Board Manager positions are on the holomem's
 *  real layout (verified for all 54), so "x,y" in a Green/Yellow area maps to exactly one node. */
export function mergeGreenYellowRecord(boardMaterials, account, legacy) {
  const out = normalizeAccount(JSON.parse(JSON.stringify(account)), boardMaterials);
  const stats = { addedNodes: 0, holomems: 0, connectors: 0 };
  if (!legacy || typeof legacy !== 'object') return { account: out, ...stats };
  for (const [characterId, positions] of Object.entries(legacy.boards || {})) {
    const board = getCharacterBoard(boardMaterials, characterId);
    if (!board || !Array.isArray(positions) || !positions.length) continue;
    const byPos = new Map(board.nodes.filter((n) => n.area === 'green' || n.area === 'yellow').map((n) => [posKey(n.x, n.y), n.id]));
    const before = new Set(out.boards[characterId] || []);
    const union = new Set(before);
    for (const p of positions) {
      const id = byPos.get(p);
      if (id) union.add(id);
    }
    const kept = pruneUnlocked(board, union);
    const added = [...kept].filter((id) => !before.has(id)).length;
    if (added) {
      stats.addedNodes += added;
      stats.holomems++;
    }
    if (kept.size) out.boards[characterId] = [...kept].sort();
  }
  for (const [characterId, sel] of Object.entries(legacy.connectors || {})) {
    if (out.connectors[characterId] || !boardMaterials.characters?.[characterId]) continue;
    if (!sel || typeof sel.connectorCardId !== 'string') continue;
    out.connectors[characterId] = { connectorCardId: sel.connectorCardId, connectorBloom: Math.max(0, Math.min(5, Math.floor(Number(sel.connectorBloom) || 0))) };
    stats.connectors++;
  }
  return { account: out, ...stats };
}

/** Runs the merge against browser storage if the old Board Manager record is there.
 *  Returns the (possibly merged) account. */
export function migrateGreenYellowStorage(boardMaterials, storage = localStorage) {
  const account = readTrackerAccount(boardMaterials, storage);
  let raw = null;
  try {
    raw = storage.getItem(GY_LEGACY_KEY);
  } catch {
    return account;
  }
  if (raw == null) return account;
  let legacy = null;
  try {
    legacy = JSON.parse(raw);
  } catch {
    legacy = null;
  }
  const merged = mergeGreenYellowRecord(boardMaterials, account, legacy).account;
  try {
    merged.updatedAt = new Date().toISOString();
    storage.setItem(STORAGE_KEY, JSON.stringify(merged));
    storage.setItem(GY_LEGACY_BACKUP_KEY, raw);
    storage.removeItem(GY_LEGACY_KEY);
  } catch {
    /* storage unavailable - use the merged result for this visit anyway */
  }
  return merged;
}

// ---------------------------------------------------------------------------
// Syncing the tracker into the Builder (Red/Blue) and Board Manager
// (Green/Yellow). ONE-WAY: tracker -> editor. Those editors store boards as
// Sets of "x,y" positions; the tracker stores node ids. Both use the
// holomem's real layout, so a node id maps to exactly one position
// (verified for all 54 holomems: board_categories.json's Red/Blue positions
// and green_yellow_board.json's Green/Yellow positions all match).
// ---------------------------------------------------------------------------

/** The tracker's saved account, read straight from localStorage. */
export function readTrackerAccount(boardMaterials, storage = localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return normalizeAccount(raw ? JSON.parse(raw) : null, boardMaterials);
  } catch {
    return normalizeAccount(null, boardMaterials);
  }
}

/** Holomems that have anything entered in the tracker. Reads raw storage, so
 *  it works before board_materials.json has loaded (for enabling buttons). */
export function trackerCharacterIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    const ids = Object.entries(raw?.boards || {}).filter(([, ids]) => Array.isArray(ids) && ids.length).map(([id]) => id);
    // Holomems with only connectors entered count too - the Sync buttons copy those (2026-12-01).
    return new Set([...ids, ...Object.keys(raw?.connectSlots || {})]);
  } catch {
    return new Set();
  }
}

/** One board area of one holomem from the tracker, as "x,y" positions on
 *  her real layout: { all: every position in that area, unlocked: the
 *  unlocked ones }. Null if the holomem isn't in the tracker at all. */
export function trackerAreaPositions(boardMaterials, account, characterId, area) {
  const ids = account?.boards?.[characterId];
  const board = getCharacterBoard(boardMaterials, characterId);
  if (!ids?.length || !board) return null;
  const unlockedIds = new Set(ids);
  const areaNodes = board.nodes.filter((n) => n.area === area);
  return {
    all: areaNodes.map((n) => `${n.x},${n.y}`),
    unlocked: areaNodes.filter((n) => unlockedIds.has(n.id)).map((n) => `${n.x},${n.y}`),
  };
}

/** REPLACES one area inside an editor's position Set (mutated in place, since
 *  the editors hold on to the Set object): removes every position of that
 *  area, then adds the tracker's unlocked ones that the editor knows about
 *  (`knownPositions`). Positions the editor doesn't model are dropped - e.g.
 *  the Builder's 19 missing non-stat Red nodes or the Board Manager's
 *  missing G-025; dropping them disconnects nothing (checked for every
 *  holomem). Positions outside the area are left alone. Returns
 *  { added, skipped }. */
export function syncAreaIntoSet(targetSet, areaPositions, knownPositions) {
  for (const p of areaPositions.all) targetSet.delete(p);
  let added = 0;
  let skipped = 0;
  for (const p of areaPositions.unlocked) {
    if (knownPositions.has(p)) {
      targetSet.add(p);
      added++;
    } else skipped++;
  }
  return { added, skipped };
}
