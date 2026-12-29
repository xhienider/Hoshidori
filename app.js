import { resolveMemberStats, getStatRoles, getSkillLevel, SKILL_LEVEL_TYPES } from './js/statEngine.js';
import { evaluateLeaderCondition, resolveEffectRecipients } from './js/skillEngine.js';
import { openMaterialsPage } from './js/materialsPage.js';
import { readTrackerAccount, trackerCharacterIds, trackerAreaPositions, syncAreaIntoSet, migrateGreenYellowStorage, connectorPatternCells } from './js/materials.js';
import { openRankPage } from './js/rankPage.js';
import { openCardRosterPage } from './js/cardRosterPage.js';
import { readRoster } from './js/cardRoster.js';
import { openFaqFromHash } from './js/faqPage.js';
import { openWhatsNew, initWhatsNew } from './js/whatsNew.js';
import { openAboutPage, openCreditsPage } from './js/aboutPage.js';
import { openHowToUse } from './js/howToUse.js';
import { renderEventPanel, currentPanelEvent, loadEvents, eventPointsSummary } from './js/eventPage.js';
import { autoScore } from './js/eventCalc.js';
import { openChallengePage } from './js/challengePage.js';
import { openDataTransfer, handleImportLink } from './js/dataTransfer.js';
import {
  expectedTimeline,
  DIFFICULTIES as CHALLENGE_DIFFICULTIES,
  STORAGE_KEY as CHALLENGE_STORAGE_KEY,
  normalizeSettings as normalizeChallengeSettings,
  VERDICTS as CHALLENGE_VERDICTS,
  bestOption,
  floorBonusPermil,
  withBonus,
  gradeFor,
} from './js/challengeCalc.js';
import {
  computeUnit,
  mapSpecialSkillsToSong,
  computeOverallPowerBreakdown,
  computeScoreSupport,
  computeLeaderScoreSupport,
  simulateActiveTimeline,
  computeBoardBonuses,
  applyBoardBonuses,
  mergeScoreSupport,
  computeConnectBonuses,
  getConnectorInfo,
  computeGreenBoardBonuses,
  computeGreenGroupingBonuses,
  computeYellowScoreBonus,
  mergeBoardBonuses,
  buildBoardIndex,
  boardPointsSpentFromSet,
  canUnlock,
  pruneDisconnected,
  findUnlockPath,
  findOptimalFrequencyNodes,
  planFrequencyNodeUnlock,
  computeScoreTimeline,
  extractActiveSkillInputs,
  computeBaseActiveSkillPercent,
  computeBoostedActiveSkillPercent,
  computeBoostQuotas,
  computePassiveActivationUp,
  adamsApportionment,
  extractSpecialSkillInputs,
  computeSpecialSkillLine,
} from './js/unitEngine.js';
import { computeCharacterActivityScores, LAUNCH_ORDER_THRESHOLD } from './js/activityModel.js';

const COST_CALC_DATA = {"expTables": {"rarity_3": {"1": 0, "2": 40, "3": 100, "4": 190, "5": 310, "6": 460, "7": 650, "8": 880, "9": 1160, "10": 1500, "11": 1900, "12": 2400, "13": 3000, "14": 3700, "15": 4550, "16": 5550, "17": 6700, "18": 8050, "19": 9600, "20": 11400, "21": 13500, "22": 15900, "23": 18600, "24": 21600, "25": 24900, "26": 28550, "27": 32550, "28": 36900, "29": 41600, "30": 46650, "31": 52050, "32": 57850, "33": 64050, "34": 70650, "35": 77650, "36": 85050, "37": 92850, "38": 101050, "39": 109650, "40": 118650, "41": 128150, "42": 138150, "43": 148650, "44": 159650, "45": 171150, "46": 183150, "47": 195650, "48": 208650, "49": 222150, "50": 236150, "51": 250650, "52": 265650, "53": 281150, "54": 297150, "55": 313650, "56": 330650, "57": 348150, "58": 366150, "59": 384650, "60": 404150}, "rarity_4": {"1": 0, "2": 40, "3": 100, "4": 190, "5": 310, "6": 460, "7": 650, "8": 880, "9": 1160, "10": 1500, "11": 1900, "12": 2400, "13": 3000, "14": 3700, "15": 4550, "16": 5550, "17": 6700, "18": 8050, "19": 9600, "20": 11400, "21": 13500, "22": 15900, "23": 18600, "24": 21600, "25": 24900, "26": 28550, "27": 32550, "28": 36900, "29": 41600, "30": 46650, "31": 52050, "32": 57850, "33": 64050, "34": 70650, "35": 77650, "36": 85050, "37": 92850, "38": 101050, "39": 109650, "40": 118650, "41": 128150, "42": 138150, "43": 148650, "44": 159650, "45": 171150, "46": 183150, "47": 195650, "48": 208650, "49": 222150, "50": 236150, "51": 250650, "52": 265650, "53": 281150, "54": 297150, "55": 313650, "56": 330650, "57": 348150, "58": 366150, "59": 384650, "60": 404150, "61": 424650, "62": 446150, "63": 468650, "64": 492150, "65": 516650, "66": 542650, "67": 570150, "68": 599150, "69": 629650, "70": 661650}, "rarity_5": {"1": 0, "2": 40, "3": 100, "4": 190, "5": 310, "6": 460, "7": 650, "8": 880, "9": 1160, "10": 1500, "11": 1900, "12": 2400, "13": 3000, "14": 3700, "15": 4550, "16": 5550, "17": 6700, "18": 8050, "19": 9600, "20": 11400, "21": 13500, "22": 15900, "23": 18600, "24": 21600, "25": 24900, "26": 28550, "27": 32550, "28": 36900, "29": 41600, "30": 46650, "31": 52050, "32": 57850, "33": 64050, "34": 70650, "35": 77650, "36": 85050, "37": 92850, "38": 101050, "39": 109650, "40": 118650, "41": 128150, "42": 138150, "43": 148650, "44": 159650, "45": 171150, "46": 183150, "47": 195650, "48": 208650, "49": 222150, "50": 236150, "51": 250650, "52": 265650, "53": 281150, "54": 297150, "55": 313650, "56": 330650, "57": 348150, "58": 366150, "59": 384650, "60": 404150, "61": 424650, "62": 446150, "63": 468650, "64": 492150, "65": 516650, "66": 542650, "67": 570150, "68": 599150, "69": 629650, "70": 661650, "71": 695650, "72": 731650, "73": 769650, "74": 810150, "75": 853150, "76": 899150, "77": 948650, "78": 1001650, "79": 1059650, "80": 1122650}}, "spTraining": {"rarity_3_attribute_1": [{"newCap": 30, "materials": [{"name": "Cute Beads", "qty": 100}, {"name": "Hologold", "qty": 20000}]}, {"newCap": 40, "materials": [{"name": "Cute Beads", "qty": 200}, {"name": "Hologold", "qty": 60000}]}, {"newCap": 50, "materials": [{"name": "Cute Beads", "qty": 400}, {"name": "Cute Crystals", "qty": 100}, {"name": "Hologold", "qty": 120000}]}, {"newCap": 60, "materials": [{"name": "Cute Beads", "qty": 600}, {"name": "Cute Crystals", "qty": 200}, {"name": "Hologold", "qty": 200000}]}], "rarity_3_attribute_2": [{"newCap": 30, "materials": [{"name": "Pure Beads", "qty": 100}, {"name": "Hologold", "qty": 20000}]}, {"newCap": 40, "materials": [{"name": "Pure Beads", "qty": 200}, {"name": "Hologold", "qty": 60000}]}, {"newCap": 50, "materials": [{"name": "Pure Beads", "qty": 400}, {"name": "Pure Crystals", "qty": 100}, {"name": "Hologold", "qty": 120000}]}, {"newCap": 60, "materials": [{"name": "Pure Beads", "qty": 600}, {"name": "Pure Crystals", "qty": 200}, {"name": "Hologold", "qty": 200000}]}], "rarity_3_attribute_3": [{"newCap": 30, "materials": [{"name": "Happy Beads", "qty": 100}, {"name": "Hologold", "qty": 20000}]}, {"newCap": 40, "materials": [{"name": "Happy Beads", "qty": 200}, {"name": "Hologold", "qty": 60000}]}, {"newCap": 50, "materials": [{"name": "Happy Beads", "qty": 400}, {"name": "Happy Crystals", "qty": 100}, {"name": "Hologold", "qty": 120000}]}, {"newCap": 60, "materials": [{"name": "Happy Beads", "qty": 600}, {"name": "Happy Crystals", "qty": 200}, {"name": "Hologold", "qty": 200000}]}], "rarity_4_attribute_1": [{"newCap": 40, "materials": [{"name": "Cute Beads", "qty": 200}, {"name": "Hologold", "qty": 35000}]}, {"newCap": 50, "materials": [{"name": "Cute Beads", "qty": 400}, {"name": "Cute Crystals", "qty": 100}, {"name": "Hologold", "qty": 105000}]}, {"newCap": 60, "materials": [{"name": "Cute Beads", "qty": 600}, {"name": "Cute Crystals", "qty": 200}, {"name": "Hologold", "qty": 210000}]}, {"newCap": 70, "materials": [{"name": "Cute Beads", "qty": 800}, {"name": "Cute Crystals", "qty": 400}, {"name": "Hololium", "qty": 1}, {"name": "Hologold", "qty": 350000}]}], "rarity_4_attribute_2": [{"newCap": 40, "materials": [{"name": "Pure Beads", "qty": 200}, {"name": "Hologold", "qty": 35000}]}, {"newCap": 50, "materials": [{"name": "Pure Beads", "qty": 400}, {"name": "Pure Crystals", "qty": 100}, {"name": "Hologold", "qty": 105000}]}, {"newCap": 60, "materials": [{"name": "Pure Beads", "qty": 600}, {"name": "Pure Crystals", "qty": 200}, {"name": "Hologold", "qty": 210000}]}, {"newCap": 70, "materials": [{"name": "Pure Beads", "qty": 800}, {"name": "Pure Crystals", "qty": 400}, {"name": "Hololium", "qty": 1}, {"name": "Hologold", "qty": 350000}]}], "rarity_4_attribute_3": [{"newCap": 40, "materials": [{"name": "Happy Beads", "qty": 200}, {"name": "Hologold", "qty": 35000}]}, {"newCap": 50, "materials": [{"name": "Happy Beads", "qty": 400}, {"name": "Happy Crystals", "qty": 100}, {"name": "Hologold", "qty": 105000}]}, {"newCap": 60, "materials": [{"name": "Happy Beads", "qty": 600}, {"name": "Happy Crystals", "qty": 200}, {"name": "Hologold", "qty": 210000}]}, {"newCap": 70, "materials": [{"name": "Happy Beads", "qty": 800}, {"name": "Happy Crystals", "qty": 400}, {"name": "Hololium", "qty": 1}, {"name": "Hologold", "qty": 350000}]}], "rarity_5_attribute_1": [{"newCap": 50, "materials": [{"name": "Cute Beads", "qty": 300}, {"name": "Hologold", "qty": 75000}]}, {"newCap": 60, "materials": [{"name": "Cute Beads", "qty": 600}, {"name": "Cute Crystals", "qty": 150}, {"name": "Hologold", "qty": 225000}]}, {"newCap": 70, "materials": [{"name": "Cute Crystals", "qty": 600}, {"name": "Hololium", "qty": 1}, {"name": "Hologold", "qty": 450000}]}, {"newCap": 80, "materials": [{"name": "Cute Crystals", "qty": 1200}, {"name": "Hololium", "qty": 3}, {"name": "Hologold", "qty": 750000}]}], "rarity_5_attribute_2": [{"newCap": 50, "materials": [{"name": "Pure Beads", "qty": 300}, {"name": "Hologold", "qty": 75000}]}, {"newCap": 60, "materials": [{"name": "Pure Beads", "qty": 600}, {"name": "Pure Crystals", "qty": 150}, {"name": "Hologold", "qty": 225000}]}, {"newCap": 70, "materials": [{"name": "Pure Crystals", "qty": 600}, {"name": "Hololium", "qty": 1}, {"name": "Hologold", "qty": 450000}]}, {"newCap": 80, "materials": [{"name": "Pure Crystals", "qty": 1200}, {"name": "Hololium", "qty": 3}, {"name": "Hologold", "qty": 750000}]}], "rarity_5_attribute_3": [{"newCap": 50, "materials": [{"name": "Happy Beads", "qty": 300}, {"name": "Hologold", "qty": 75000}]}, {"newCap": 60, "materials": [{"name": "Happy Beads", "qty": 600}, {"name": "Happy Crystals", "qty": 150}, {"name": "Hologold", "qty": 225000}]}, {"newCap": 70, "materials": [{"name": "Happy Crystals", "qty": 600}, {"name": "Hololium", "qty": 1}, {"name": "Hologold", "qty": 450000}]}, {"newCap": 80, "materials": [{"name": "Happy Crystals", "qty": 1200}, {"name": "Hololium", "qty": 3}, {"name": "Hologold", "qty": 750000}]}]}};

const ATTR_LABELS = {
  CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_1: { label: 'Cute', cls: 'attr-cute' },
  CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_2: { label: 'Pure', cls: 'attr-pure' },
  CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_3: { label: 'Happy', cls: 'attr-happy' },
};

const EFFECT_LABELS = {
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_ALL_PARAMETER_UP_PERMIL_UP: 'All Parameters Up',
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_PERFORMANCE_UP_PERMIL_UP: 'Performance Up',
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_TECHNIQUE_UP_PERMIL_UP: 'Technique Up',
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_SENSE_UP_PERMIL_UP: 'Sense Up',
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_LIVE_ACTIVE_SKILL_EFFECT_UP_PERMIL_UP: 'Score Support',
  LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_LIVE_ACTIVE_SKILL_ACTIVATION_PROBABILITY_UP_PERMIL_UP: 'Activation Rate Up',
  LiveActiveSkillEffectType_LIVE_ACTIVE_SKILL_EFFECT_TYPE_SCORE_UP_PERMIL_UP: 'Score Up',
  LiveActiveSkillEffectType_LIVE_ACTIVE_SKILL_EFFECT_TYPE_SCORE_UP_EFFECT_UP_PERMIL_UP: 'Score Effect Up',
  LiveActiveSkillEffectType_LIVE_ACTIVE_SKILL_EFFECT_TYPE_LIVE_ACTIVE_SKILL_ACTIVATION_PROBABILITY_UP_PERMIL_UP: 'Activation Rate Up',
  LiveActiveSkillEffectType_LIVE_ACTIVE_SKILL_EFFECT_TYPE_LIFE_RECOVERY: 'Life Recovery',
  LiveActiveSkillEffectType_LIVE_ACTIVE_SKILL_EFFECT_TYPE_JUDGEMENT_ENHANCE: 'Judgement Enhance',
};

const AREA_ICON = { leader: '\ud83d\udd34', member: '\ud83d\udd35', center: '\ud83c\udfaf' };

/** The four connect slots on the Holomem Boards page (2026-12-01), in the game's order. */
const CONNECT_SLOTS = [
  { type: 'leader', label: 'Red (leader)', short: 'Red', colorVar: '--red-node' },
  { type: 'member', label: 'Blue (member)', short: 'Blue', colorVar: '--blue-node' },
  { type: 'center', label: 'Center', short: 'Center', colorVar: '--orange' },
  { type: 'content', label: 'Yellow (content)', short: 'Yellow', colorVar: '--yellow-node' },
];

/** Builds a small SVG grid icon previewing a connect effect's relative node pattern,
 *  mimicking the in-game "N Node Effect" preview graphic. */
function buildPatternIcon(pattern, colorVar) {
  if (!pattern?.length) return '';
  const norm = pattern.map((p) => ({ x: p.x || 0, y: p.y || 0 }));
  const xs = norm.map((p) => p.x).concat(0);
  const ys = norm.map((p) => p.y).concat(0);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const cell = 7;
  const gap = 1;
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const size = cell + gap;
  const width = cols * size + gap;
  const height = rows * size + gap;
  const cellX = (x) => gap + (x - minX) * size;
  // grid Y increases downward on screen; board "up" (+Y) should render toward the top
  const cellY = (y) => gap + (maxY - y) * size;

  let svg = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" class="pattern-icon">`;
  for (let gx = minX; gx <= maxX; gx++) {
    for (let gy = minY; gy <= maxY; gy++) {
      svg += `<rect x="${cellX(gx)}" y="${cellY(gy)}" width="${cell}" height="${cell}" rx="1" class="pattern-cell-bg"/>`;
    }
  }
  for (const p of norm) {
    svg += `<rect x="${cellX(p.x)}" y="${cellY(p.y)}" width="${cell}" height="${cell}" rx="1" class="pattern-cell-fill" style="--node-color:var(${colorVar})"/>`;
  }
  svg += `<rect x="${cellX(0)}" y="${cellY(0)}" width="${cell}" height="${cell}" rx="1" class="pattern-cell-anchor"/>`;
  svg += '</svg>';
  return svg;
}

const CONDITION_LABELS = {
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_DECK_CARD_ATTRIBUTE: (c) =>
    `${c.threshold}+ ${attrLabel(c.cardAttributeType)} members`,
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_DECK_CARD_CHARACTER_GROUPING: (c) =>
    `${c.threshold}+ members from ${c.characterGroupingId}`,
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_DECK_LEADER_CHARACTER: () => 'Specific leader required',
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_DECK_LEADER_CHARACTER_GROUPING: (c) =>
    `Leader from ${c.characterGroupingId}`,
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_COMBO_GTE: (c) => `${c.threshold}+ combo`,
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_LIFE_GTE: (c) => `${c.threshold}+ life`,
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_LIFE_LTE: (c) => `${c.threshold} or less life`,
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_JUDGEMENT_TYPE_GTE: () => 'judgement-based',
  LiveSkillTriggerType_LIVE_SKILL_TRIGGER_TYPE_MUSIC_CHARACTER: () => 'song-specific',
};

/** A small "i" icon that reveals a text popup on click - used to keep
 *  disclaimer/limitation text out of the main flow without repeating full
 *  paragraphs everywhere it's relevant. Closes on click-outside or a second click. */
function createInfoIcon(text, imageSrc) {
  const wrap = document.createElement('span');
  wrap.className = 'info-icon-wrap';
  const icon = document.createElement('button');
  icon.type = 'button';
  icon.className = 'info-icon';
  icon.textContent = 'i';
  icon.setAttribute('aria-label', 'More info');
  wrap.appendChild(icon);

  let popup = null;
  const close = () => {
    if (popup) {
      popup.remove();
      popup = null;
    }
    document.removeEventListener('click', onOutsideClick);
  };
  const onOutsideClick = (e) => {
    if (!wrap.contains(e.target)) close();
  };
  icon.onclick = (e) => {
    e.stopPropagation();
    if (popup) {
      close();
      return;
    }
    popup = document.createElement('div');
    popup.className = 'info-popup' + (imageSrc ? ' info-popup-with-image' : '');
    if (imageSrc) {
      const img = document.createElement('img');
      img.className = 'info-popup-image';
      img.src = imageSrc;
      img.alt = 'Reference screenshot';
      img.loading = 'lazy';
      popup.appendChild(img);
    }
    const textEl = document.createElement('div');
    textEl.textContent = text;
    popup.appendChild(textEl);
    wrap.appendChild(popup);
    document.addEventListener('click', onOutsideClick);
  };

  return wrap;
}

const GENERATION_LABELS = {
  'DEV_IS ReGLOSS': 'ReGLOSS',
  'hololive 0th Generation': 'Gen 0',
  'hololive 1st Generation': 'Gen 1',
  'hololive 1st Generation / Gamers': 'Gen 1 \u00b7 Gamers',
  'hololive 2nd Generation': 'Gen 2',
  'hololive 3rd Generation': 'Gen 3',
  'hololive 4th Generation': 'Gen 4',
  'hololive 5th Generation': 'Gen 5',
  'hololive EN Advent': 'EN Advent',
  'hololive EN Myth': 'EN Myth',
  'hololive EN Promise': 'EN Promise',
  'hololive Gamers': 'Gamers',
  'hololive ID 1st Generation': 'ID Gen 1',
  'hololive ID 2nd Generation': 'ID Gen 2',
  'hololive ID 3rd Generation': 'ID Gen 3',
  'hololive holoX': 'holoX',
};
function genLabel(generation) {
  return GENERATION_LABELS[generation] || generation || null;
}

function attrLabel(type) {
  return ATTR_LABELS[type]?.label ?? '?';
}
function attrClass(type) {
  return ATTR_LABELS[type]?.cls ?? 'attr-empty';
}
function effectLabel(type) {
  return EFFECT_LABELS[type] ?? type?.split('_TYPE_')[1]?.replaceAll('_', ' ') ?? 'Effect';
}
function rarityNumber(rarity) {
  const m = rarity?.match(/RARITY_(\d)$/);
  return m ? Number(m[1]) : null;
}
/** Which of Performance/Technique/Sense is this card's highest permil stat -
 *  ties broken in Performance > Technique > Sense order (arbitrary but stable). */
function mainStatOf(card) {
  const { performancePermilMultiply: p, techniquePermilMultiply: t, sensePermilMultiply: s } = card;
  if (p >= t && p >= s) return 'performance';
  if (t >= s) return 'technique';
  return 'sense';
}
function rarityLabel(rarity) {
  const n = rarityNumber(rarity);
  return n ? `${n}\u2605` : '';
}

// Maps an activation-chance percent (0-100) to a border color, blue (low
// confidence) through to orange (high confidence), reusing the app's own palette.
function activationChanceColor(chance) {
  const t = Math.max(0, Math.min(100, chance ?? 0)) / 100;
  const low = [154, 214, 236]; // --blue-pale
  const high = [225, 90, 36]; // --orange
  const rgb = low.map((v, i) => Math.round(v + (high[i] - v) * t));
  return `rgb(${rgb.join(',')})`;
}

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------

const DATA = {};

async function loadData() {
  const [members, cardPotentials, characterGroupings, songs, boardCategories, cardConnectInfo, greenYellowBoard] = await Promise.all([
    fetch('data/members.json').then((r) => r.json()),
    fetch('data/card_potentials.json').then((r) => r.json()),
    fetch('data/character_groupings.json').then((r) => r.json()),
    fetch('data/music.json').then((r) => r.json()),
    fetch('data/board_categories.json').then((r) => r.json()),
    fetch('data/card_connect_info.json').then((r) => r.json()),
    fetch('data/green_yellow_board.json').then((r) => r.json()),
  ]);
  DATA.members = members;
  DATA.byId = Object.fromEntries(members.map((m) => [m.cardId, m]));
  DATA.cardPotentials = cardPotentials;
  DATA.characterGroupings = characterGroupings;
  DATA.songs = songs.filter((s) => s.feverSeconds && s.feverSeconds.length === 5);
  DATA.boardCategories = boardCategories;
  DATA.cardConnectInfo = cardConnectInfo;
  DATA.greenYellowBoard = greenYellowBoard;
}

// ---------------------------------------------------------------------------
// Green / Yellow boards (Roster merge, 2026-11-29). The one boards record is the
// Holomem Boards page's (js/materials.js, localStorage 'hoshidori_materials_v1':
// node ids per holomem, all 4 colours, + Yellow's own connector picks). The
// engine keeps working on "x,y" position Sets, so applyRosterAccount() derives
// state.greenYellowBoardSelections / greenYellowConnectSelections from the record
// at startup and after every edit there. The old Board Manager record
// ('hoshidori_gy_boards_v1') is merged in once (union) by migrateGreenYellowStorage.
// Red/Blue are NOT taken from the record: the Team Builder and presets keep their own.
// ---------------------------------------------------------------------------
let rosterBoardMaterials = null;
async function loadRosterBoards() {
  try {
    rosterBoardMaterials = await loadTrackerBoardMaterials();
  } catch {
    return; // Green/Yellow just stay empty this visit
  }
  applyRosterAccount(migrateGreenYellowStorage(rosterBoardMaterials));
}

function applyRosterAccount(account) {
  const selections = {};
  if (rosterBoardMaterials) {
    for (const [characterId, cdata] of Object.entries(DATA.boardCategories || {})) {
      const variantData = DATA.greenYellowBoard?.variants?.[cdata.greenYellowVariant];
      if (!variantData) continue;
      const set = new Set();
      for (const tab of ['green', 'yellow']) {
        const positions = trackerAreaPositions(rosterBoardMaterials, account, characterId, tab);
        if (positions) syncAreaIntoSet(set, positions, greenYellowTabPositions(variantData, tab));
      }
      if (set.size) selections[characterId] = set;
    }
  }
  state.greenYellowBoardSelections = selections;
  state.greenYellowConnectSelections = { ...(account?.connectors || {}) };
  // Red / Blue / Center connectors saved with the boards (2026-12-01). Teams copy them with
  // "Sync Red/Blue from Holomem Boards"; Yellow reads the Center from here (yellowConnectSelections).
  state.rosterConnectSlots = { ...(account?.connectSlots || {}) };
}

/** The connect-slot map Yellow's Score Bonus reads for the Center slot: the Center saved on Holomem
 *  Boards wins, else the team's own Center (as before 2026-12-01, so nothing changes until a Center
 *  is entered there). Yellow is roster-wide, so the real in-game Center is the right one. */
function yellowConnectSelections() {
  const out = { ...state.connectSelections };
  for (const [characterId, slots] of Object.entries(state.rosterConnectSlots || {})) {
    if (slots.center) out[characterId] = { ...(out[characterId] || {}), center: slots.center };
  }
  return out;
}

const NOTE_DENSITY_CACHE = {}; // songId -> {easy:[...], normal:[...], hard:[...], expert:[...]} | null

/** Returns cached note-density data for a song if already loaded (sync), or
 *  kicks off a fetch and returns undefined - `onLoaded` (defaults to the
 *  global recompute()) runs once the fetch resolves, so callers with their
 *  own local render function (e.g. the Compare page) can pass that instead. */
function getNoteDensity(songId, onLoaded = recompute) {
  if (songId in NOTE_DENSITY_CACHE) return NOTE_DENSITY_CACHE[songId];
  fetch(`data/note_density/${songId}.json`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((data) => {
      NOTE_DENSITY_CACHE[songId] = data;
      onLoaded(); // re-renders are cheap/idempotent; simplest to always refresh rather than track staleness
    });
  return undefined; // still loading
}

/** Bulk-loads note density for a list of songs in parallel, bypassing the
 *  single-song lazy/retry pattern above (which would otherwise mean one
 *  recompute() cycle per song for a ranking spanning the whole catalog). */
async function ensureNoteDensityLoaded(songs) {
  const toFetch = songs.filter((s) => !(s.id in NOTE_DENSITY_CACHE));
  await Promise.all(
    toFetch.map(async (s) => {
      try {
        const r = await fetch(`data/note_density/${s.id}.json`);
        NOTE_DENSITY_CACHE[s.id] = r.ok ? await r.json() : null;
      } catch {
        NOTE_DENSITY_CACHE[s.id] = null;
      }
    })
  );
}

// ---------------------------------------------------------------------------
// App state
// ---------------------------------------------------------------------------

const state = {
  leader: { cardId: null, level: 80, bloom: 0 },
  unit: [
    { cardId: null, level: 80, bloom: 0 },
    { cardId: null, level: 80, bloom: 0 },
    { cardId: null, level: 80, bloom: 0 },
    { cardId: null, level: 80, bloom: 0 },
    { cardId: null, level: 80, bloom: 0 },
  ],
  songId: null,
  difficulty: 'expert', // 'easy' | 'normal' | 'hard' | 'expert' - drives the note-density column in the coverage table
  boardSelections: {}, // characterId -> { "leader|EFFECT_TYPE" | "member|EFFECT_TYPE": countUnlocked }
  connectSelections: {}, // characterId -> { center?, leader?, member?: { connectorCardId, connectorBloom, allocations } }
  pickerFilters: {
    types: new Set(), // attributeType values; empty = no filter
    rarities: new Set(), // rarity numbers (3,4,5); empty = no filter
    generations: new Set(), // generation strings; empty = no filter
    mainStats: new Set(), // 'performance' | 'technique' | 'sense' (highest permil); empty = no filter
    eventHolomems: false, // only cards of the Event Points panel's event holomems (banner cards first)
    owned: false, // only cards ticked on the Card Roster page (2026-12-01)
  },
  // Connector picker filters (2026-12-01): pattern shapes (connectPatternKey) and rarities (3/4/5).
  connectorPickerFilters: { shapes: new Set(), rarities: new Set() },
  // Song picker filters (2026-12-01). Kept for the session like pickerFilters. Within a group any
  // ticked option matches (OR); groups combine with AND.
  songPickerFilters: {
    event: new Set(), // 'event' (the event's own songs) | 'highlight' (songs Highlight can pick)
    leaderSings: false, // the current leader is a credited singer (her singer-only Red nodes count)
    singerTypes: new Set(), // 'solo' | 'group' (Unit) | 'all' (all of hololive)
    categories: new Set(), // 'original' | 'cover'
  },
  mobileAccordionExpanded: new Set(['leader']), // which slot keys are open on mobile
  manualMemoryBonusPercent: 0, // "Unit Stats X%" from the Memory Stand screen - % of Member Parameter only
  manualPowerUpBonusPercent: 0, // "Upgrade Bonus X%" from the Member training screen - % of Member Parameter, Outfit Skill, Passive Skill and Holomem Board Bonus (not Memory Bonus)
  manualHolomemBoardBonusIngame: null, // deprecated - superseded by manualGreenBonus (recalculated via the Green Bonus popup, not a locked-in raw total)
  manualGreenBonus: null, // Green/Content-area board bonus (delta only), computed by subtracting the site's live Red+Blue total from a player-entered in-game figure via the "Calculate Green Bonus" popup. null = not yet calculated.
  greenSource: null, // 'manual' | 'board' | null (null = default: manual if manualGreenBonus is set, else board) - see greenSourceOf()
  yellowSource: null, // 'manual' | 'board' | null (null = default: manual if manualYellowNodePercent is set, else board) - see yellowSourceOf()
  manualYellowNodePercent: null, // Score Bonus's Holomem Board line: yellow/Content-area singer-conditional contribution, looked up directly from the in-game "Skill-Eligible Songs" screen for the CURRENTLY SELECTED SONG (already capped at 10%, no delta math needed). null = not entered. Resets whenever songId changes, since the value is song-specific and a stale carry-over would silently corrupt a different song's calculation.
  coverageShowBonusText: true, // main builder's sec-by-sec table: whether each active member's cell shows its "X% + Y% @ Z%" bonus text, or just the winner/suppressed highlight color with no text
  coverageShowScoreNumbers: true, // main builder's sec-by-sec table: whether each active member's cell shows its small per-second theoretical-score subtext
  greenYellowBoardSelections: {}, // player's unlocked Card(green)/Content(yellow) board positions, per character: { characterId: Set of "x,y" keys }. Interpreted against whichever of the 2 shared layouts (data/green_yellow_board.json) that character's board_categories.json entry maps to via greenYellowVariant.
  rosterConnectSlots: {}, // Holomem Boards' Red/Blue/Center connectors: { characterId: { leader?, member?, center?: {connectorCardId, connectorBloom} } } (2026-12-01)
  greenYellowConnectSelections: {}, // Yellow(Content)-only connector assignment, GLOBAL per character (not team-scoped, unlike state.connectSelections) - matches how Yellow itself applies regardless of current unit: { characterId: {connectorCardId, connectorBloom} }. Green has no connect-effect mechanic at all (confirmed: ALL_MEMBER area has no CONNECTION-type bridge node and no dedicated connect-effect-extent).
};

const MOBILE_BREAKPOINT = '(max-width: 700px)';
function isMobileViewport() {
  return window.matchMedia(MOBILE_BREAKPOINT).matches;
}

function maxLevelFor(card) {
  const levels = Object.keys(card.levelCurve).map(Number);
  return levels.length ? Math.max(...levels) : 80;
}

// ---------------------------------------------------------------------------
// Roster slot rendering
// ---------------------------------------------------------------------------

const selectionRowEl = document.getElementById('selection-row');
const infoRowEl = document.getElementById('info-row');
const coverageRowEl = document.getElementById('coverage-row');
const powerRowEl = document.getElementById('power-row');

function renderSelectionRow() {
  selectionRowEl.innerHTML = '';

  const leaderCol = document.createElement('div');
  leaderCol.className = 'member-col leader-col';
  leaderCol.appendChild(renderSlot('leader', state.leader, true));
  selectionRowEl.appendChild(leaderCol);

  state.unit.forEach((slot, i) => {
    const col = document.createElement('div');
    col.className = 'member-col';
    col.appendChild(renderSlot(i, slot, false));
    selectionRowEl.appendChild(col);
  });
}

function renderSlot(key, slotState, isLeader) {
  const wrap = document.createElement('div');
  const card = slotState.cardId ? DATA.byId[slotState.cardId] : null;

  wrap.className = 'slot' + (isLeader ? ' leader-slot' : '') + (card ? ' filled' : ' empty');
  wrap.innerHTML = '';
  // Unit member slots (not the leader) are drop targets for drag-to-reorder;
  // filled ones can also be dragged (enableSlotDrag below).
  if (!isLeader) wrap.dataset.unitIndex = String(key);

  const name = document.createElement('div');
  name.className = 'slot-name';
  if (card) {
    name.innerHTML = `${card.characterName} <span class="rarity-badge">${rarityLabel(card.rarity)}</span>`;
  } else {
    name.textContent = isLeader ? 'Choose leader' : 'Choose member';
  }
  wrap.appendChild(name);

  const sub = document.createElement('div');
  sub.className = 'slot-sub';
  sub.textContent = card ? card.cardSubtitle || '' : 'Click to select from roster';
  wrap.appendChild(sub);

  if (!card) {
    const badge = document.createElement('div');
    badge.className = 'slot-badge attr-empty';
    badge.textContent = isLeader ? 'L' : '+';
    wrap.appendChild(badge);
    wrap.addEventListener('click', () => openPicker(slotState, isLeader));
    return wrap;
  }

  const bottomRow = document.createElement('div');
  bottomRow.className = 'slot-bottom-row';

  const statsBlock = document.createElement('div');
  statsBlock.className = 'slot-stats-block';

  const chipRow = document.createElement('div');
  chipRow.className = 'slot-chip-row';
  chipRow.style.marginTop = '0';

  const chip = document.createElement('div');
  chip.className = 'attr-chip ' + attrClass(card.attributeType);
  chip.textContent = attrLabel(card.attributeType);
  chipRow.appendChild(chip);

  const gen = genLabel(card.generation);
  if (gen) {
    const genChip = document.createElement('div');
    genChip.className = 'gen-chip';
    genChip.textContent = gen;
    chipRow.appendChild(genChip);
  }

  statsBlock.appendChild(chipRow);

  const lvlRow = document.createElement('div');
  lvlRow.className = 'slot-attr-row';
  const lvlLabel = document.createElement('span');
  lvlLabel.className = 'slot-sub';
  lvlLabel.textContent = 'Lv';
  lvlRow.appendChild(lvlLabel);
  const lvlInput = document.createElement('input');
  lvlInput.className = 'mini-input';
  lvlInput.type = 'number';
  lvlInput.min = 1;
  lvlInput.max = maxLevelFor(card);
  lvlInput.value = slotState.level;
  lvlInput.onclick = (e) => e.stopPropagation();
  lvlInput.onchange = () => {
    slotState.level = clamp(Number(lvlInput.value), 1, maxLevelFor(card));
    lvlInput.value = slotState.level;
    recompute();
  };
  lvlRow.appendChild(lvlInput);
  statsBlock.appendChild(lvlRow);

  const bloomRow = document.createElement('div');
  bloomRow.className = 'slot-attr-row';
  const bloomLabel = document.createElement('span');
  bloomLabel.className = 'slot-sub';
  bloomLabel.textContent = 'Bloom';
  bloomRow.appendChild(bloomLabel);
  const bloomInput = document.createElement('input');
  bloomInput.className = 'mini-input';
  bloomInput.type = 'number';
  bloomInput.min = 0;
  bloomInput.max = 5;
  bloomInput.value = slotState.bloom;
  bloomInput.onclick = (e) => e.stopPropagation();
  bloomInput.onchange = () => {
    slotState.bloom = clamp(Number(bloomInput.value), 0, 5);
    bloomInput.value = slotState.bloom;
    recompute();
  };
  bloomRow.appendChild(bloomInput);
  statsBlock.appendChild(bloomRow);

  bottomRow.appendChild(statsBlock);

  const portrait = document.createElement('img');
  portrait.className = 'slot-portrait';
  portrait.src = `images/cards/${card.cardId}.webp`;
  portrait.alt = card.characterName;
  portrait.loading = 'lazy';
  bottomRow.appendChild(portrait);

  wrap.appendChild(bottomRow);

  const boardBtn = document.createElement('button');
  boardBtn.className = 'board-btn slot-board-btn';
  boardBtn.type = 'button';
  const hasBoard = !!DATA.boardCategories?.[card.characterId];
  const spent = boardPointsSpent(card.characterId);
  boardBtn.textContent = hasBoard ? `Board${spent ? ` (${spent})` : ''}` : 'Board \u2014';
  boardBtn.disabled = !hasBoard;
  boardBtn.onclick = (e) => {
    e.stopPropagation();
    openBoardEditor(card, isLeader);
  };
  wrap.appendChild(boardBtn);

  if (!isLeader) {
    const swapRow = document.createElement('div');
    swapRow.className = 'slot-swap-row';
    const leftBtn = document.createElement('button');
    leftBtn.type = 'button';
    leftBtn.className = 'slot-swap-btn';
    leftBtn.textContent = '\u2190';
    leftBtn.title = 'Move left';
    leftBtn.disabled = key === 0;
    leftBtn.onclick = (e) => {
      e.stopPropagation();
      [state.unit[key - 1], state.unit[key]] = [state.unit[key], state.unit[key - 1]];
      renderSelectionRow();
      recompute();
    };
    swapRow.appendChild(leftBtn);

    const rightBtn = document.createElement('button');
    rightBtn.type = 'button';
    rightBtn.className = 'slot-swap-btn';
    rightBtn.textContent = '\u2192';
    rightBtn.title = 'Move right';
    rightBtn.disabled = key === state.unit.length - 1;
    rightBtn.onclick = (e) => {
      e.stopPropagation();
      [state.unit[key], state.unit[key + 1]] = [state.unit[key + 1], state.unit[key]];
      renderSelectionRow();
      recompute();
    };
    swapRow.appendChild(rightBtn);

    wrap.appendChild(swapRow);
    enableSlotDrag(wrap, key);
  }

  wrap.addEventListener('click', () => openPicker(slotState, isLeader));

  return wrap;
}

// ---------------------------------------------------------------------------
// Drag to reorder unit members (2026-12-01). Dropping a member on another unit
// slot swaps the two, exactly like the arrow buttons (which stay as a fallback).
// - Mouse / pen: the drag starts once the pointer has moved a few px, so a plain
//   click still opens the card picker.
// - Touch: press and hold first (SLOT_DRAG_HOLD_MS without moving), so swiping
//   the phone carousel still scrolls it.
// - Inputs and buttons inside a slot never start a drag; the leader slot is
//   neither draggable nor a target (it has no data-unit-index).
// ---------------------------------------------------------------------------
const SLOT_DRAG_THRESHOLD_PX = 6;
const SLOT_DRAG_HOLD_MS = 350;
const SLOT_DRAG_EDGE_PX = 48; // auto-scroll the carousel when dragging near its edge
let slotDrag = null;
let suppressSlotClick = false;

function enableSlotDrag(wrap, index) {
  wrap.addEventListener('pointerdown', (e) => {
    if (slotDrag || e.button !== 0 || !e.isPrimary) return;
    if (e.target.closest('input, button, select, textarea, a')) return;
    const touch = e.pointerType === 'touch';
    slotDrag = { wrap, index, pointerId: e.pointerId, touch, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false, target: null, holdTimer: null, raf: null };
    if (touch) {
      slotDrag.holdTimer = setTimeout(() => {
        if (slotDrag && slotDrag.wrap === wrap) startSlotDrag();
      }, SLOT_DRAG_HOLD_MS);
    }
    document.addEventListener('pointermove', onSlotDragMove);
    document.addEventListener('pointerup', onSlotDragEnd);
    document.addEventListener('pointercancel', onSlotDragCancel);
    document.addEventListener('keydown', onSlotDragKey);
    document.addEventListener('touchmove', onSlotDragTouchMove, { passive: false });
  });
  // A long press on phones would otherwise open the image/context menu.
  wrap.addEventListener('contextmenu', (e) => {
    if (slotDrag && slotDrag.wrap === wrap) e.preventDefault();
  });
}

function startSlotDrag() {
  const d = slotDrag;
  clearTimeout(d.holdTimer);
  d.active = true;
  try {
    d.wrap.setPointerCapture(d.pointerId);
  } catch {
    /* pointer already gone */
  }
  d.wrap.classList.add('slot-dragging');
  selectionRowEl.classList.add('slot-drag-active');
  if (d.touch && navigator.vibrate) navigator.vibrate(15);
  positionSlotDrag();
  const tick = () => {
    if (!slotDrag || !slotDrag.active) return;
    autoScrollSlotRow();
    slotDrag.raf = requestAnimationFrame(tick);
  };
  d.raf = requestAnimationFrame(tick);
}

function onSlotDragMove(e) {
  const d = slotDrag;
  if (!d || e.pointerId !== d.pointerId) return;
  d.x = e.clientX;
  d.y = e.clientY;
  const moved = Math.hypot(d.x - d.startX, d.y - d.startY);
  if (!d.active) {
    if (d.touch) {
      if (moved > SLOT_DRAG_THRESHOLD_PX * 2) endSlotDrag(false); // a swipe, not a hold: let it scroll
      return;
    }
    if (moved < SLOT_DRAG_THRESHOLD_PX) return;
    startSlotDrag();
  }
  e.preventDefault();
  positionSlotDrag();
}

/** Once a touch drag is active, stop the browser from scrolling the page/carousel. */
function onSlotDragTouchMove(e) {
  if (slotDrag && slotDrag.active && e.cancelable) e.preventDefault();
}

function positionSlotDrag() {
  const d = slotDrag;
  d.wrap.style.transform = `translate(${d.x - d.startX}px, ${d.y - d.startY}px)`;
  // The dragged slot has pointer-events: none (CSS), so this finds what is under it.
  const under = document.elementFromPoint(d.x, d.y)?.closest('.slot[data-unit-index]') || null;
  const target = under && under !== d.wrap && selectionRowEl.contains(under) ? under : null;
  if (target !== d.target) {
    d.target?.classList.remove('slot-drop-target');
    target?.classList.add('slot-drop-target');
    d.target = target;
  }
}

function autoScrollSlotRow() {
  const row = selectionRowEl;
  if (row.scrollWidth <= row.clientWidth) return;
  const r = row.getBoundingClientRect();
  const x = slotDrag.x;
  let dx = 0;
  if (x < r.left + SLOT_DRAG_EDGE_PX) dx = -8;
  else if (x > r.right - SLOT_DRAG_EDGE_PX) dx = 8;
  if (!dx) return;
  const before = row.scrollLeft;
  row.scrollLeft += dx;
  // Keep the dragged card under the finger while the row scrolls beneath it.
  slotDrag.startX -= row.scrollLeft - before;
  positionSlotDrag();
}

function onSlotDragEnd(e) {
  if (!slotDrag || e.pointerId !== slotDrag.pointerId) return;
  endSlotDrag(slotDrag.active);
}

function onSlotDragCancel(e) {
  if (!slotDrag || e.pointerId !== slotDrag.pointerId) return;
  endSlotDrag(false);
}

function onSlotDragKey(e) {
  if (e.key === 'Escape' && slotDrag) endSlotDrag(false);
}

function endSlotDrag(drop) {
  const d = slotDrag;
  slotDrag = null;
  clearTimeout(d.holdTimer);
  if (d.raf) cancelAnimationFrame(d.raf);
  document.removeEventListener('pointermove', onSlotDragMove);
  document.removeEventListener('pointerup', onSlotDragEnd);
  document.removeEventListener('pointercancel', onSlotDragCancel);
  document.removeEventListener('keydown', onSlotDragKey);
  document.removeEventListener('touchmove', onSlotDragTouchMove, { passive: false });
  selectionRowEl.classList.remove('slot-drag-active');
  d.target?.classList.remove('slot-drop-target');
  d.wrap.classList.remove('slot-dragging');
  d.wrap.style.transform = '';
  if (!d.active) return;
  // The pointerup of a drag is followed by a click on the slot: don't open the picker.
  suppressSlotClick = true;
  setTimeout(() => (suppressSlotClick = false), 0);
  if (!drop || !d.target) return;
  const to = Number(d.target.dataset.unitIndex);
  const from = d.index;
  if (!Number.isInteger(to) || to === from) return;
  [state.unit[from], state.unit[to]] = [state.unit[to], state.unit[from]];
  renderSelectionRow();
  recompute();
}

// Swallows the click that follows a finished drag (capture phase, before the slot's own handler).
document.addEventListener(
  'click',
  (e) => {
    if (suppressSlotClick) {
      suppressSlotClick = false;
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true
);

function clamp(v, lo, hi) {
  if (Number.isNaN(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

function boardPointsSpent(characterId) {
  const unlockedSet = state.boardSelections[characterId];
  const charData = DATA.boardCategories?.[characterId];
  if (!unlockedSet || !charData) return 0;
  const index = buildBoardIndex(charData);
  return boardPointsSpentFromSet(index, unlockedSet);
}

const BOARD_CATEGORY_LABELS = {
  ALL_PARAMETER_UP: 'All Parameters',
  PERFORMANCE_UP: 'Performance',
  TECHNIQUE_UP: 'Technique',
  SENSE_UP: 'Sense',
  ALL_PARAMETER_UP_PERMIL_UP: 'All Parameters %',
  PERFORMANCE_UP_PERMIL_UP: 'Performance %',
  TECHNIQUE_UP_PERMIL_UP: 'Technique %',
  SENSE_UP_PERMIL_UP: 'Sense %',
  LIVE_ACTIVE_SKILL_ACTIVATION_PROBABILITY_UP_PERMIL_UP: 'Active Skill Activation Rate',
  LIVE_ACTIVE_SKILL_COOL_TIME_SHORTEN_PERMIL_UP: 'Active Skill Cooldown Shorten',
  LIVE_ACTIVE_SKILL_EFFECT_UP_PERMIL_UP: 'Score Support',
};

// ---------------------------------------------------------------------------
// Sync from the Materials Tracker (one-way: tracker -> Builder / Board Manager).
// The tracker's data file is only fetched the first time a sync is pressed.
// The tracker's saved record is re-read on every sync, so edits made on the
// Materials page in the same session are picked up.
// ---------------------------------------------------------------------------
let trackerBoardMaterialsPromise = null;
function loadTrackerBoardMaterials() {
  if (!trackerBoardMaterialsPromise) {
    trackerBoardMaterialsPromise = fetch('data/board_materials.json').then((r) => {
      if (!r.ok) throw new Error(`board_materials.json: HTTP ${r.status}`);
      return r.json();
    });
    trackerBoardMaterialsPromise.catch(() => {
      trackerBoardMaterialsPromise = null; // allow a retry
    });
  }
  return trackerBoardMaterialsPromise;
}

/** Positions the Builder's Red/Blue editor models for a holomem. */
function builderKnownPositions(characterId) {
  const charData = DATA.boardCategories?.[characterId];
  return charData ? new Set(buildBoardIndex(charData).keys()) : new Set();
}

/** Positions the Board Manager models for one Green/Yellow tab. */
function greenYellowTabPositions(variantData, tab) {
  const lists =
    tab === 'green'
      ? [variantData.card, variantData.cardGrouping, variantData.cardOther]
      : [variantData.contentScoreBonus, variantData.contentOther, variantData.contentConnector];
  const out = new Set();
  for (const list of lists) for (const n of list || []) out.add(`${n.x},${n.y}`);
  return out;
}

/** Replaces one board area of one holomem in `targetSet` with the tracker's.
 *  area: 'red' | 'blue' | 'green' | 'yellow'. Returns null when the holomem
 *  isn't in the tracker (nothing is changed then). */
function syncAreaFromTracker(boardMaterials, account, characterId, area, targetSet, knownPositions) {
  const positions = trackerAreaPositions(boardMaterials, account, characterId, area);
  if (!positions) return null;
  return syncAreaIntoSet(targetSet, positions, knownPositions);
}

/** Small "Sync from Tracker" button; label/tooltip reflect whether this
 *  holomem has tracker data. onSync is async and returns a status string. */
function makeTrackerSyncButton(label, characterIds, onSync) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'presets-btn tracker-sync-btn';
  btn.textContent = label;
  const inTracker = trackerCharacterIds();
  const available = characterIds.filter((id) => inTracker.has(id));
  if (!available.length) {
    btn.disabled = true;
    btn.title = 'Not entered on the Holomem Boards page yet - nothing to sync.';
    return btn;
  }
  btn.title = 'Replaces this board with what the Holomem Boards page has (one-way: edits here don\u2019t go back there).';
  btn.onclick = async () => {
    btn.disabled = true;
    const original = btn.textContent;
    try {
      btn.textContent = await onSync();
    } catch (err) {
      btn.textContent = 'Sync failed';
      btn.title = String(err?.message || err);
    }
    setTimeout(() => {
      btn.textContent = original;
      btn.disabled = false;
    }, 2500);
  };
  return btn;
}

/** Copies a holomem's connectors from the Holomem Boards record into the team (2026-12-01):
 *  slotTypes = ['leader', 'center'] for a Red sync, ['member', 'center'] for a Blue sync. Only
 *  holomems with connectors entered there are touched (then each slot is replaced exactly,
 *  including clearing one that's empty there), so a sync never wipes a team's what-if connectors
 *  for a holomem whose connectors were never entered. Returns how many slots it set. */
function syncConnectorsFromRecord(account, characterId, slotTypes) {
  const recorded = account.connectSlots?.[characterId];
  if (!recorded) return 0;
  if (!state.connectSelections[characterId]) state.connectSelections[characterId] = {};
  const config = state.connectSelections[characterId];
  let set = 0;
  for (const slotType of slotTypes) {
    if (recorded[slotType]) {
      config[slotType] = { ...recorded[slotType] };
      set++;
    } else delete config[slotType];
  }
  return set;
}

/** Builder masthead button: leader's Red + every unit member's Blue (nodes and connectors). */
async function syncTeamFromTracker() {
  const boardMaterials = await loadTrackerBoardMaterials();
  const account = readTrackerAccount(boardMaterials);
  const jobs = [];
  const leaderCard = state.leader.cardId ? DATA.byId[state.leader.cardId] : null;
  if (leaderCard) jobs.push([leaderCard.characterId, 'red']);
  for (const u of state.unit) {
    const card = u.cardId ? DATA.byId[u.cardId] : null;
    if (card) jobs.push([card.characterId, 'blue']);
  }
  let synced = 0;
  const missing = [];
  for (const [characterId, area] of jobs) {
    if (!DATA.boardCategories?.[characterId]) continue;
    if (!state.boardSelections[characterId]) state.boardSelections[characterId] = new Set();
    const sel = state.boardSelections[characterId];
    const result = syncAreaFromTracker(boardMaterials, account, characterId, area, sel, builderKnownPositions(characterId));
    syncConnectorsFromRecord(account, characterId, area === 'red' ? ['leader', 'center'] : ['member', 'center']);
    if (!result) {
      missing.push(DATA.boardCategories[characterId].characterName);
      continue;
    }
    const pruned = pruneDisconnected(sel);
    sel.clear();
    for (const p of pruned) sel.add(p);
    synced++;
  }
  renderSelectionRow();
  recompute();
  return { synced, total: jobs.length, missing };
}

function openBoardEditor(card, isLeaderSlotContext) {
  const characterId = card.characterId;
  const charData = DATA.boardCategories[characterId];
  if (!charData) return;
  if (!state.boardSelections[characterId]) state.boardSelections[characterId] = new Set();
  const sel = state.boardSelections[characterId];
  const boardIndex = buildBoardIndex(charData);

  // Which board area shows is based purely on which Board button was
  // clicked - Leader (red) from the leader slot, Member (blue) from a unit
  // slot - consistently, even for a character who happens to be both at
  // once. No dual-display exception: opening from one slot never shows the
  // other area, since that area's nodes don't apply from this context anyway.
  const showLeaderArea = isLeaderSlotContext;
  const showMemberArea = !isLeaderSlotContext;

  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';

  const box = document.createElement('div');
  box.className = 'picker-box board-editor-box';

  const header = document.createElement('div');
  header.className = 'picker-search';
  const areaLabel = showLeaderArea ? 'Leader (red) area' : 'Member (blue) area';
  header.innerHTML = `<div class="board-editor-title">${charData.characterName} \u00b7 Holomem Board</div><div class="board-editor-subtitle">${areaLabel}</div>`;
  header.querySelector('.board-editor-subtitle').appendChild(
    createInfoIcon(
      'Node sizes vary and are already reflected in the cost/value shown. Click any node to unlock it \u2014 if it isn\u2019t adjacent to an already-unlocked node yet, every node on the path back to the center unlocks automatically along with it. Locking a node also locks anything past it that becomes disconnected. Green (support) and Yellow (content) areas aren\u2019t modeled yet \u2014 enter those as a manual bonus for now.'
    )
  );
  const syncArea = isLeaderSlotContext ? 'red' : 'blue';
  header.appendChild(
    makeTrackerSyncButton(`Sync ${isLeaderSlotContext ? 'Red' : 'Blue'} from Holomem Boards`, [characterId], async () => {
      const boardMaterials = await loadTrackerBoardMaterials();
      const account = readTrackerAccount(boardMaterials);
      const result = syncAreaFromTracker(boardMaterials, account, characterId, syncArea, sel, new Set(boardIndex.keys()));
      const connectors = syncConnectorsFromRecord(account, characterId, syncArea === 'red' ? ['leader', 'center'] : ['member', 'center']);
      if (!result && !connectors) return 'Not in tracker';
      const pruned = pruneDisconnected(sel);
      sel.clear();
      for (const p of pruned) sel.add(p);
      refreshEditor();
      return `Synced \u2713 (${result ? result.added : 0} nodes${connectors ? `, ${connectors} connector${connectors === 1 ? '' : 's'}` : ''})`;
    })
  );
  box.appendChild(header);

  const list = document.createElement('div');
  list.className = 'picker-list board-editor-list';

  /** Renders the whole board (leader + member + connectors) as one connected spatial diagram. */
  const renderCombinedDiagram = () => {
    const leaderAnchor = charData.anchors?.leader;
    const memberAnchor = charData.anchors?.member;
    const allNodes = [];
    for (const [posKey, node] of boardIndex.entries()) {
      if (posKey === '0,0') continue; // already shown as the dedicated center marker
      const [x, y] = posKey.split(',').map(Number);
      if (node.kind === 'effect') {
        if (node.area === 'leader' && !showLeaderArea) continue;
        if (node.area === 'member' && !showMemberArea) continue;
      } else if (node.kind === 'connector') {
        const isLeaderAnchor = leaderAnchor && x === leaderAnchor.x && y === leaderAnchor.y;
        const isMemberAnchor = memberAnchor && x === memberAnchor.x && y === memberAnchor.y;
        if (isLeaderAnchor && !showLeaderArea) continue;
        if (isMemberAnchor && !showMemberArea) continue;
        if (!isLeaderAnchor && !isMemberAnchor) continue; // e.g. content(yellow) anchor - out of scope
      }
      allNodes.push({ posKey, x, y, ...node });
    }

    const xs = allNodes.map((n) => n.x).concat(0);
    const ys = allNodes.map((n) => n.y).concat(0);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spacing = 32;
    const pad = 24;
    const width = (maxX - minX) * spacing + pad * 2;
    const height = (maxY - minY) * spacing + pad * 2;
    const toScreenX = (x) => pad + (x - minX) * spacing;
    const toScreenY = (y) => pad + (maxY - y) * spacing; // +Y renders upward (toward leader path)

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', '100%');
    svg.classList.add('board-diagram');
    svg.style.maxHeight = Math.min(height, 440) + 'px';

    const centerCircle = document.createElementNS(svgNS, 'circle');
    centerCircle.setAttribute('cx', toScreenX(0));
    centerCircle.setAttribute('cy', toScreenY(0));
    centerCircle.setAttribute('r', 8);
    centerCircle.setAttribute('class', 'board-diagram-center');
    svg.appendChild(centerCircle);

    for (const n of allNodes) {
      const unlocked = sel.has(n.posKey);
      const el = document.createElementNS(svgNS, n.kind === 'connector' ? 'rect' : 'circle');
      const colorVar = n.kind === 'connector' ? '--text-faint' : n.area === 'leader' ? '--red-node' : '--blue-node';
      const radius = n.grade >= 3 ? 15 : n.grade >= 2 ? 13 : 10;

      if (n.kind === 'connector') {
        const size = 10;
        el.setAttribute('x', toScreenX(n.x) - size / 2);
        el.setAttribute('y', toScreenY(n.y) - size / 2);
        el.setAttribute('width', size);
        el.setAttribute('height', size);
        el.setAttribute('rx', 1.5);
      } else {
        el.setAttribute('cx', toScreenX(n.x));
        el.setAttribute('cy', toScreenY(n.y));
        el.setAttribute('r', radius);
      }
      el.setAttribute('class', 'board-diagram-node' + (unlocked ? ' unlocked' : ''));
      el.style.setProperty('--node-color', `var(${colorVar})`);

      const title = document.createElementNS(svgNS, 'title');
      if (n.kind === 'connector') {
        title.textContent = `Connector node \u00b7 ${n.cost}pt \u00b7 no direct effect${unlocked ? ' (unlocked)' : ''}`;
      } else {
        const isPermil = n.type.includes('PERMIL');
        const valLabel = isPermil ? `+${(n.value / 10).toFixed(1)}%` : `+${n.value} pts`;
        const singerNote = n.requiresSinger ? ' \u00b7 only when this character is a singer on the selected song' : '';
        title.textContent = `${BOARD_CATEGORY_LABELS[n.type] || n.type} \u00b7 ${valLabel} \u00b7 ${n.cost}pt \u00b7 ${n.grade >= 3 ? '3\u2605' : n.grade >= 2 ? '2\u2605' : '1\u2605'}${unlocked ? ' (unlocked)' : ''}${singerNote}`;
        if (n.requiresSinger) el.classList.add('board-diagram-node-singer');
      }
      el.appendChild(title);

      el.addEventListener('click', () => {
        if (unlocked) {
          sel.delete(n.posKey);
          const pruned = pruneDisconnected(sel);
          sel.clear();
          for (const p of pruned) sel.add(p);
        } else if (canUnlock(sel, n.x, n.y)) {
          sel.add(n.posKey);
        } else {
          // Not directly adjacent to an unlocked node yet - auto-unlock the
          // whole chain back to the center so this node becomes reachable.
          const path = findUnlockPath(boardIndex, n.x, n.y);
          if (!path) return; // no valid path exists (shouldn't happen for real board data)
          for (const posKey of path) sel.add(posKey);
        }
        refreshEditor();
      });
      svg.appendChild(el);

      if (n.kind === 'effect') {
        const iconSize = radius * 1.5;
        const img = document.createElementNS(svgNS, 'image');
        img.setAttributeNS('http://www.w3.org/1999/xlink', 'href', `images/board_icons/${n.type}.png`);
        img.setAttribute('href', `images/board_icons/${n.type}.png`);
        img.setAttribute('x', toScreenX(n.x) - iconSize / 2);
        img.setAttribute('y', toScreenY(n.y) - iconSize / 2);
        img.setAttribute('width', iconSize);
        img.setAttribute('height', iconSize);
        img.setAttribute('class', 'board-diagram-icon' + (unlocked ? ' unlocked' : ''));
        img.style.pointerEvents = 'none';
        svg.appendChild(img);
      }
    }

    list.appendChild(svg);

    const hasSingerNode = allNodes.some((n) => n.requiresSinger);
    const legend = document.createElement('div');
    legend.className = 'board-diagram-legend';
    legend.textContent = `${boardPointsSpentFromSet(boardIndex, sel)} pts spent \u00b7 squares are path connectors (no direct effect) \u00b7 click a node to unlock/lock it${hasSingerNode ? ' \u00b7 dashed border = only applies when this character is a singer on the selected song' : ''}`;
    list.appendChild(legend);
  };

  const connectSection = document.createElement('div');
  connectSection.className = 'connect-section';

  const totalEl = document.createElement('div');
  totalEl.className = 'board-total';

  function refreshEditor() {
    list.innerHTML = '';
    renderCombinedDiagram();
    totalEl.textContent = `${boardPointsSpent(characterId)} points allocated`;
    renderConnectSection();
    list.appendChild(connectSection);
    recompute();
    renderSelectionRow();
  }

  function renderConnectSection() {
    connectSection.innerHTML = '';
    const heading = document.createElement('div');
    heading.className = 'board-group-label';
    heading.innerHTML = 'Connect Effects <span class="board-info-icon" title="Assign a connector character; her boost applies automatically to whichever of your unlocked nodes fall in her exact pattern.">\u24d8</span>';
    connectSection.appendChild(heading);

    if (!state.connectSelections[characterId]) state.connectSelections[characterId] = {};
    const config = state.connectSelections[characterId];

    const SLOT_META = {
      center: { label: '\ud83c\udfaf Center' },
      leader: { label: '\ud83d\udd34 Leader' },
      member: { label: '\ud83d\udd35 Member' },
    };

    const visibleSlotTypes = ['center', showLeaderArea ? 'leader' : 'member'];
    for (const slotType of visibleSlotTypes) {
      const setup = config[slotType];
      const meta = SLOT_META[slotType];

      const row = document.createElement('div');
      row.className = 'connect-slot-row';

      const head = document.createElement('div');
      head.className = 'connect-slot-head';
      const connectorCard = setup?.connectorCardId ? DATA.byId[setup.connectorCardId] : null;
      head.innerHTML = `<span class="connect-slot-label">${meta.label}</span>`;

      const connectorBtn = document.createElement('button');
      connectorBtn.type = 'button';
      connectorBtn.className = 'board-btn';
      connectorBtn.textContent = connectorCard
        ? `${connectorCard.characterName}${connectorCard.cardSubtitle ? ' \u00b7 ' + connectorCard.cardSubtitle : ''}`
        : 'Choose connector';
      connectorBtn.onclick = () => openConnectorPicker(slotType, characterId);
      head.appendChild(connectorBtn);

      if (connectorCard) {
        const connInfo = DATA.cardConnectInfo[connectorCard.cardId];
        if (connInfo?.pattern) {
          const patternWrap = document.createElement('span');
          patternWrap.className = 'pattern-icon-wrap inline';
          patternWrap.innerHTML = buildPatternIcon(
            connInfo.pattern,
            connInfo.area === 'leader' ? '--red-node' : connInfo.area === 'member' ? '--blue-node' : '--orange'
          );
          head.appendChild(patternWrap);
        }
      }

      if (connectorCard) {
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'board-btn';
        clearBtn.textContent = '\u2715';
        clearBtn.onclick = () => {
          delete config[slotType];
          refreshEditor();
        };
        head.appendChild(clearBtn);
      }
      row.appendChild(head);

      if (connectorCard) {
        const bloomRow = document.createElement('div');
        bloomRow.className = 'connect-bloom-row';
        bloomRow.innerHTML = `<span class="slot-sub">Connector Bloom</span>`;
        const bloomInput = document.createElement('input');
        bloomInput.className = 'mini-input';
        bloomInput.type = 'number';
        bloomInput.min = 0;
        bloomInput.max = 5;
        bloomInput.value = setup.connectorBloom || 0;
        bloomInput.onchange = () => {
          setup.connectorBloom = clamp(Number(bloomInput.value), 0, 5);
          bloomInput.value = setup.connectorBloom;
          refreshEditor();
        };
        bloomRow.appendChild(bloomInput);

        const info = getConnectorInfo(connectorCard, setup.connectorBloom || 0, DATA.cardConnectInfo, DATA.cardPotentials);
        if (info) {
          const infoSpan = document.createElement('span');
          infoSpan.className = 'connect-info';
          infoSpan.textContent = `${info.nodeCount} node effect \u00b7 +${(info.boostPermil / 10).toFixed(0)}% (Lv${info.level})`;
          bloomRow.appendChild(infoSpan);
        }
        row.appendChild(bloomRow);

        if (info) {
          const anchor = charData.anchors?.[slotType];
          let hitCount = 0;
          let totalCells = info.pattern?.length || 0;
          if (anchor && anchor.x != null && info.pattern) {
            for (const offset of info.pattern) {
              const px = anchor.x + (offset.x || 0);
              const py = anchor.y + (offset.y || 0);
              const posKey = `${px},${py}`;
              const node = boardIndex.get(posKey);
              if (node && node.kind === 'effect' && sel.has(posKey)) hitCount++;
            }
          }

          const applyLine = document.createElement('div');
          applyLine.className = 'connect-budget-line';
          applyLine.textContent =
            hitCount > 0
              ? `Boosts ${hitCount} of your unlocked node${hitCount === 1 ? '' : 's'} that fall in her pattern (${totalCells} total cells, some may land on empty space)`
              : anchor?.x == null
              ? 'No connect point resolvable in this area for this character'
              : 'None of her pattern cells hit an unlocked node yet';
          row.appendChild(applyLine);
        }
      }

      connectSection.appendChild(row);
    }
  }

  function openConnectorPicker(slotType, receivingCharacterId) {
    openConnectorCardPicker((sel) => {
      if (!state.connectSelections[receivingCharacterId]) state.connectSelections[receivingCharacterId] = {};
      state.connectSelections[receivingCharacterId][slotType] = sel;
      refreshEditor();
    });
  }

  refreshEditor();
  box.appendChild(list);
  box.appendChild(totalEl);

  const close = document.createElement('div');
  close.className = 'picker-close';
  close.textContent = 'DONE';
  close.onclick = () => overlay.remove();
  box.appendChild(close);

  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
}

// ---------------------------------------------------------------------------
// Green / Yellow effects for one holomem - shown on the Holomem Boards page
// (js/materialsPage.js) beside her board. Replaces the old Board Manager page's
// summary panel (Roster merge, 2026-11-29). Reads the engine inputs
// (state.greenYellowBoardSelections / greenYellowConnectSelections), which
// applyRosterAccount() derives from the one boards record.
// ---------------------------------------------------------------------------
const GY_SINGER_TYPE_LABELS = { solo: 'Solo', group: 'Group', all: 'All (hololive)' };

/** opts: { board, unlocked (Set of node ids), setSlotConnector(slotType, sel|null), refresh() } -
 *  the page saves every connector in the boards record: 'content' (Yellow's own slot) in
 *  account.connectors, 'leader' / 'member' / 'center' in account.connectSlots (2026-12-01). */
function renderBoardEffects(container, characterId, opts) {
  container.innerHTML = '';
  const cdata = DATA.boardCategories?.[characterId];
  const variantData = cdata ? DATA.greenYellowBoard.variants[cdata.greenYellowVariant] : null;
  if (!variantData) return;
  const unlockedSet = state.greenYellowBoardSelections[characterId] || new Set();
  const label = (text) => {
    const h = document.createElement('div');
    h.className = 'board-group-label';
    h.textContent = text;
    container.appendChild(h);
  };
  const grid = (rows) => {
    const g = document.createElement('div');
    g.className = 'power-breakdown';
    for (const [l, v] of rows) {
      const a = document.createElement('span');
      a.textContent = l;
      const b = document.createElement('span');
      b.className = 'num';
      b.textContent = v;
      g.append(a, b);
    }
    container.appendChild(g);
  };

  // Green stat nodes (roster-wide: every performing member gets them)
  const statTotals = { performance: 0, technique: 0, sense: 0 };
  for (const n of variantData.card) {
    if (!unlockedSet.has(`${n.x},${n.y}`)) continue;
    const shortType = (n.effectType || '').replace('SkillTreeEffectType_SKILL_TREE_EFFECT_TYPE_', '');
    const value = Number(n.value);
    if (shortType === 'ALL_PARAMETER_UP') {
      statTotals.performance += value;
      statTotals.technique += value;
      statTotals.sense += value;
    } else if (shortType === 'PERFORMANCE_UP') statTotals.performance += value;
    else if (shortType === 'TECHNIQUE_UP') statTotals.technique += value;
    else if (shortType === 'SENSE_UP') statTotals.sense += value;
  }
  label('Green — Stat Boosts (to every unit)');
  grid([
    ['Performance', `+${statTotals.performance}`],
    ['Technique', `+${statTotals.technique}`],
    ['Sense', `+${statTotals.sense}`],
  ]);

  // Gen boost: what this board gives, and what she receives from every board in her gen(s)
  const genResult = computeGreenGroupingBonuses(state.greenYellowBoardSelections, DATA.greenYellowBoard, DATA.boardCategories, DATA.characterGroupings);
  const groupLabel = (gid) => DATA.greenYellowBoard.groupingLabels?.[gid] || gid;
  const ownTargets = new Set(Object.values(DATA.greenYellowBoard.characterGroupingNodes?.[characterId] || {}).map((n) => n.targetGroupingId));
  const givenByThis = genResult.given[characterId] || {};
  const rawIn = genResult.raw[characterId] || 0;
  const cappedIn = genResult.received[characterId] || 0;
  label('Green — Gen Boost (All Stats)');
  grid([
    ...[...ownTargets].map((gid) => [`Gives ${groupLabel(gid)}`, `+${givenByThis[gid] || 0}`]),
    ['Receives', `+${cappedIn} / ${genResult.limit}${rawIn > cappedIn ? ` (${rawIn} before cap)` : ''}`],
  ]);

  // Yellow: Solo / Group / All, each capped at 10%
  label('Yellow — Score Bonus on her songs');
  grid(
    ['solo', 'group', 'all'].map((type) => [
      GY_SINGER_TYPE_LABELS[type],
      `${(
        computeYellowScoreBonus(
          state.greenYellowBoardSelections,
          DATA.greenYellowBoard,
          DATA.boardCategories,
          [characterId],
          type,
          state.greenYellowConnectSelections,
          DATA.cardConnectInfo,
          DATA.byId,
          DATA.cardPotentials,
          yellowConnectSelections()
        ) / 10
      ).toFixed(1)}%`,
    ])
  );

  // Connect effects (2026-12-01): all four slots, saved with her boards on this page - her real
  // in-game setup. Red / Blue / Center reach a team via "Sync Red/Blue from Holomem Boards";
  // Content (Yellow's own slot) and the Center here feed Yellow directly.
  const heading = document.createElement('div');
  heading.className = 'board-group-label';
  heading.innerHTML =
    'Connect Effects <span class="board-info-icon" title="The connector cards in her four connect slots in-game. Each boosts whichever of her unlocked nodes fall in its pattern (ringed on the board). Teams pick up Red, Blue and Center with Sync Red/Blue from Holomem Boards; Yellow and Center count for her Yellow Score Bonus straight away.">ⓘ</span>';
  container.appendChild(heading);
  const recordSlots = state.rosterConnectSlots[characterId] || {};
  for (const slot of CONNECT_SLOTS) {
    const setup = slot.type === 'content' ? state.greenYellowConnectSelections[characterId] : recordSlots[slot.type];
    const row = document.createElement('div');
    row.className = 'connect-slot-row';
    const head = document.createElement('div');
    head.className = 'connect-slot-head';
    const label = document.createElement('span');
    label.className = 'connect-slot-label';
    label.style.setProperty('--slot-color', `var(${slot.colorVar})`);
    label.textContent = slot.label;
    head.appendChild(label);
    const card = setup?.connectorCardId ? DATA.byId[setup.connectorCardId] : null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'board-btn';
    btn.textContent = card ? `${card.characterName}${card.cardSubtitle ? ' · ' + card.cardSubtitle : ''}` : 'Choose connector';
    btn.onclick = () => openConnectorCardPicker((sel) => opts.setSlotConnector(slot.type, sel));
    head.appendChild(btn);
    const connInfo = card ? DATA.cardConnectInfo[card.cardId] : null;
    if (connInfo?.pattern) {
      const wrap = document.createElement('span');
      wrap.className = 'pattern-icon-wrap inline';
      wrap.innerHTML = buildPatternIcon(connInfo.pattern, slot.colorVar);
      head.appendChild(wrap);
    }
    if (card) {
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'board-btn';
      clear.textContent = '✕';
      clear.title = 'Remove this connector';
      clear.onclick = () => opts.setSlotConnector(slot.type, null);
      head.appendChild(clear);
    }
    row.appendChild(head);
    if (card) {
      const bloomRow = document.createElement('div');
      bloomRow.className = 'connect-bloom-row';
      bloomRow.innerHTML = '<span class="slot-sub">Connector Bloom</span>';
      const bloomInput = document.createElement('input');
      bloomInput.className = 'mini-input';
      bloomInput.type = 'number';
      bloomInput.min = 0;
      bloomInput.max = 5;
      bloomInput.value = setup.connectorBloom || 0;
      bloomInput.onchange = () => opts.setSlotConnector(slot.type, { ...setup, connectorBloom: clamp(Number(bloomInput.value), 0, 5) });
      bloomRow.appendChild(bloomInput);
      const info = getConnectorInfo(card, setup.connectorBloom || 0, DATA.cardConnectInfo, DATA.cardPotentials);
      if (info) {
        const infoSpan = document.createElement('span');
        infoSpan.className = 'connect-info';
        infoSpan.textContent = `${info.nodeCount} node effect · +${(info.boostPermil / 10).toFixed(0)}% (Lv${info.level})`;
        bloomRow.appendChild(infoSpan);
      }
      row.appendChild(bloomRow);
      if (connInfo?.pattern && opts.board) {
        const hit = connectorPatternCells(opts.board, slot.type, connInfo.pattern, opts.unlocked);
        const line = document.createElement('div');
        line.className = 'connect-budget-line';
        if (!hit) line.textContent = 'Her board has no such slot.';
        else if (!hit.slotUnlocked) line.textContent = `Unlock her ${slot.short} connect slot first (Dream Rank ${hit.slotNode.dreamRank}) - until then it boosts nothing.`;
        else {
          const nodes = hit.cells.filter((c) => c.node && c.node.kind !== 'connector');
          const on = nodes.filter((c) => opts.unlocked.has(c.node.id)).length;
          line.textContent = `Boosts ${on} of her unlocked node${on === 1 ? '' : 's'}${
            nodes.length > on ? ` (${nodes.length - on} more in the pattern once unlocked)` : ''
          }${hit.cells.length > nodes.length ? ` · ${hit.cells.length - nodes.length} cell${hit.cells.length - nodes.length === 1 ? '' : 's'} on empty space` : ''}.`;
        }
        row.appendChild(line);
      }
    }
    container.appendChild(row);
  }

  const note = document.createElement('div');
  note.className = 'estimate-note';
  note.textContent =
    'Green stat nodes go to every performing member of any unit (they’re roster-wide). Gen Boost “Receives” counts every board entered in her gen(s), including her own, capped at 900. Each Yellow type is capped at 10% on its own, as in the game.';
  container.appendChild(note);
}

/** Canonical key for a connect pattern (cell order doesn't matter; orientation does). */
function connectPatternKey(pattern) {
  return (pattern || [])
    .map((p) => `${p.x || 0},${p.y || 0}`)
    .sort()
    .join(';');
}

/** Every distinct pattern among connect-capable cards: [{key, pattern, nodeCount, cards}], fewest
 *  nodes first, then the most common. Built once. */
let connectShapesCache = null;
function connectShapes() {
  if (connectShapesCache) return connectShapesCache;
  const byKey = new Map();
  for (const m of DATA.members) {
    const info = DATA.cardConnectInfo[m.cardId];
    if (!info?.pattern) continue;
    const key = connectPatternKey(info.pattern);
    if (!byKey.has(key)) byKey.set(key, { key, pattern: info.pattern, nodeCount: info.pattern.length, cards: 0 });
    byKey.get(key).cards++;
  }
  connectShapesCache = [...byKey.values()].sort((a, b) => a.nodeCount - b.nodeCount || b.cards - a.cards || a.key.localeCompare(b.key));
  return connectShapesCache;
}

/** Pattern icon colour for a connector card: its own slot area's colour (the game doesn't restrict
 *  which slot a card goes in, so this is only a hint). */
function connectorAreaColor(info) {
  return info?.area === 'leader' ? '--red-node' : info?.area === 'member' ? '--blue-node' : info?.area === 'content' ? '--yellow-node' : '--orange';
}

/** Connector card picker (every connect-capable card - the game doesn't filter by area). Shared by
 *  the Team Builder's board editor and the Holomem Boards page. Filters (2026-12-01): Shape
 *  (dropdown of every distinct pattern, drawn as icons) and Rarity; kept for the session in
 *  state.connectorPickerFilters. onPick({connectorCardId, connectorBloom: 0}). */
function openConnectorCardPicker(onPick) {
  const f = state.connectorPickerFilters;
  const pOverlay = document.createElement('div');
  pOverlay.className = 'picker-overlay';
  const pBox = document.createElement('div');
  pBox.className = 'picker-box';
  const searchWrap = document.createElement('div');
  searchWrap.className = 'picker-search';
  const input = document.createElement('input');
  input.placeholder = 'Search for a connector…';
  searchWrap.appendChild(input);
  pBox.appendChild(searchWrap);
  addPickerFilters(pBox, (onChange) => renderConnectorFilterBar(onChange), () => renderPList(input.value), () => f.shapes.size + f.rarities.size);
  const count = document.createElement('div');
  count.className = 'song-picker-count';
  pBox.appendChild(count);
  const pList = document.createElement('div');
  pList.className = 'picker-list';
  pBox.appendChild(pList);
  const pClose = document.createElement('div');
  pClose.className = 'picker-close';
  pClose.textContent = 'CLOSE';
  pClose.onclick = () => pOverlay.remove();
  pBox.appendChild(pClose);
  const allConnectors = DATA.members.filter((m) => DATA.cardConnectInfo[m.cardId]);
  function renderPList(query) {
    pList.innerHTML = '';
    const q = query.trim().toLowerCase();
    const matches = allConnectors.filter((m) => {
      const info = DATA.cardConnectInfo[m.cardId];
      if (q && !m.characterName?.toLowerCase().includes(q) && !m.cardSubtitle?.toLowerCase().includes(q)) return false;
      if (f.shapes.size && !f.shapes.has(connectPatternKey(info.pattern))) return false;
      if (f.rarities.size && !f.rarities.has(rarityNumber(m.rarity))) return false;
      return true;
    });
    count.textContent = `${matches.length} of ${allConnectors.length} connectors`;
    if (!matches.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = q ? `No connector matching "${query.trim()}"${f.shapes.size || f.rarities.size ? ' with these filters' : ''}.` : 'No connector has these filters.';
      pList.appendChild(empty);
      return;
    }
    for (const m of matches) {
      const info = DATA.cardConnectInfo[m.cardId];
      const item = document.createElement('div');
      item.className = 'picker-item';
      const portrait = document.createElement('img');
      portrait.className = 'picker-item-portrait';
      portrait.src = `images/cards/${m.cardId}.webp`;
      portrait.alt = m.characterName;
      portrait.loading = 'lazy';
      item.appendChild(portrait);
      const infoDiv = document.createElement('div');
      infoDiv.innerHTML = `<div class="picker-item-name">${escapeHtml(m.characterName)} <span class="rarity-badge">${rarityLabel(m.rarity)}</span></div><div class="picker-item-sub">${escapeHtml(m.cardSubtitle || '')}</div><div class="picker-item-sub">${info.nodeCount}-node pattern · +${(info.boostPermilLevel1 / 10).toFixed(0)}–${(info.boostPermilLevel2 / 10).toFixed(0)}%</div>`;
      item.appendChild(infoDiv);
      const patternWrap = document.createElement('div');
      patternWrap.className = 'pattern-icon-wrap';
      patternWrap.innerHTML = buildPatternIcon(info.pattern, connectorAreaColor(info));
      item.appendChild(patternWrap);
      item.onclick = () => {
        pOverlay.remove();
        onPick({ connectorCardId: m.cardId, connectorBloom: 0 });
      };
      pList.appendChild(item);
    }
  }
  input.addEventListener('input', () => renderPList(input.value));
  renderPList('');
  pOverlay.appendChild(pBox);
  pOverlay.addEventListener('click', (e) => {
    if (e.target === pOverlay) pOverlay.remove();
  });
  document.body.appendChild(pOverlay);
  input.focus();
}

/** Shape + Rarity filter bar for the connector picker (looks like the card picker's). */
function renderConnectorFilterBar(onChange) {
  const f = state.connectorPickerFilters;
  const bar = document.createElement('div');
  bar.className = 'filter-bar';

  // Shape: a dropdown of every distinct pattern, each drawn as its icon (multi-select).
  const shapeGroup = document.createElement('div');
  shapeGroup.className = 'filter-group filter-group-dropdown';
  shapeGroup.innerHTML = '<span class="filter-group-label">Shape</span>';
  const shapeBtn = document.createElement('button');
  shapeBtn.type = 'button';
  shapeBtn.className = 'filter-dropdown-btn';
  const shapes = connectShapes();
  const updateShapeBtn = () => {
    shapeBtn.innerHTML = '';
    if (!f.shapes.size) {
      shapeBtn.textContent = 'All shapes';
      return;
    }
    const picked = shapes.filter((sh) => f.shapes.has(sh.key));
    for (const sh of picked.slice(0, 3)) {
      const icon = document.createElement('span');
      icon.className = 'pattern-icon-wrap inline';
      icon.innerHTML = buildPatternIcon(sh.pattern, '--orange');
      shapeBtn.appendChild(icon);
    }
    if (picked.length > 3) shapeBtn.appendChild(document.createTextNode(` +${picked.length - 3}`));
  };
  updateShapeBtn();
  shapeGroup.appendChild(shapeBtn);
  const shapePanel = document.createElement('div');
  shapePanel.className = 'filter-dropdown-panel connect-shape-panel';
  shapePanel.style.display = 'none';
  for (const sh of shapes) {
    const opt = document.createElement('label');
    opt.className = 'filter-dropdown-option connect-shape-option';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = f.shapes.has(sh.key);
    cb.onchange = () => {
      cb.checked ? f.shapes.add(sh.key) : f.shapes.delete(sh.key);
      updateShapeBtn();
      onChange();
    };
    opt.appendChild(cb);
    const icon = document.createElement('span');
    icon.className = 'pattern-icon-wrap inline';
    icon.innerHTML = buildPatternIcon(sh.pattern, '--orange');
    opt.appendChild(icon);
    opt.appendChild(document.createTextNode(`${sh.nodeCount} nodes · ${sh.cards} card${sh.cards === 1 ? '' : 's'}`));
    shapePanel.appendChild(opt);
  }
  shapeGroup.appendChild(shapePanel);
  shapeBtn.onclick = (e) => {
    e.stopPropagation();
    shapePanel.style.display = shapePanel.style.display === 'none' ? 'block' : 'none';
  };
  document.addEventListener('click', (e) => {
    if (!shapeGroup.contains(e.target)) shapePanel.style.display = 'none';
  });
  bar.appendChild(shapeGroup);

  const rarityGroup = document.createElement('div');
  rarityGroup.className = 'filter-group';
  rarityGroup.innerHTML = '<span class="filter-group-label">Rarity</span>';
  const rarities = [...new Set(DATA.members.filter((m) => DATA.cardConnectInfo[m.cardId]).map((m) => rarityNumber(m.rarity)))].sort((a, b) => b - a);
  for (const r of rarities) {
    const chip = document.createElement('label');
    chip.className = 'filter-checkbox';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = f.rarities.has(r);
    cb.onchange = () => {
      cb.checked ? f.rarities.add(r) : f.rarities.delete(r);
      onChange();
    };
    chip.appendChild(cb);
    chip.appendChild(document.createTextNode(`${r}★`));
    rarityGroup.appendChild(chip);
  }
  bar.appendChild(rarityGroup);

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'filter-clear-btn';
  clearBtn.textContent = 'Clear filters';
  clearBtn.onclick = () => {
    f.shapes.clear();
    f.rarities.clear();
    onChange();
    bar.replaceWith(renderConnectorFilterBar(onChange));
  };
  bar.appendChild(clearBtn);
  return bar;
}

/** Opens the Holomem Boards page (the Roster's one boards record). */
function openHolomemBoards() {
  return openMaterialsPage({
    onChange: (account) => {
      applyRosterAccount(account);
      recompute();
    },
    renderEffects: (container, characterId, opts) => renderBoardEffects(container, characterId, opts),
    // Patterns to ring on the board: every slot with a connector saved for this holomem.
    connectorPatterns: (characterId) =>
      CONNECT_SLOTS.map((slot) => {
        const setup = slot.type === 'content' ? state.greenYellowConnectSelections[characterId] : state.rosterConnectSlots[characterId]?.[slot.type];
        const pattern = setup?.connectorCardId ? DATA.cardConnectInfo[setup.connectorCardId]?.pattern : null;
        return pattern ? { slotType: slot.type, pattern, colorVar: slot.colorVar, label: `${slot.label} connector` } : null;
      }).filter(Boolean),
  });
}

// ---------------------------------------------------------------------------
// Picker overlay
// ---------------------------------------------------------------------------

/** Small popup for the "Calculate Green Bonus" flow: player enters the
 *  Holomem Board Bonus total shown in-game, this subtracts the site's own
 *  live Red+Blue total (passed in fresh at click time) and hands the
 *  remainder back as the Green delta - never a raw locked-in total, so
 *  future red/blue board edits keep affecting the overall total correctly. */
function openGreenBonusCalculator(currentRedBonus, currentBlueBonus, onCalculated, boardManagerGreen = null) {
  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';

  const box = document.createElement('div');
  box.className = 'picker-box green-bonus-box';

  const title = document.createElement('div');
  title.className = 'green-bonus-title';
  title.textContent = 'Calculate Green Bonus';
  box.appendChild(title);

  const img = document.createElement('img');
  img.className = 'green-bonus-reference-image';
  img.src = 'images/help/holomem_board_bonus_reference.webp';
  img.alt = 'Unit Score Details reference';
  box.appendChild(img);

  const desc = document.createElement('div');
  desc.className = 'green-bonus-desc';
  desc.textContent = 'Enter the Holomem Board Bonus shown in the Unit Score.';
  box.appendChild(desc);

  const currentLine = document.createElement('div');
  currentLine.className = 'green-bonus-current';
  currentLine.textContent = `This site's current Red + Blue total: ${(currentRedBonus + currentBlueBonus).toLocaleString()}`;
  box.appendChild(currentLine);

  const input = document.createElement('input');
  input.type = 'number';
  input.step = 1;
  input.className = 'green-bonus-input';
  input.placeholder = 'Holomem Board Bonus (in-game)';
  box.appendChild(input);

  // Accuracy check: what the Board Manager calculates for Green, and how the
  // in-game figure compares as you type.
  if (boardManagerGreen != null) {
    const bmLine = document.createElement('div');
    bmLine.className = 'green-bonus-current';
    const render = () => {
      const raw = input.value.trim();
      const implied = raw === '' ? null : Math.round(Number(raw) || 0) - (currentRedBonus + currentBlueBonus);
      bmLine.textContent =
        `Holomem Boards calculate Green: ${boardManagerGreen.toLocaleString()}` +
        (implied == null ? '' : ` \u00b7 game implies ${implied.toLocaleString()} (${implied - boardManagerGreen >= 0 ? '+' : ''}${(implied - boardManagerGreen).toLocaleString()})`);
    };
    input.addEventListener('input', render);
    render();
    box.appendChild(bmLine);
  }

  const btnRow = document.createElement('div');
  btnRow.className = 'green-bonus-btn-row';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'board-btn';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.onclick = () => overlay.remove();
  btnRow.appendChild(cancelBtn);

  const okBtn = document.createElement('button');
  okBtn.type = 'button';
  okBtn.className = 'board-btn green-bonus-ok';
  okBtn.textContent = 'OK';
  okBtn.onclick = () => {
    const raw = input.value.trim();
    if (raw === '') return;
    const ingameTotal = Math.round(Number(raw) || 0);
    const green = ingameTotal - (currentRedBonus + currentBlueBonus);
    onCalculated(green);
    overlay.remove();
  };
  btnRow.appendChild(okBtn);
  box.appendChild(btnRow);

  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
  input.focus();
}

/**
 * Adds a picker's filter bar to `box`, plus a "Filters (N)" button that only shows on phones
 * (CSS, max-width 700px): there the bar is folded away until the button is tapped, so the list
 * keeps most of the screen (owner's request, 2026-12-01). Desktop always shows the bar.
 * buildBar(onChange) renders the bar; refresh() re-renders the list; activeCount() counts ticked
 * filters for the button. Returns nothing - every filter change goes through the wrapped onChange.
 */
function addPickerFilters(box, buildBar, refresh, activeCount) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'picker-filter-toggle';
  const wrap = document.createElement('div');
  wrap.className = 'picker-filters';
  const update = () => {
    const n = activeCount();
    const open = box.classList.contains('filters-open');
    toggle.innerHTML = `Filters${n ? ` <span class="picker-filter-count">${n}</span>` : ''} <span class="picker-filter-caret">${open ? '\u25b4' : '\u25be'}</span>`;
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.onclick = () => {
    box.classList.toggle('filters-open');
    update();
  };
  wrap.appendChild(
    buildBar(() => {
      refresh();
      update();
    })
  );
  update();
  box.appendChild(toggle);
  box.appendChild(wrap);
}

function openPicker(slotState, isLeader) {
  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';

  const box = document.createElement('div');
  box.className = 'picker-box';

  const searchWrap = document.createElement('div');
  searchWrap.className = 'picker-search';
  const input = document.createElement('input');
  input.placeholder = isLeader ? 'Search for a leader\u2026' : 'Search for a unit member\u2026';
  searchWrap.appendChild(input);
  box.appendChild(searchWrap);

  addPickerFilters(box, (onChange) => renderFilterBar(onChange), () => renderList(input.value), () => {
    const f = state.pickerFilters;
    return f.types.size + f.rarities.size + f.generations.size + f.mainStats.size + (f.eventHolomems ? 1 : 0) + (f.owned ? 1 : 0);
  });

  const count = document.createElement('div');
  count.className = 'song-picker-count';
  box.appendChild(count);

  const list = document.createElement('div');
  list.className = 'picker-list';
  box.appendChild(list);

  // Card Roster (2026-12-01): owned cards' level / Bloom fill the slot when picked.
  const roster = readRoster(DATA.byId);
  /** Sets a slot to a card: the player's own level / Bloom when it's on the Card Roster, else the
   *  slot keeps its values (level capped at the card's max), as before. */
  const fillSlot = (slot, m) => {
    slot.cardId = m.cardId;
    const mine = roster.cards[m.cardId];
    if (mine) {
      slot.level = mine.level;
      slot.bloom = mine.bloom;
    } else slot.level = Math.min(slot.level, maxLevelFor(m));
  };

  const close = document.createElement('div');
  close.className = 'picker-close';
  close.textContent = 'CLOSE';
  close.onclick = () => overlay.remove();
  box.appendChild(close);

  // A unit can't hold two cards of the same holomem (2026-12-01): when picking a unit member, cards
  // of holomems already in ANOTHER unit slot are marked "In unit". Picking one asks, like the game,
  // whether to swap it in for her card in that slot (that slot changes; this one doesn't). Her other
  // cards stay directly pickable in her own slot. The leader isn't limited.
  const takenBy = new Map(); // characterId -> index in state.unit
  if (!isLeader) {
    state.unit.forEach((u, i) => {
      const c = u !== slotState && u.cardId ? DATA.byId[u.cardId] : null;
      if (c) takenBy.set(c.characterId, i);
    });
  }

  /** In-picker confirmation for a holomem who is already in another unit slot. */
  function confirmSwap(m, otherIndex) {
    box.querySelector('.picker-confirm')?.remove();
    const other = state.unit[otherIndex];
    const current = DATA.byId[other.cardId];
    const sameCard = current.cardId === m.cardId;
    const cardText = (c) => `<b>${escapeHtml(c.characterName)}</b> ${rarityLabel(c.rarity)} <span class="picker-confirm-sub">${escapeHtml(c.cardSubtitle || '')}</span>`;
    const panel = document.createElement('div');
    panel.className = 'picker-confirm';
    panel.innerHTML = sameCard
      ? `<div class="picker-confirm-text">This card is already in your unit as member ${otherIndex + 1}.</div>
         <div class="picker-confirm-btns"><button type="button" class="board-btn picker-confirm-no">OK</button></div>`
      : `<div class="picker-confirm-text">${escapeHtml(m.characterName)} is already in your unit as member ${otherIndex + 1}. Swap ${cardText(current)} for ${cardText(m)}?</div>
         <div class="picker-confirm-btns"><button type="button" class="board-btn picker-confirm-yes">Swap</button><button type="button" class="board-btn picker-confirm-no">Cancel</button></div>`;
    panel.querySelector('.picker-confirm-no').onclick = () => panel.remove();
    const yes = panel.querySelector('.picker-confirm-yes');
    if (yes) {
      yes.onclick = () => {
        fillSlot(other, m);
        overlay.remove();
        renderSelectionRow();
        recompute();
      };
    }
    box.insertBefore(panel, close);
    (yes || panel.querySelector('.picker-confirm-no')).focus();
  }

  function renderList(query) {
    list.innerHTML = '';
    const q = query.trim().toLowerCase();
    const f = state.pickerFilters;
    let pool = DATA.members;
    if (isLeader) pool = pool.filter((m) => m.leaderSkill);
    const ev = f.eventHolomems ? currentPanelEvent() : null;
    if (ev) {
      // Event holomems' cards only: the event's banner cards first, then by holomem (event order),
      // highest rarity first (stable sort keeps the data order within a rarity).
      const order = new Map(ev.holomemIds.map((id, i) => [id, i]));
      const banner = new Set(ev.bannerCards);
      pool = pool
        .filter((m) => order.has(m.characterId))
        .sort((a, b) => banner.has(b.cardId) - banner.has(a.cardId) || order.get(a.characterId) - order.get(b.characterId) || rarityNumber(b.rarity) - rarityNumber(a.rarity));
    }
    const matches = pool
      .filter((m) => !q || m.characterName?.toLowerCase().includes(q) || m.cardSubtitle?.toLowerCase().includes(q))
      .filter((m) => !f.types.size || f.types.has(m.attributeType))
      .filter((m) => !f.rarities.size || f.rarities.has(rarityNumber(m.rarity)))
      .filter((m) => !f.generations.size || f.generations.has(m.generation))
      .filter((m) => !f.mainStats.size || f.mainStats.has(mainStatOf(m)))
      .filter((m) => !f.owned || roster.cards[m.cardId]);
    count.textContent = `${matches.length} card${matches.length === 1 ? '' : 's'}${f.owned ? ' you own' : ''}`;

    if (!matches.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No matches';
      list.appendChild(empty);
      return;
    }

    for (const m of matches) {
      const item = document.createElement('div');
      item.className = 'picker-item';

      const portrait = document.createElement('img');
      portrait.className = 'picker-item-portrait';
      portrait.src = `images/cards/${m.cardId}.webp`;
      portrait.alt = m.characterName;
      portrait.loading = 'lazy';
      item.appendChild(portrait);

      const info = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'picker-item-name';
      name.innerHTML = `${m.characterName} <span class="rarity-badge">${rarityLabel(m.rarity)}</span>${ev && ev.bannerCards.includes(m.cardId) ? ' <span class="event-banner-badge" title="This event\u2019s banner card (Member bonus)">Event card</span>' : ''}`;
      info.appendChild(name);
      const sub = document.createElement('div');
      sub.className = 'picker-item-sub';
      sub.textContent = m.cardSubtitle || '';
      info.appendChild(sub);
      const mine = roster.cards[m.cardId];
      if (mine) {
        const own = document.createElement('div');
        own.className = 'picker-item-sub picker-owned-line';
        own.textContent = `\u2713 Owned \u00b7 Lv${mine.level} \u00b7 Bloom ${mine.bloom}`;
        info.appendChild(own);
      }
      item.appendChild(info);

      const takenIndex = takenBy.get(m.characterId);
      if (takenIndex !== undefined) {
        item.classList.add('picker-item-taken');
        item.title = `${m.characterName} is already in your unit (member ${takenIndex + 1}). Pick this card to swap it in there.`;
        const tag = document.createElement('span');
        tag.className = 'picker-taken-badge';
        tag.textContent = `In unit · member ${takenIndex + 1}`;
        name.appendChild(tag);
        item.onclick = () => confirmSwap(m, takenIndex);
        list.appendChild(item);
        continue;
      }

      item.onclick = () => {
        fillSlot(slotState, m);
        overlay.remove();
        renderSelectionRow();
        recompute();
      };
      list.appendChild(item);
    }
  }

  input.addEventListener('input', () => renderList(input.value));
  renderList('');

  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
  input.focus();
}

/** Builds the persistent Type/Rarity/Generation filter bar shared by the
 *  leader/member picker. Reads and writes directly to state.pickerFilters,
 *  and calls onChange whenever a filter is toggled. */
function renderFilterBar(onChange) {
  const bar = document.createElement('div');
  bar.className = 'filter-bar';

  const f = state.pickerFilters;

  const typeGroup = document.createElement('div');
  typeGroup.className = 'filter-group';
  typeGroup.innerHTML = '<span class="filter-group-label">Type</span>';
  for (const type of [
    'CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_2', // Pure
    'CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_3', // Happy
    'CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_1', // Cute
  ]) {
    const chipLabel = attrLabel(type);
    const chipClass = attrClass(type);
    const chip = document.createElement('label');
    chip.className = `filter-checkbox ${chipClass}`;
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = f.types.has(type);
    cb.onchange = () => {
      cb.checked ? f.types.add(type) : f.types.delete(type);
      onChange();
    };
    chip.appendChild(cb);
    chip.appendChild(document.createTextNode(chipLabel));
    typeGroup.appendChild(chip);
  }
  bar.appendChild(typeGroup);

  const rarityGroup = document.createElement('div');
  rarityGroup.className = 'filter-group';
  rarityGroup.innerHTML = '<span class="filter-group-label">Rarity</span>';
  for (const r of [5, 4, 3]) {
    const chip = document.createElement('label');
    chip.className = 'filter-checkbox';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = f.rarities.has(r);
    cb.onchange = () => {
      cb.checked ? f.rarities.add(r) : f.rarities.delete(r);
      onChange();
    };
    chip.appendChild(cb);
    chip.appendChild(document.createTextNode(`${r}\u2605`));
    rarityGroup.appendChild(chip);
  }
  bar.appendChild(rarityGroup);

  const statGroup = document.createElement('div');
  statGroup.className = 'filter-group';
  statGroup.innerHTML = '<span class="filter-group-label">Main Stat</span>';
  for (const stat of [
    { key: 'performance', label: 'Perf' },
    { key: 'technique', label: 'Tech' },
    { key: 'sense', label: 'Sense' },
  ]) {
    const chip = document.createElement('label');
    chip.className = 'filter-checkbox';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = f.mainStats.has(stat.key);
    cb.onchange = () => {
      cb.checked ? f.mainStats.add(stat.key) : f.mainStats.delete(stat.key);
      onChange();
    };
    chip.appendChild(cb);
    chip.appendChild(document.createTextNode(stat.label));
    statGroup.appendChild(chip);
  }
  bar.appendChild(statGroup);

  const allGenerations = [...new Set(DATA.members.map((m) => m.generation).filter(Boolean))];
  const genGroup = document.createElement('div');
  genGroup.className = 'filter-group filter-group-dropdown';
  const genLabel = document.createElement('span');
  genLabel.className = 'filter-group-label';
  genLabel.textContent = 'Generation';
  genGroup.appendChild(genLabel);

  const genBtn = document.createElement('button');
  genBtn.type = 'button';
  genBtn.className = 'filter-dropdown-btn';
  const updateGenBtnLabel = () => {
    genBtn.textContent = f.generations.size ? `${f.generations.size} selected` : 'All generations';
  };
  updateGenBtnLabel();
  genGroup.appendChild(genBtn);

  const genPanel = document.createElement('div');
  genPanel.className = 'filter-dropdown-panel';
  genPanel.style.display = 'none';
  for (const gen of allGenerations) {
    const opt = document.createElement('label');
    opt.className = 'filter-dropdown-option';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = f.generations.has(gen);
    cb.onchange = () => {
      cb.checked ? f.generations.add(gen) : f.generations.delete(gen);
      updateGenBtnLabel();
      onChange();
    };
    opt.appendChild(cb);
    opt.appendChild(document.createTextNode(gen));
    genPanel.appendChild(opt);
  }
  genGroup.appendChild(genPanel);

  genBtn.onclick = (e) => {
    e.stopPropagation();
    genPanel.style.display = genPanel.style.display === 'none' ? 'block' : 'none';
  };
  document.addEventListener('click', (e) => {
    if (!genGroup.contains(e.target)) genPanel.style.display = 'none';
  });

  bar.appendChild(genGroup);

  // Event: cards of the event holomems for the event picked in the Event Points panel.
  const eventGroup = document.createElement('div');
  eventGroup.className = 'filter-group';
  eventGroup.innerHTML = '<span class="filter-group-label">Event</span>';
  const eventChip = document.createElement('label');
  eventChip.className = 'filter-checkbox';
  const eventCb = document.createElement('input');
  eventCb.type = 'checkbox';
  eventCb.checked = f.eventHolomems;
  eventCb.onchange = () => {
    f.eventHolomems = eventCb.checked;
    onChange();
  };
  eventChip.appendChild(eventCb);
  eventChip.appendChild(document.createTextNode('Event Holomems'));
  eventGroup.appendChild(eventChip);
  const fillEventChip = () => {
    const ev = currentPanelEvent();
    eventCb.disabled = !ev;
    eventChip.classList.toggle('is-disabled', !ev);
    eventChip.title = ev
      ? `${ev.event.name}${ev.status === 'upcoming' ? ` (starts ${ev.event.start})` : ''}: ${[...new Set(DATA.members.filter((m) => ev.holomemIds.includes(m.characterId)).map((m) => m.characterName))].join(', ')}. Change the event in the Event Points panel.`
      : 'No event is running or announced right now.';
  };
  fillEventChip();
  // events.json may not have loaded yet (it loads with the Event Points panel) - fill in once it has.
  loadEvents().then(() => {
    fillEventChip();
    if (f.eventHolomems) onChange();
  });
  bar.appendChild(eventGroup);

  // Mine: only cards ticked on the Card Roster page (2026-12-01).
  const mineGroup = document.createElement('div');
  mineGroup.className = 'filter-group';
  mineGroup.innerHTML = '<span class="filter-group-label">Mine</span>';
  const ownedChip = document.createElement('label');
  ownedChip.className = 'filter-checkbox';
  const ownedCb = document.createElement('input');
  ownedCb.type = 'checkbox';
  ownedCb.checked = f.owned;
  ownedCb.onchange = () => {
    f.owned = ownedCb.checked;
    onChange();
  };
  ownedChip.appendChild(ownedCb);
  ownedChip.appendChild(document.createTextNode('Cards I own'));
  const ownedCount = Object.keys(readRoster(DATA.byId).cards).length;
  if (!ownedCount && !f.owned) {
    ownedCb.disabled = true;
    ownedChip.classList.add('is-disabled');
    ownedChip.title = 'Tick your cards on the Card Roster page (Roster menu) first.';
  } else ownedChip.title = `${ownedCount} card${ownedCount === 1 ? '' : 's'} on your Card Roster (Roster menu). Picking one fills in its level and Bloom.`;
  mineGroup.appendChild(ownedChip);
  bar.appendChild(mineGroup);

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'filter-clear-btn';
  clearBtn.textContent = 'Clear filters';
  clearBtn.onclick = () => {
    f.types.clear();
    f.rarities.clear();
    f.generations.clear();
    f.mainStats.clear();
    f.eventHolomems = false;
    f.owned = false;
    onChange();
    // Re-render the bar itself so checkboxes visually reset too.
    bar.replaceWith(renderFilterBar(onChange));
  };
  bar.appendChild(clearBtn);

  return bar;
}

// ---------------------------------------------------------------------------
// Song select
// ---------------------------------------------------------------------------

/** Resolves a list of characterIds to display names via the loaded card roster
 *  (many cards share a characterId, so any match works). */
function resolveSingerNames(characterIds) {
  if (!characterIds?.length) return '';
  return characterIds
    .map((id) => DATA.members.find((m) => m.characterId === id)?.characterName)
    .filter(Boolean)
    .join(', ');
}

function renderSongSlot(onPicked = null) {
  const song = state.songId ? DATA.songs.find((s) => s.id === state.songId) : null;

  const slot = document.createElement('div');
  slot.className = 'slot' + (song ? '' : ' empty');

  if (!song) {
    const badge = document.createElement('div');
    badge.className = 'slot-badge attr-empty';
    badge.textContent = '\u266a';
    slot.appendChild(badge);
  }

  const info = document.createElement('div');
  info.className = 'slot-info';
  const name = document.createElement('div');
  name.className = 'slot-name';
  name.textContent = song ? song.title : 'Choose a song';
  info.appendChild(name);

  if (song) {
    const durationLine = document.createElement('div');
    durationLine.className = 'slot-sub';
    durationLine.textContent = `${Math.floor((song.playingSeconds || 0) / 60)}:${String((song.playingSeconds || 0) % 60).padStart(2, '0')}`;
    info.appendChild(durationLine);

    const singers = resolveSingerNames(song.characterIds);
    if (singers) {
      const singerLine = document.createElement('div');
      singerLine.className = 'attr-chip song-singer-chip';
      singerLine.textContent = singers;
      info.appendChild(singerLine);
    }
  } else {
    const sub = document.createElement('div');
    sub.className = 'slot-sub';
    sub.textContent = 'Click to search from song list';
    info.appendChild(sub);
  }

  slot.appendChild(info);

  slot.addEventListener('click', () => openSongPicker(onPicked));
  return slot;
}

/** Sets the song bar's song (and optionally its difficulty) - used by the song picker and the
 *  "use this song" hand-offs from Song Ranking / Challenge Live. */
function selectSong(songId, difficulty = null) {
  if (songId !== state.songId) {
    state.songId = songId;
    if (state.yellowSource == null && state.manualYellowNodePercent != null) state.yellowSource = 'manual'; // keep a manual user on manual after the reset below
    state.manualYellowNodePercent = null; // song-specific value - stale carry-over would silently corrupt the new song's calculation
  }
  if (difficulty && DIFFICULTIES.includes(difficulty)) state.difficulty = difficulty;
  recompute();
}

/** Small foldable "How is this calculated?" box for the long method notes. */
function makeHowNote(text) {
  const details = document.createElement('details');
  details.className = 'how-note';
  const summary = document.createElement('summary');
  summary.textContent = 'How is this calculated?';
  details.appendChild(summary);
  const body = document.createElement('div');
  body.className = 'estimate-note';
  body.textContent = text;
  details.appendChild(body);
  return details;
}

const SONG_SINGER_TYPE_LABELS = { solo: 'Solo', group: 'Unit', all: 'Group' };

function openSongPicker(onPicked = null) {
  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';

  const box = document.createElement('div');
  box.className = 'picker-box';

  const searchWrap = document.createElement('div');
  searchWrap.className = 'picker-search';
  const input = document.createElement('input');
  input.placeholder = 'Search for a song or singer…';
  searchWrap.appendChild(input);
  box.appendChild(searchWrap);

  addPickerFilters(box, (onChange) => renderSongFilterBar(onChange), () => renderList(input.value), () => {
    const f = state.songPickerFilters;
    return f.event.size + (f.leaderSings ? 1 : 0) + f.singerTypes.size + f.categories.size;
  });

  const count = document.createElement('div');
  count.className = 'song-picker-count';
  box.appendChild(count);

  const list = document.createElement('div');
  list.className = 'picker-list';
  box.appendChild(list);

  const close = document.createElement('div');
  close.className = 'picker-close';
  close.textContent = 'CLOSE';
  close.onclick = () => overlay.remove();
  box.appendChild(close);

  const nameById = new Map(DATA.members.map((m) => [m.characterId, m.characterName]));

  function renderList(query) {
    list.innerHTML = '';
    const q = query.trim().toLowerCase();
    const f = state.songPickerFilters;
    const ev = currentPanelEvent();
    const eventSongs = new Set(ev?.songIds || []);
    const highlightHolomems = ev?.highlightHolomemIds || [];
    const leaderCard = state.leader.cardId ? DATA.byId[state.leader.cardId] : null;
    const leaderId = leaderCard?.characterId || null;
    const singerNames = (s) => (s.characterIds || []).map((id) => nameById.get(id)).filter(Boolean);

    const matches = DATA.songs.filter((s) => {
      const singers = s.characterIds || [];
      if (q && !s.title?.toLowerCase().includes(q) && !singerNames(s).some((n) => n.toLowerCase().includes(q))) return false;
      if (f.event.size) {
        const isEvent = eventSongs.has(s.id);
        const isHighlight = highlightHolomems.some((id) => singers.includes(id));
        if (!((f.event.has('event') && isEvent) || (f.event.has('highlight') && isHighlight))) return false;
      }
      if (f.leaderSings && !(leaderId && singers.includes(leaderId))) return false;
      if (f.singerTypes.size && !f.singerTypes.has(s.musicSingerType)) return false;
      if (f.categories.size && !f.categories.has(s.musicCategory)) return false;
      return true;
    });
    // The event's own songs first when filtering on them; otherwise the data order.
    if (f.event.has('event')) matches.sort((a, b) => eventSongs.has(b.id) - eventSongs.has(a.id));

    count.textContent = `${matches.length} of ${DATA.songs.length} songs`;

    if (!matches.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No matches';
      list.appendChild(empty);
      return;
    }

    for (const s of matches) {
      const item = document.createElement('div');
      item.className = 'picker-item';

      const badge = document.createElement('div');
      badge.className = 'slot-badge attr-empty';
      badge.style.width = '26px';
      badge.style.height = '26px';
      badge.style.fontSize = '11px';
      badge.textContent = '♪';
      item.appendChild(badge);

      const info = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'picker-item-name';
      name.textContent = s.title;
      if (eventSongs.has(s.id)) {
        const tag = document.createElement('span');
        tag.className = 'event-banner-badge';
        tag.title = `One of ${ev.event.name}’s own songs`;
        tag.textContent = 'Event song';
        name.appendChild(document.createTextNode(' '));
        name.appendChild(tag);
      }
      info.appendChild(name);
      const sub = document.createElement('div');
      sub.className = 'picker-item-sub';
      const secs = s.playingSeconds || 0;
      const singers = s.musicSingerType === 'all' ? 'all of hololive' : singerNames(s).join(', ');
      sub.textContent = [
        `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
        SONG_SINGER_TYPE_LABELS[s.musicSingerType] || s.musicSingerType,
        s.musicCategory === 'cover' ? 'Cover' : s.musicCategory === 'original' ? 'Original' : null,
        singers,
      ]
        .filter(Boolean)
        .join(' · ');
      info.appendChild(sub);
      if (leaderCard && (s.characterIds || []).includes(leaderId)) {
        const sings = document.createElement('div');
        sings.className = 'picker-item-sub song-picker-sings';
        sings.textContent = `✓ ${leaderCard.shortName} sings this`;
        info.appendChild(sings);
      }
      item.appendChild(info);

      item.onclick = () => {
        overlay.remove();
        selectSong(s.id);
        onPicked?.();
      };
      list.appendChild(item);
    }
  }

  input.addEventListener('input', () => renderList(input.value));
  renderList('');
  // events.json loads with the Event Points panel - refresh once it's there (Event filters, tags).
  loadEvents().then(() => overlay.isConnected && renderList(input.value));

  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
  input.focus();
}

/** Filter bar for the song picker (same look as the card picker's). Reads and writes
 *  state.songPickerFilters and calls onChange whenever a filter changes. */
function renderSongFilterBar(onChange) {
  const f = state.songPickerFilters;
  const bar = document.createElement('div');
  bar.className = 'filter-bar';

  const chip = (group, label, checked, onToggle) => {
    const el = document.createElement('label');
    el.className = 'filter-checkbox';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = checked;
    cb.onchange = () => {
      onToggle(cb.checked);
      onChange();
    };
    el.appendChild(cb);
    el.appendChild(document.createTextNode(label));
    group.appendChild(el);
    return { el, cb };
  };
  const toggleIn = (set, key) => (on) => (on ? set.add(key) : set.delete(key));
  const newGroup = (label) => {
    const g = document.createElement('div');
    g.className = 'filter-group';
    g.innerHTML = `<span class="filter-group-label">${label}</span>`;
    bar.appendChild(g);
    return g;
  };

  // Event: the event picked in the Event Points panel (same as the card picker's Event Holomems).
  const eventGroup = newGroup('Event');
  const eventChip = chip(eventGroup, 'Event songs', f.event.has('event'), toggleIn(f.event, 'event'));
  const highlightChip = chip(eventGroup, 'Highlight', f.event.has('highlight'), toggleIn(f.event, 'highlight'));
  const fillEventChips = () => {
    const ev = currentPanelEvent();
    for (const c of [eventChip, highlightChip]) {
      c.cb.disabled = !ev;
      c.el.classList.toggle('is-disabled', !ev);
    }
    if (!ev) {
      eventChip.el.title = highlightChip.el.title = 'No event is running or announced right now.';
      return;
    }
    const names = (ids) => resolveSingerNames(ids);
    const when = ev.status === 'upcoming' ? ` (starts ${ev.event.start})` : '';
    eventChip.el.title = ev.songIds.length
      ? `${ev.event.name}${when}: its own ${ev.songIds.length} song${ev.songIds.length === 1 ? '' : 's'}. Change the event in the Event Points panel.`
      : `${ev.event.name}${when}: its songs aren’t in the game data yet.`;
    highlightChip.el.title = `Songs Highlight can pick in ${ev.event.name}: any song sung by ${names(ev.highlightHolomemIds) || 'the event holomems'}${
      ev.event.type === 'spotlight' ? ' (the chapter picked in the Event Points panel)' : ''
    }.`;
  };
  fillEventChips();
  loadEvents().then(fillEventChips);

  // Leader: the current leader is one of the credited singers.
  const leaderGroup = newGroup('Leader');
  const leaderCard = state.leader.cardId ? DATA.byId[state.leader.cardId] : null;
  const leaderChip = chip(leaderGroup, leaderCard ? `${leaderCard.shortName} sings` : 'Leader sings', f.leaderSings, (on) => (f.leaderSings = on));
  leaderChip.el.title = leaderCard
    ? `Songs ${leaderCard.characterName} sings in, so her singer-only Red board nodes count.`
    : 'Choose a leader first.';
  leaderChip.cb.disabled = !leaderCard;
  leaderChip.el.classList.toggle('is-disabled', !leaderCard);

  const typeGroup = newGroup('Singers');
  for (const [key, label] of Object.entries(SONG_SINGER_TYPE_LABELS)) {
    const c = chip(typeGroup, label, f.singerTypes.has(key), toggleIn(f.singerTypes, key));
    c.el.title = { solo: 'One holomem’s song', group: 'A unit song: several credited holomems', all: 'Sung by all of hololive' }[key];
  }

  const catGroup = newGroup('Song');
  chip(catGroup, 'Original', f.categories.has('original'), toggleIn(f.categories, 'original'));
  chip(catGroup, 'Cover', f.categories.has('cover'), toggleIn(f.categories, 'cover'));

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'filter-clear-btn';
  clearBtn.textContent = 'Clear filters';
  clearBtn.onclick = () => {
    f.event.clear();
    f.leaderSings = false;
    f.singerTypes.clear();
    f.categories.clear();
    onChange();
    bar.replaceWith(renderSongFilterBar(onChange));
  };
  bar.appendChild(clearBtn);
  return bar;
}

// ---------------------------------------------------------------------------
// Compute + render results
// ---------------------------------------------------------------------------

/** Pure computation core - takes a team-state-shaped object (matching what a
 *  preset stores: leader, unit, boardSelections, connectSelections, songId)
 *  and returns everything needed to render results, without touching global
 *  `state` or any DOM. Used by both the main page's recompute() and the
 *  Compare feature, so both stay consistent with a single source of truth. */
/** Returns board/connect bonuses with passive Activation Rate UP added to the
 *  per-card activationProbabilityPermil map (sources sum, as with board nodes).
 *  Returns the input object unchanged when there is nothing to add. */
function withPassiveProbUp(bonuses, passiveProbUp) {
  if (!passiveProbUp || !Object.keys(passiveProbUp).length) return bonuses;
  const merged = { ...bonuses.activationProbabilityPermil };
  for (const [cardId, permil] of Object.entries(passiveProbUp)) merged[cardId] = (merged[cardId] || 0) + permil;
  return { ...bonuses, activationProbabilityPermil: merged };
}

function computeFullResult(team, songOverride) {
  const leaderCard = team.leader.cardId ? DATA.byId[team.leader.cardId] : null;
  const unitFilled = team.unit.every((u) => u.cardId);
  if (!leaderCard || !unitFilled) return null;

  const unit = team.unit.map((u) => ({ card: DATA.byId[u.cardId], level: u.level, bloom: u.bloom }));
  const data = { members: DATA.cardPotentials, characterGroupings: DATA.characterGroupings };

  const result = computeUnit(
    { leaderCard, leaderLevel: team.leader.level, leaderBloom: team.leader.bloom, unit },
    data
  );

  const slots = unit.map((u) => ({
    characterId: u.card.characterId,
    cardId: u.card.cardId,
    isUnitMember: true,
    isLeaderSlot: u.card.characterId === leaderCard.characterId,
  }));
  const leaderAlsoInUnit = slots.some((s) => s.isLeaderSlot);
  if (!leaderAlsoInUnit) {
    slots.push({ characterId: leaderCard.characterId, cardId: leaderCard.cardId, isUnitMember: false, isLeaderSlot: true });
  }
  // Which song determines singer-conditional Leader board nodes: an explicit
  // override (Compare page's own per-side song choice) takes priority over
  // the team's own saved songId (used everywhere else, including main page).
  const currentSong = songOverride !== undefined ? songOverride : team.songId ? DATA.songs.find((s) => s.id === team.songId) : null;
  const songSingerCharacterIds = currentSong?.characterIds || [];
  const boardBonuses = computeBoardBonuses(team.boardSelections, DATA.boardCategories, slots, songSingerCharacterIds);
  const connectBonuses = computeConnectBonuses(
    team.connectSelections,
    DATA.boardCategories,
    team.boardSelections,
    DATA.cardConnectInfo,
    DATA.byId,
    DATA.cardPotentials,
    slots,
    songSingerCharacterIds,
    state.greenYellowBoardSelections,
    DATA.greenYellowBoard
  );
  const combinedBonuses = mergeBoardBonuses(boardBonuses, connectBonuses);

  const memberOnlySlots = slots.map((s) => ({ ...s, isLeaderSlot: false }));
  const memberOnlyBoardBonuses = computeBoardBonuses(team.boardSelections, DATA.boardCategories, memberOnlySlots, songSingerCharacterIds);
  const memberOnlyConnectBonuses = computeConnectBonuses(
    team.connectSelections,
    DATA.boardCategories,
    team.boardSelections,
    DATA.cardConnectInfo,
    DATA.byId,
    DATA.cardPotentials,
    memberOnlySlots,
    songSingerCharacterIds,
    state.greenYellowBoardSelections,
    DATA.greenYellowBoard
  );
  const memberOnlyCombined = mergeBoardBonuses(memberOnlyBoardBonuses, memberOnlyConnectBonuses);
  const pureBaseStats = result.memberStats.map((m) => ({ cardId: m.cardId, stats: { ...m.stats } }));
  const baseStats = result.memberStats.map((m) => {
    const stats = { ...m.stats };
    const permil = memberOnlyCombined.statPermil[m.cardId];
    if (permil) {
      stats.performance = Math.round(stats.performance * (1 + permil.performance / 1000));
      stats.technique = Math.round(stats.technique * (1 + permil.technique / 1000));
      stats.sense = Math.round(stats.sense * (1 + permil.sense / 1000));
    }
    const flat = memberOnlyCombined.statFlat[m.cardId];
    if (flat) {
      stats.performance += flat.performance;
      stats.technique += flat.technique;
      stats.sense += flat.sense;
    }
    return { cardId: m.cardId, stats };
  });

  // applyBoardBonuses mutates result.actives' cooldown/activation-probability
  // IN PLACE (correct and needed for the per-song coverage table, which
  // deliberately simulates the board-boosted schedule) - but the Unit Score
  // base pass needs the TRUELY unboosted mag/prob/cooldown/duration, since
  // board effects belong only in its own separate boosted pass. Snapshot
  // before the mutation so both are available.
  const pureActives = result.actives.map((a) => ({ ...a }));

  // Passive Activation Rate UP (Luna 0121) behaves exactly like board Activation
  // Rate UP (confirmed in-game 2026-11-25), so the active schedule uses board +
  // passive together. combinedBonuses itself stays board/connect-only (the Unit
  // Score credits the passive share to its Passive line). No such passive in
  // the unit -> passiveProbUp is {} and nothing changes.
  const passiveProbUp = computePassiveActivationUp(result.passives);
  applyBoardBonuses(result, withPassiveProbUp(combinedBonuses, passiveProbUp));

  const scoreSupport = mergeScoreSupport(computeScoreSupport(result.passives), combinedBonuses.scoreSupportPermil, computeLeaderScoreSupport(result.leader));

  // Active-granted Score Support (Koyori 0124) is NOT folded in here: it is
  // window-gated, so the engine applies it per second (Unit Score base and
  // boosted passes, coverage timeline) from the active results themselves.

  return { leaderCard, unit, result, scoreSupport, baseStats, pureBaseStats, song: currentSong, combinedBonuses, pureActives, passiveProbUp, team };
}

// ---------------------------------------------------------------------------
// Builder tabs (2026-11 revamp). The team row stays on top; below it, one tab
// at a time is rendered for the current team - only the open tab does any work.
// Unit / Skill Coverage / Events use the song bar's song + difficulty;
// Challenge Live and Song Ranking pick their own songs.
// ---------------------------------------------------------------------------
const BUILDER_TABS = ['unit', 'coverage', 'events', 'challenge', 'ranking'];
const SONG_TABS = new Set(['unit', 'coverage', 'events']);
const TAB_STORAGE_KEY = 'hoshidori_builder_tab';
function readStoredTab() {
  try {
    const t = localStorage.getItem(TAB_STORAGE_KEY);
    return BUILDER_TABS.includes(t) ? t : 'unit';
  } catch {
    return 'unit';
  }
}
state.activeTab = readStoredTab();
let lastComputed = null;

function recompute() {
  const computed = computeFullResult(state);
  lastComputed = computed;
  renderSongBar(computed);
  renderTeamMini(computed);
  renderActiveTab(computed);
}

const INCOMPLETE_TEXT = 'Select a leader and all 5 unit members above to see results.';

function renderActiveTab(computed = lastComputed) {
  switch (state.activeTab) {
    case 'unit':
      return renderUnitTab(computed);
    case 'coverage':
      return renderCoverageTab(computed);
    case 'events':
      return renderEventsTab(computed);
    case 'challenge':
    case 'ranking':
      return scheduleTeamTab(computed);
  }
}

function renderUnitTab(computed) {
  if (!computed) {
    const leaderCard = state.leader.cardId ? DATA.byId[state.leader.cardId] : null;
    renderInfoRowIncomplete(leaderCard);
    powerRowEl.innerHTML = '';
    return;
  }
  const { leaderCard, unit, result, scoreSupport, baseStats } = computed;
  renderInfoRow(result, leaderCard, unit, scoreSupport, baseStats);
  renderPowerRow(computed);
}

function renderCoverageTab(computed) {
  if (!computed) {
    coverageRowEl.className = 'panel';
    coverageRowEl.innerHTML = `<div class="empty-state">${INCOMPLETE_TEXT}</div>`;
    return;
  }
  renderCoverageRow(computed);
}

function renderEventsTab(computed) {
  const host = document.getElementById('events-tab');
  host.innerHTML = '';
  if (!computed) {
    host.innerHTML = `<div class="panel"><div class="empty-state">${INCOMPLETE_TEXT}</div></div>`;
    return;
  }
  const songScore = computeSongScore(computed);
  const panel = document.createElement('div');
  panel.className = 'panel';
  host.appendChild(panel);
  if (!songScore) {
    panel.innerHTML = '<div class="empty-state">Choose a song in the song bar above \u2014 the event points use its length and your score on it.</div>';
    return;
  }
  if (!songScore.scoreData) {
    panel.innerHTML =
      songScore.noteDensityEntries === undefined
        ? '<div class="empty-state">Loading the chart\u2026</div>'
        : '<div class="empty-state">No chart data for this song and difficulty yet \u2014 pick another in the song bar.</div>';
    return;
  }
  const eventEl = document.createElement('div');
  eventEl.className = 'event-panel';
  panel.appendChild(eventEl);
  renderEventPanel(eventEl, {
    unit: computed.unit,
    song: songScore.song,
    maxScore: songScore.scoreData.grandTotal,
    autoScore: songScore.scoreData.autoTotal ?? null,
    characterName: (id) => DATA.members.find((m) => m.characterId === id)?.characterName || id,
  });
}

// Challenge Live and Song Ranking score many songs, so they re-render only when the team
// itself changes (not on song-bar changes), a short pause after the last edit.
let teamTabTimer = null;
const teamTabRendered = { challenge: null, ranking: null }; // team key each tab last rendered for
function scheduleTeamTab(computed) {
  const tab = state.activeTab;
  const host = document.getElementById(tab === 'challenge' ? 'challenge-tab' : 'ranking-tab');
  if (!computed) {
    teamTabRendered[tab] = null;
    host.innerHTML = `<div class="panel"><div class="empty-state">${INCOMPLETE_TEXT}</div></div>`;
    return;
  }
  const key = challengeTeamKey();
  if (teamTabRendered[tab] === key && host.firstChild) return;
  clearTimeout(teamTabTimer);
  const first = !host.firstChild || teamTabRendered[tab] === null;
  if (!first) host.classList.add('is-stale');
  teamTabTimer = setTimeout(
    () => {
      if (state.activeTab !== tab) return;
      host.classList.remove('is-stale');
      host.innerHTML = '';
      const mount = document.createElement('div');
      host.appendChild(mount);
      teamTabRendered[tab] = challengeTeamKey();
      if (tab === 'challenge') renderChallengeInto(mount);
      else renderRankingInto(mount);
    },
    first ? 0 : 400
  );
}

function setTab(tab, { updateHash = true } = {}) {
  if (!BUILDER_TABS.includes(tab)) tab = 'unit';
  const changed = state.activeTab !== tab;
  state.activeTab = tab;
  try {
    localStorage.setItem(TAB_STORAGE_KEY, tab);
  } catch {
    /* not remembered */
  }
  for (const btn of document.querySelectorAll('.builder-tab')) {
    const on = btn.dataset.tab === tab;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  }
  for (const panel of document.querySelectorAll('.builder-panel')) panel.hidden = panel.dataset.panel !== tab;
  if (updateHash) {
    try {
      history.replaceState(null, '', `#builder/${tab}`);
    } catch {
      /* ignore */
    }
  }
  if (changed || updateHash) {
    renderSongBar(lastComputed);
    renderActiveTab(lastComputed);
  }
}

/** Song + difficulty for the song tabs; a one-line note on the tabs that pick their own songs. */
function renderSongBar(computed) {
  const bar = document.getElementById('song-bar');
  if (!bar) return;
  bar.innerHTML = '';
  const usesSong = SONG_TABS.has(state.activeTab);
  bar.classList.toggle('is-note', !usesSong);
  if (!usesSong) {
    const note = document.createElement('div');
    note.className = 'song-bar-note';
    note.textContent =
      (state.activeTab === 'challenge' ? 'Challenge Live picks its own songs for each Stage.' : 'Song Ranking scores every song your leader sings.') +
      ' The song bar is used by Unit, Skill Coverage and Events.';
    bar.appendChild(note);
    return;
  }

  const songGroup = document.createElement('div');
  songGroup.className = 'song-bar-group song-bar-song';
  const songLabel = document.createElement('div');
  songLabel.className = 'song-bar-label';
  songLabel.textContent = 'Song';
  songGroup.appendChild(songLabel);
  songGroup.appendChild(renderSongSlot());
  bar.appendChild(songGroup);

  const diffGroup = document.createElement('div');
  diffGroup.className = 'song-bar-group';
  const diffLabel = document.createElement('div');
  diffLabel.className = 'song-bar-label';
  diffLabel.textContent = 'Difficulty';
  diffGroup.appendChild(diffLabel);
  renderDifficultyPicker(diffGroup, recompute);
  bar.appendChild(diffGroup);

  const song = state.songId ? DATA.songs.find((sg) => sg.id === state.songId) : null;
  const leaderCard = state.leader.cardId ? DATA.byId[state.leader.cardId] : null;
  if (song && leaderCard) {
    const sings = (song.characterIds || []).includes(leaderCard.characterId);
    const chip = document.createElement('div');
    chip.className = 'song-bar-sings ' + (sings ? 'yes' : 'no');
    chip.textContent = sings ? `\u2713 ${leaderCard.shortName} sings this` : `\u2717 ${leaderCard.shortName} doesn\u2019t sing this`;
    chip.title = sings
      ? 'Your leader is a credited singer, so her singer-only Red board nodes count.'
      : 'Your leader isn\u2019t a credited singer, so her singer-only Red board nodes don\u2019t count on this song.';
    bar.appendChild(chip);
  }
}

/** "Presets ▾" in the compact team bar: load a saved team from any tab without scrolling up. */
function renderTeamMiniPresets() {
  const wrap = document.createElement('div');
  wrap.className = 'team-mini-presets';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'team-mini-preset-btn';
  btn.textContent = 'Presets \u25be';
  btn.setAttribute('aria-expanded', 'false');
  const menu = document.createElement('div');
  menu.className = 'team-mini-preset-menu';
  menu.hidden = true;
  const fill = () => {
    menu.innerHTML = '';
    const presets = loadPresetsFromStorage();
    if (!presets.length) {
      const empty = document.createElement('div');
      empty.className = 'team-mini-preset-empty';
      empty.textContent = 'No saved presets yet.';
      menu.appendChild(empty);
    }
    for (const preset of presets) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'team-mini-preset-item';
      const loaded = `${preset.savedAt}|${preset.name}` === lastLoadedPresetKey;
      item.innerHTML = `<span class="team-mini-preset-name">${escapeHtml(preset.name)}${loaded ? ' <span class="team-mini-preset-tag">loaded</span>' : ''}</span><span class="team-mini-preset-sub">${escapeHtml(presetSummaryLine(preset))}</span>`;
      item.onclick = () => {
        menu.hidden = true;
        const y = window.scrollY; // stay where the player was reading (re-rendering can jump the page)
        applyPreset(preset);
        requestAnimationFrame(() => window.scrollTo(0, y));
      };
      menu.appendChild(item);
    }
    const manage = document.createElement('button');
    manage.type = 'button';
    manage.className = 'team-mini-preset-manage';
    manage.textContent = 'Save or manage presets\u2026';
    manage.onclick = () => {
      menu.hidden = true;
      openPresetsPanel();
    };
    menu.appendChild(manage);
  };
  btn.onclick = (e) => {
    e.stopPropagation();
    const open = menu.hidden;
    if (open) fill();
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  wrap.append(btn, menu);
  return wrap;
}

/** Compact team bar under the menu, shown once the full team row has scrolled away, so a card
 *  can be swapped (tap a portrait) while looking at any tab. */
function renderTeamMini(computed = lastComputed) {
  const mini = document.getElementById('team-mini');
  if (!mini) return;
  mini.innerHTML = '';
  const slots = [{ slot: state.leader, isLeader: true }, ...state.unit.map((u) => ({ slot: u, isLeader: false }))];
  const list = document.createElement('div');
  list.className = 'team-mini-cards';
  for (const { slot, isLeader } of slots) {
    const card = slot.cardId ? DATA.byId[slot.cardId] : null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'team-mini-card' + (isLeader ? ' is-leader' : '') + (card ? '' : ' is-empty');
    btn.title = card ? `${card.characterName} \u2014 ${card.cardSubtitle || ''} (tap to change)` : isLeader ? 'Choose leader' : 'Choose member';
    if (card) {
      const img = document.createElement('img');
      img.src = `images/cards/${card.cardId}.webp`;
      img.alt = '';
      img.loading = 'lazy';
      btn.appendChild(img);
      const name = document.createElement('span');
      name.textContent = card.shortName;
      btn.appendChild(name);
    } else {
      btn.appendChild(document.createTextNode(isLeader ? 'L' : '+'));
    }
    btn.onclick = () => openPicker(slot, isLeader);
    list.appendChild(btn);
  }
  mini.appendChild(list);

  const info = document.createElement('div');
  info.className = 'team-mini-info';
  const song = state.songId ? DATA.songs.find((sg) => sg.id === state.songId) : null;
  if (song && SONG_TABS.has(state.activeTab)) {
    const songEl = document.createElement('span');
    songEl.className = 'team-mini-song';
    songEl.textContent = `${song.title} \u00b7 ${state.difficulty[0].toUpperCase() + state.difficulty.slice(1)}`;
    info.appendChild(songEl);
  }
  if (computed) {
    const score = computeUnitScoreBreakdown(computed, { quiet: true }).unitScore;
    const scoreEl = document.createElement('span');
    scoreEl.className = 'team-mini-score';
    scoreEl.innerHTML = `<span class="team-mini-score-label">Unit Score</span> ${score.toLocaleString()}`;
    info.appendChild(scoreEl);
  }
  info.appendChild(renderTeamMiniPresets());
  const up = document.createElement('button');
  up.type = 'button';
  up.className = 'team-mini-up';
  up.textContent = 'Edit team \u2191';
  up.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  info.appendChild(up);
  mini.appendChild(info);
}

// ---------------------------------------------------------------------------
// Site menu + page links. Every page has an address (#materials, #faq, ...);
// opening one closes whatever page was open, and closing a page (its own
// "Back to Builder" button, Escape, ...) puts the address back to the Builder.
// ---------------------------------------------------------------------------
const PAGE_OPENERS = {
  compare: (r) => openComparePage(r?.tab),
  boards: () => openHolomemBoards(),
  'rank-calc': () => openRankPage(),
  'my-cards': () =>
    openCardRosterPage({
      members: DATA.members,
      cardsById: DATA.byId,
      rarityNumber,
      rarityLabel,
      attrLabel,
      attrClass,
      genLabel,
    }),
  cards: () => openCardViewer(),
  songs: () => openMusicViewer(),
  'cost-calc': () => openCostCalculator(),
  activity: () => openCharacterActivityView(),
  backup: () => openDataTransfer(),
  faq: () => openFaqFromHash(),
  'whats-new': () => openWhatsNew(),
  'how-to-use': () => openHowToUse(),
  about: () => openAboutPage(),
  credits: () => openCreditsPage(),
};
// Old addresses that are now Builder tabs.
const ROUTE_ALIASES = {
  challenge: 'builder/challenge',
  'song-ranking': 'builder/ranking',
  music: 'songs',
  'card-viewer': 'cards',
  materials: 'boards', // the Materials Tracker and the Board Manager became Holomem Boards (Roster merge)
  'board-manager': 'boards',
};

function parseRoute(hash) {
  let h = (hash || '').replace(/^#/, '');
  if (h.startsWith('import=')) return null; // transfer link - js/dataTransfer.js handles it
  if (ROUTE_ALIASES[h]) h = ROUTE_ALIASES[h];
  if (h === '' || h === 'builder') return { page: 'builder', tab: null };
  if (h.startsWith('builder/')) return { page: 'builder', tab: h.slice(8) };
  if (h.startsWith('compare/')) return { page: 'compare', tab: h.slice(8) };
  if (/^faq(-[a-z0-9-]+)?$/.test(h)) return { page: 'faq' };
  if (PAGE_OPENERS[h]) return { page: h };
  return { page: 'builder', tab: null };
}

function openPages() {
  return [...document.querySelectorAll('body > [data-page]')];
}

/** Closes every open page through its own close button (so its own clean-up runs). */
function closeOpenPages(except = null) {
  for (const el of openPages()) {
    if (except && el.dataset.page === except) continue;
    const btn = el.querySelector('.compare-page-close, .picker-close, .dt-close');
    if (btn) btn.click();
    if (el.isConnected) el.remove();
  }
  if (!openPages().length) document.body.style.overflow = '';
}

function route() {
  const r = parseRoute(location.hash);
  if (!r) return;
  closeNavMenus();
  // Some pages clear the address when they close (the FAQ does); keep the one being opened.
  const wanted = location.hash;
  const keepAddress = (hash) => {
    if (location.hash !== hash) {
      try {
        history.replaceState(null, '', hash || location.pathname + location.search);
      } catch {
        /* ignore */
      }
    }
  };
  if (r.page === 'builder') {
    closeOpenPages();
    if (r.tab) setTab(r.tab, { updateHash: false });
    keepAddress(r.tab ? `#builder/${state.activeTab}` : wanted); // old #challenge / #song-ranking links become tab addresses
    updateNavActive();
    return;
  }
  if (openPages().some((el) => el.dataset.page === r.page)) {
    if (r.page === 'compare' && r.tab) compareApi?.setTab(r.tab);
    updateNavActive();
    return;
  }
  closeOpenPages();
  keepAddress(wanted);
  const before = new Set(document.body.children);
  PAGE_OPENERS[r.page](r);
  for (const el of document.body.children) if (!before.has(el) && el.tagName !== 'SCRIPT') el.dataset.page = r.page;
  updateNavActive();
}

function updateNavActive() {
  const pages = openPages();
  const current = pages.length ? pages[pages.length - 1].dataset.page : 'builder';
  for (const link of document.querySelectorAll('.site-nav [data-route]')) {
    link.classList.toggle('is-active', link.dataset.route === current && !link.classList.contains('site-nav-brand'));
    if (link.dataset.route === current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const group of document.querySelectorAll('.site-nav-group')) {
    group.classList.toggle('is-active', !!group.querySelector(`[data-route="${current}"]`));
  }
}

function closeNavMenus() {
  for (const group of document.querySelectorAll('.site-nav-group')) {
    group.querySelector('.site-nav-dropdown').hidden = true;
    group.querySelector('.site-nav-group-btn').setAttribute('aria-expanded', 'false');
  }
  const menu = document.getElementById('site-nav-menu');
  const toggle = document.getElementById('site-nav-toggle');
  if (menu && toggle) {
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  }
}

function setupSiteNav() {
  const nav = document.getElementById('site-nav');
  const toggle = document.getElementById('site-nav-toggle');
  const menu = document.getElementById('site-nav-menu');
  document.addEventListener('click', (e) => {
    const groupBtn = e.target.closest('.site-nav-group-btn');
    if (groupBtn) {
      const dropdown = groupBtn.parentElement.querySelector('.site-nav-dropdown');
      const willOpen = dropdown.hidden;
      for (const g of document.querySelectorAll('.site-nav-group')) {
        g.querySelector('.site-nav-dropdown').hidden = true;
        g.querySelector('.site-nav-group-btn').setAttribute('aria-expanded', 'false');
      }
      dropdown.hidden = !willOpen;
      groupBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      return;
    }
    if (e.target.closest('#site-nav-toggle')) {
      const open = !menu.classList.contains('is-open');
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }
    const link = e.target.closest('.site-nav a[data-route]');
    if (link) {
      // Clicking the page that's already showing (same address) still has to do something.
      if (link.getAttribute('href') === location.hash || (link.dataset.route === 'builder' && !location.hash)) {
        e.preventDefault();
        route();
      }
      closeNavMenus();
      return;
    }
    if (!nav.contains(e.target)) closeNavMenus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeNavMenus();
      for (const m of document.querySelectorAll('.team-mini-preset-menu')) m.hidden = true;
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('.team-mini-presets')) return;
    for (const m of document.querySelectorAll('.team-mini-preset-menu')) m.hidden = true;
  });

  // A page closed by itself -> the address goes back to the Builder, and the menu updates.
  new MutationObserver((records) => {
    let removed = false;
    for (const r of records) for (const n of r.removedNodes) if (n.nodeType === 1 && n.dataset?.page) removed = true;
    if (!removed) return;
    const r = parseRoute(location.hash);
    if (r && r.page !== 'builder' && !openPages().some((el) => el.dataset.page === r.page)) {
      try {
        history.replaceState(null, '', `#builder/${state.activeTab}`);
      } catch {
        /* ignore */
      }
    }
    updateNavActive();
  }).observe(document.body, { childList: true });

  // The compact team bar appears once the full team row is out of view.
  const strip = document.getElementById('team-strip');
  const mini = document.getElementById('team-mini');
  if (strip && mini && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      ([entry]) => {
        mini.hidden = entry.isIntersecting || entry.boundingClientRect.top > 0;
      },
      { rootMargin: `-${nav.offsetHeight || 56}px 0px 0px 0px` }
    ).observe(strip);
  }

  for (const btn of document.querySelectorAll('.builder-tab')) btn.addEventListener('click', () => setTab(btn.dataset.tab));
}

/** Leader column content when the team isn't complete yet - song picking and a
 *  basic leader-skill description (without condition-met status, which needs
 *  the full unit) should still work while the rest of the columns wait. */
function renderInfoRowIncomplete(leaderCard) {
  infoRowEl.className = 'member-grid info-row';
  infoRowEl.innerHTML = '';

  const leaderCol = document.createElement('div');
  leaderCol.className = 'member-col leader-col';

  const skillPanel = document.createElement('div');
  skillPanel.className = 'panel-sm';
  const skillLabel = document.createElement('div');
  skillLabel.className = 'panel-label';
  skillLabel.textContent = 'Leader Skill';
  skillPanel.appendChild(skillLabel);
  if (leaderCard?.leaderSkill) {
    const condText = leaderCard.leaderSkill.condition
      ? CONDITION_LABELS[leaderCard.leaderSkill.condition.type]?.(leaderCard.leaderSkill.condition) ?? 'Conditional'
      : 'Always active';
    const effectsHtml = leaderCard.leaderSkill.effects
      .map((e) => `<div class="effect-head"><span class="effect-name">${effectLabel(e.type)}</span><span class="effect-value">+${(Number(e.value) / 10).toFixed(0)}%</span></div>`)
      .join('');
    const card = document.createElement('div');
    card.className = 'effect-card';
    card.innerHTML = `<span class="pill situational">COMPLETE UNIT TO CHECK</span><div class="effect-detail" style="margin-top:6px;">${condText}</div><div style="margin-top:8px;">${effectsHtml}</div>`;
    skillPanel.appendChild(card);
  } else {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = leaderCard ? 'No leader skill on this card.' : 'Choose a leader to see her skill.';
    skillPanel.appendChild(empty);
  }
  leaderCol.appendChild(skillPanel);

  infoRowEl.appendChild(leaderCol);

  for (let i = 0; i < 5; i++) {
    const col = document.createElement('div');
    col.className = 'member-col';
    const panel = document.createElement('div');
    panel.className = 'panel-sm';
    panel.innerHTML = '<div class="empty-state">Select this member to see her stats.</div>';
    col.appendChild(panel);
    infoRowEl.appendChild(col);
  }
}

function renderInfoRow(result, leaderCard, unit, scoreSupport, baseStats) {
  infoRowEl.innerHTML = '';

  if (isMobileViewport()) {
    infoRowEl.className = 'info-accordion';
    renderInfoRowMobile(result, leaderCard, unit, scoreSupport, baseStats);
    return;
  }

  infoRowEl.className = ''; // no longer a single grid - holds 3 aligned sub-grid rows instead

  const maxStat = Math.max(...baseStats.flatMap((m) => [m.stats.performance, m.stats.technique, m.stats.sense]));

  // Row A: Leader Skill + Parameters, stretched to equal height across the row.
  const rowA = document.createElement('div');
  rowA.className = 'member-grid info-subrow row-stretch';
  rowA.appendChild(renderLeaderSkillCard(result, leaderCard));
  unit.forEach((u, i) => rowA.appendChild(renderMemberStatsCard(baseStats[i], maxStat)));
  infoRowEl.appendChild(rowA);

  // Row B: Unit Score (leader column; the song itself is in the song bar above
  // the tabs) + Passive Skill, top-aligned (heights can differ).
  const rowB = document.createElement('div');
  rowB.className = 'member-grid info-subrow row-top';
  const unitScoreSlot = document.createElement('div');
  unitScoreSlot.id = 'unit-score-slot'; // filled by renderPowerRow with the Unit Score
  rowB.appendChild(unitScoreSlot);
  unit.forEach((u, i) => rowB.appendChild(renderMemberPassiveCard(result.passives[i], u.card)));
  infoRowEl.appendChild(rowB);

  // Row C: (empty leader column) + Active Skill, top-aligned.
  const rowC = document.createElement('div');
  rowC.className = 'member-grid info-subrow row-top';
  rowC.appendChild(document.createElement('div'));
  unit.forEach((u, i) => rowC.appendChild(renderMemberActiveCard(result.actives[i], u.card, scoreSupport)));
  infoRowEl.appendChild(rowC);
}

/** Mobile layout: one accordion item per slot (leader + 5 members), each
 *  holding everything about that person in one place - portrait, stats,
 *  passive, active (or Leader Skill + Song for the leader). Grouping by
 *  member instead of by card-type avoids the disconnected-sections problem
 *  that plain grid-reflow causes at narrow widths. */
function renderInfoRowMobile(result, leaderCard, unit, scoreSupport, baseStats) {
  infoRowEl.innerHTML = '';
  const maxStat = Math.max(...baseStats.flatMap((m) => [m.stats.performance, m.stats.technique, m.stats.sense]));

  const makeAccordionItem = (key, portraitCard, titleText, subtitleText, bodyBuilder) => {
    const item = document.createElement('div');
    item.className = 'accordion-item';

    const expanded = state.mobileAccordionExpanded.has(key);

    const header = document.createElement('div');
    header.className = 'accordion-header';
    header.innerHTML = `
      <img class="accordion-portrait" src="images/cards/${portraitCard.cardId}.webp" alt="${portraitCard.characterName}" loading="lazy">
      <div class="accordion-header-info">
        <div class="accordion-header-name">${titleText}</div>
        <div class="slot-sub">${subtitleText}</div>
      </div>
      <span class="accordion-chevron">${expanded ? '\u2212' : '+'}</span>
    `;
    header.onclick = () => {
      expanded ? state.mobileAccordionExpanded.delete(key) : state.mobileAccordionExpanded.add(key);
      renderInfoRowMobile(result, leaderCard, unit, scoreSupport, baseStats);
    };
    item.appendChild(header);

    if (expanded) {
      const body = document.createElement('div');
      body.className = 'accordion-body';
      bodyBuilder(body);
      item.appendChild(body);
    }

    return item;
  };

  infoRowEl.appendChild(
    makeAccordionItem('leader', leaderCard, leaderCard.characterName, 'Leader', (body) => {
      body.appendChild(renderLeaderSkillCard(result, leaderCard));
    })
  );

  unit.forEach((u, i) => {
    infoRowEl.appendChild(
      makeAccordionItem(`unit-${i}`, u.card, u.card.characterName, u.card.cardSubtitle || '', (body) => {
        body.appendChild(renderMemberStatsCard(baseStats[i], maxStat));
        body.appendChild(renderMemberPassiveCard(result.passives[i], u.card));
        body.appendChild(renderMemberActiveCard(result.actives[i], u.card, scoreSupport));
      })
    );
  });
}

function renderMemberStatsCard(memberStat, maxStat) {
  const panel = document.createElement('div');
  panel.className = 'panel-sm';

  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Parameters';
  label.appendChild(
    createInfoIcon(
      'Includes Member (blue) board bonuses for this card. Excludes Leader (red) buffs, matching the in-game card screen, and Green support bonuses from other characters\u2019 boards, since those depend on your whole roster rather than this unit.'
    )
  );
  panel.appendChild(label);

  const statsHtml = document.createElement('div');
  statsHtml.innerHTML = `
    <div class="member-stat-row">
      <span class="member-stat-label">PERF</span>
      <div class="meter perf"><span style="width:${maxStat ? Math.round((memberStat.stats.performance / maxStat) * 100) : 0}%"></span></div>
      <span class="member-stat-num">${memberStat.stats.performance}</span>
    </div>
    <div class="member-stat-row">
      <span class="member-stat-label">TECH</span>
      <div class="meter tech"><span style="width:${maxStat ? Math.round((memberStat.stats.technique / maxStat) * 100) : 0}%"></span></div>
      <span class="member-stat-num">${memberStat.stats.technique}</span>
    </div>
    <div class="member-stat-row">
      <span class="member-stat-label">SENSE</span>
      <div class="meter sense"><span style="width:${maxStat ? Math.round((memberStat.stats.sense / maxStat) * 100) : 0}%"></span></div>
      <span class="member-stat-num">${memberStat.stats.sense}</span>
    </div>
  `;
  while (statsHtml.firstChild) panel.appendChild(statsHtml.firstChild);

  return panel;
}

function renderLeaderSkillCard(result, leaderCard) {
  const panel = document.createElement('div');
  panel.className = 'panel-sm leader-accent';
  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Leader Skill';
  panel.appendChild(label);

  if (!result.leader) {
    panel.innerHTML += '<div class="empty-state">No leader skill on this card.</div>';
    return panel;
  }

  const card = document.createElement('div');
  const met = result.leader.conditionMet;
  card.className = 'effect-card' + (met === false ? ' inactive' : '');

  const condText = result.leader.condition
    ? CONDITION_LABELS[result.leader.condition.type]?.(result.leader.condition) ?? 'Conditional'
    : 'Always active';

  const pillClass = met === true ? 'met' : met === false ? 'unmet' : 'situational';
  const pillText = met === true ? 'CONDITION MET' : met === false ? 'CONDITION NOT MET' : 'SITUATIONAL';

  let effectsHtml = '';
  for (const e of result.leader.effects) {
    effectsHtml += `<div class="effect-head"><span class="effect-name">${effectLabel(e.type)}</span><span class="effect-value">+${(Number(e.valuePermil) / 10).toFixed(0)}%</span></div>`;
  }
  if (result.leader.additionalEffects?.length) {
    for (const e of result.leader.additionalEffects) {
      effectsHtml += `<div class="effect-head"><span class="effect-name">${effectLabel(e.type)}</span><span class="effect-value">+${(Number(e.valuePermil) / 10).toFixed(0)}%</span></div>`;
    }
  }
  if (!result.leader.effects.length && !result.leader.additionalEffects?.length) {
    effectsHtml = '<div class="effect-detail">No effect (condition not met)</div>';
  }

  card.innerHTML = `
    <span class="pill ${pillClass}">${pillText}</span>
    <div class="effect-detail" style="margin-top:6px;">${condText}</div>
    <div style="margin-top:8px;">${effectsHtml}</div>
  `;
  panel.appendChild(card);
  return panel;
}

function renderMemberPassiveCard(passiveResult, card) {
  const panel = document.createElement('div');
  panel.className = 'panel-sm';
  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Passive Skill';
  panel.appendChild(label);

  const anyApplies = passiveResult.effects.some((e) => e.applies);
  const div = document.createElement('div');
  div.className = 'effect-card' + (passiveResult.effects.length && !anyApplies ? ' inactive' : '');

  let inner = '';
  if (!passiveResult.effects.length) {
    inner = '<div class="effect-detail">No passive skill</div>';
  }
  if (passiveResult.condition) {
    const condText = CONDITION_LABELS[passiveResult.condition.type]?.(passiveResult.condition) ?? 'Conditional';
    inner += `<div class="effect-detail">Requires ${condText}</div>`;
  }
  for (const e of passiveResult.effects) {
    const recipientNames = e.recipients.map((id) => DATA.byId[id]?.shortName).join(', ');
    const pillClass = e.applies ? 'met' : e.conditionMet === false ? 'unmet' : 'situational';
    const pillText = e.applies ? 'ACTIVE' : e.conditionMet === false ? 'CONDITION NOT MET' : 'NO TARGET';
    inner += `
      <div class="passive-effect-block">
        <span class="pill ${pillClass}">${pillText}</span>
        <div class="effect-head" style="margin-top:6px;">
          <span class="effect-name">${effectLabel(e.type)}</span>
          <span class="effect-value">+${(e.valuePermil / 10).toFixed(0)}%</span>
        </div>
        ${e.applies ? `<div class="effect-detail">\u2192 ${recipientNames}</div>` : ''}
      </div>`;
  }
  div.innerHTML = inner;
  panel.appendChild(div);
  return panel;
}

function renderMemberActiveCard(activeResult, card, scoreSupport) {
  const panel = document.createElement('div');
  panel.className = 'panel-sm';
  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Active Skill';
  panel.appendChild(label);

  const support = scoreSupport[card.cardId] || 0;
  const effectText = activeResult.effects
    ?.map((e) => {
      const isPlainScoreUp = e.type.endsWith('_TYPE_SCORE_UP_PERMIL_UP');
      if (isPlainScoreUp && support) {
        return `${effectLabel(e.type)} +${e.valuePercent.toFixed(0)}% <span style="color:var(--orange)">+ ${support.toFixed(0)}%</span>`;
      }
      return `${effectLabel(e.type)} +${e.valuePercent.toFixed(0)}%`;
    })
    .join(', ') ?? '\u2014';

  const div = document.createElement('div');
  div.className = 'effect-card';
  let conditionLine = '';
  if (activeResult.activationCondition) {
    // Gated active skill (fires only while the condition holds)
    const gateText = CONDITION_LABELS[activeResult.activationCondition.type]?.(activeResult.activationCondition) ?? 'Conditional';
    const gateMet = activeResult.activationConditionMet;
    const gatePill = gateMet === false ? 'unmet' : 'met';
    const gateNote = gateMet === false ? 'skill never activates in this unit' : 'skill can activate';
    conditionLine += `<div class="effect-detail" style="margin-bottom:6px;"><span class="pill ${gatePill}">${gateMet === false ? 'NOT MET' : 'MET'}</span> Only fires with ${gateText} — ${gateNote}</div>`;
  }
  if (activeResult.enhancedCondition && activeResult.activationConditionMet !== false) {
    const condText = CONDITION_LABELS[activeResult.enhancedCondition.type]?.(activeResult.enhancedCondition) ?? 'Conditional';
    const met = activeResult.enhancedConditionMet;
    const pillClass = met === true ? 'met' : met === 'assumed' ? 'situational' : 'unmet';
    const pillText = met === true ? 'MET' : met === 'assumed' ? 'ASSUMED MET' : 'NOT MET';
    const valueNote =
      met === true
        ? 'boosted value shown'
        : met === 'assumed'
        ? 'boosted value assumed for simulation'
        : 'base value shown \u2014 would be higher if met';
    conditionLine += `<div class="effect-detail" style="margin-bottom:6px;"><span class="pill ${pillClass}">${pillText}</span> ${condText} \u2014 ${valueNote}</div>`;
  }
  if (activeResult.grantScoreSupportRawPercent && activeResult.activationConditionMet !== false) {
    const condText = CONDITION_LABELS[activeResult.grantScoreSupportCondition?.type]?.(activeResult.grantScoreSupportCondition) ?? 'Conditional';
    const met = activeResult.grantScoreSupportConditionMet;
    const pillClass = met === true ? 'met' : met === 'assumed' ? 'situational' : 'unmet';
    const pillText = met === true ? 'MET' : met === 'assumed' ? 'ASSUMED MET' : 'NOT MET';
    const note = met === true || met === 'assumed'
      ? `while this skill is on, all active skills (this one included) get Score Support +${activeResult.grantScoreSupportRawPercent.toFixed(0)}%`
      : `would give all active skills (this one included) Score Support +${activeResult.grantScoreSupportRawPercent.toFixed(0)}% while this skill is on`;
    conditionLine += `<div class="effect-detail" style="margin-bottom:6px;"><span class="pill ${pillClass}">${pillText}</span> ${condText} — ${note}</div>`;
  }
  div.innerHTML = `
    ${conditionLine}
    <div class="active-skill-grid">
      <span>Lv</span><span class="num">${activeResult.level ?? '\u2014'}</span>
      <span>Activation</span><span class="num">${activeResult.activationProbabilityPercent != null ? +activeResult.activationProbabilityPercent.toFixed(1) + '%' : '\u2014'}</span>
      <span>Cooldown</span><span class="num">${activeResult.coolTimeSeconds != null ? activeResult.coolTimeSeconds.toFixed(0) + 's' : '\u2014'}</span>
      <span>Duration</span><span class="num">${activeResult.effectDurationSeconds != null ? activeResult.effectDurationSeconds.toFixed(0) + 's' : '\u2014'}</span>
    </div>
    <div class="effect-detail" style="margin-top:6px;">${effectText}</div>
  `;
  panel.appendChild(div);
  return panel;
}

/** Builds the full second-by-second coverage table as a standalone DOM
 *  fragment (not appended anywhere) - shared by the main page and the
 *  Compare page's per-team tabs, so both use the exact same proven logic.
 *  `referenceColEls`, if given, are used to match column widths to the
 *  selection cards above (main page only); omitted entirely falls back to
 *  sensible defaults, which is what Compare's tabbed view uses. */
const DIFFICULTIES = ['easy', 'normal', 'hard', 'expert'];

/** Small Easy/Normal/Hard/Expert toggle driving the coverage table's note-
 *  density column. Global (state.difficulty), not per-song - shared by the
 *  main builder and the Compare page since both read the same state field. */
function renderDifficultyPicker(container, onChange) {
  const row = document.createElement('div');
  row.className = 'difficulty-picker';
  for (const diff of DIFFICULTIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'difficulty-btn' + (state.difficulty === diff ? ' active' : '');
    btn.textContent = diff[0].toUpperCase() + diff.slice(1);
    btn.onclick = () => {
      if (state.difficulty === diff) return;
      state.difficulty = diff;
      onChange();
    };
    row.appendChild(btn);
  }
  container.appendChild(row);
}

/** Main-builder-only toggles for the sec-by-sec table's member cells: show/hide
 *  the "X% + Y% @ Z%" bonus text and the small per-second score subtext,
 *  independently. With both off, active cells still show their winner/
 *  suppressed highlight color, just with no text - a quick-glance coverage
 *  view. Doesn't touch the Compare page, which always shows both. */
function renderCoverageToggles(container) {
  const row = document.createElement('div');
  row.className = 'coverage-toggles';

  const makeToggle = (labelText, checked, onChange) => {
    const label = document.createElement('label');
    label.className = 'coverage-toggle';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.onchange = () => {
      onChange(input.checked);
      recompute();
    };
    label.appendChild(input);
    label.appendChild(document.createTextNode(labelText));
    return label;
  };

  row.appendChild(makeToggle('Score Bonus', state.coverageShowBonusText, (v) => (state.coverageShowBonusText = v)));
  row.appendChild(makeToggle('Scores', state.coverageShowScoreNumbers, (v) => (state.coverageShowScoreNumbers = v)));
  container.appendChild(row);
}

const NOTE_TYPE_LABELS = {
  T: 'tap',
  F: 'flick',
  LS: 'long start',
  LE: 'long end',
  LFE: 'long flick end',
  LR: 'long relay',
  LC: 'long hold',
};
const NOTE_TYPE_COLORS = {
  T: 'var(--blue-bright)',
  F: 'var(--orange)',
  LS: 'var(--blue-mid)',
  LE: '#9b6fd6',
  LFE: 'var(--attr-cute)',
  LR: 'var(--attr-pure)',
  LC: 'var(--attr-happy)',
};
function decodeNoteTypeBreakdown(typesObj) {
  if (!typesObj) return '';
  return Object.entries(typesObj)
    .map(([code, count]) => {
      const critical = code.endsWith('!');
      const base = critical ? code.slice(0, -1) : code;
      const label = NOTE_TYPE_LABELS[base] || base;
      return `${count} ${critical ? 'critical ' : ''}${label}`;
    })
    .join(', ');
}

/** A compact stacked-bar glyph for one second's notes: fixed total width,
 *  segments proportional to each note type's share (critical variants share
 *  their base type's color, just slightly brighter, rather than getting a
 *  whole separate color - keeps the palette legible at this size). */
function buildNoteGlyph(typesObj, total) {
  if (!typesObj || !total) return '';
  const byBase = {};
  for (const [code, count] of Object.entries(typesObj)) {
    const critical = code.endsWith('!');
    const base = critical ? code.slice(0, -1) : code;
    byBase[base] = byBase[base] || { count: 0, criticalCount: 0 };
    byBase[base].count += count;
    if (critical) byBase[base].criticalCount += count;
  }
  const segments = Object.entries(byBase)
    .map(([base, { count, criticalCount }]) => {
      const color = NOTE_TYPE_COLORS[base] || 'var(--text-faint)';
      const widthPct = (count / total) * 100;
      const opacity = criticalCount === count ? 1 : criticalCount > 0 ? 0.85 : 0.6;
      return `<span style="width:${widthPct}%;background:${color};opacity:${opacity};"></span>`;
    })
    .join('');
  return `<span class="note-glyph">${segments}</span>`;
}

function buildCoverageTable(timeline, unitCards, song, referenceColEls, noteDensityEntries, scoreData, showBonusText = true, showScoreNumbers = true) {
  const feverSecondsRounded = new Set(song.feverSeconds.map((s) => Math.round(s)));
  const specialWindows = song.feverSeconds
    .map((start, i) => ({ start, end: start + (timeline._specials?.[i]?.effectDurationSeconds || 0) }))
    .filter((w) => w.end > w.start);
  const inAnySpecialWindow = (t) => specialWindows.some((w) => t >= w.start && t < w.end);

  const wrap = document.createElement('div');
  wrap.className = 'coverage-table-wrap';

  const showNotesColumn = noteDensityEntries !== null;
  // Cumulative reserves its column space whenever Notes does (so the table
  // doesn't reflow when scoreData finishes computing a moment later), even
  // though scoreData itself may still be null while that math resolves.
  const showScoreColumn = showNotesColumn;
  const scoreByT = scoreData ? new Map(scoreData.perSecond.map((p) => [p.t, p.score])) : null;
  const memberScoreMaps = scoreData
    ? new Map(Object.entries(scoreData.perMemberScores).map(([cardId, arr]) => [cardId, new Map(arr.map((p) => [p.t, p.score]))]))
    : null;

  const table = document.createElement('table');
  table.className = showNotesColumn ? 'coverage-table has-notes-column' : 'coverage-table';
  table.style.tableLayout = 'fixed';

  const leaderColWidth = referenceColEls?.[0]?.getBoundingClientRect().width || 90;
  const memberColWidths = referenceColEls
    ? Array.from(referenceColEls).slice(1).map((el) => el.getBoundingClientRect().width)
    : unitCards.map(() => 110);

  const colgroup = document.createElement('colgroup');
  const timeCol = document.createElement('col');
  // Time(+Cumulative+Notes, when shown) must sum to exactly leaderColWidth so
  // the member columns that follow stay pixel-aligned with the member panels
  // above. Rounding each share independently can drift a px or two, so only
  // Time/Cumulative are rounded independently and Notes (the last piece)
  // absorbs whatever's left, guaranteeing the sum is always exact.
  let usedWidth = 0;
  if (showNotesColumn) {
    timeCol.style.width = Math.round(leaderColWidth * 0.25) + 'px';
  } else {
    timeCol.style.width = Math.round(leaderColWidth) + 'px';
  }
  usedWidth += parseFloat(timeCol.style.width);
  colgroup.appendChild(timeCol);
  if (showScoreColumn) {
    const cumulativeCol = document.createElement('col');
    cumulativeCol.style.width = Math.round(leaderColWidth * 0.35) + 'px';
    usedWidth += parseFloat(cumulativeCol.style.width);
    colgroup.appendChild(cumulativeCol);
  }
  if (showNotesColumn) {
    const notesCol = document.createElement('col');
    notesCol.style.width = Math.max(0, Math.round(leaderColWidth) - usedWidth) + 'px';
    colgroup.appendChild(notesCol);
  }
  memberColWidths.forEach((w) => {
    const c = document.createElement('col');
    c.style.width = w + 'px';
    colgroup.appendChild(c);
  });
  table.appendChild(colgroup);

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  const cumulativeHeader = showScoreColumn ? '<th title="Running total of the theoretical max score up to and including this second">Total Score</th>' : '';
  const notesHeader = showNotesColumn ? '<th title="Notes this second (hover a value for the type breakdown)">Notes</th>' : '';
  headRow.innerHTML = '<th>Time</th>' + cumulativeHeader + notesHeader + unitCards.map((c) => `<th>${c.shortName}</th>`).join('');
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  let cumulativeScore = 0;
  for (const point of timeline) {
    const tr = document.createElement('tr');
    const isFeverStart = feverSecondsRounded.has(point.t);
    if (isFeverStart) tr.classList.add('fever-row');
    else if (inAnySpecialWindow(point.t)) tr.classList.add('fever-window');
    if (point.t > 20 && point.maxBonus === 0) tr.classList.add('no-bonus-row');

    const mm = Math.floor(point.t / 60);
    const ss = String(point.t % 60).padStart(2, '0');
    let rowHtml = `<td>${mm}:${ss}${isFeverStart ? ' \u2605' : ''}</td>`;

    if (showScoreColumn) {
      if (scoreByT === null) {
        rowHtml += '<td class="cell-cumulative-loading">\u2026</td>';
      } else {
        cumulativeScore += scoreByT.get(point.t) || 0;
        rowHtml += `<td class="cell-cumulative">${cumulativeScore.toLocaleString()}</td>`;
      }
    }

    if (showNotesColumn) {
      const entry = noteDensityEntries === undefined ? undefined : noteDensityEntries[point.t];
      if (noteDensityEntries === undefined) {
        rowHtml += '<td class="cell-notes-loading">\u2026</td>';
      } else if (!entry || entry[0] === 0) {
        rowHtml += '<td class="cell-notes"></td>';
      } else {
        const breakdown = decodeNoteTypeBreakdown(entry[1]);
        const title = breakdown ? `${entry[0]} notes: ${breakdown}` : `${entry[0]} notes`;
        const glyph = buildNoteGlyph(entry[1], entry[0]);
        rowHtml += `<td class="cell-notes" title="${title}"><span class="note-count">${entry[0]}</span>${glyph}</td>`;
      }
    }

    for (const m of point.perMember) {
      let scoreSubHtml = '';
      if (showScoreColumn && showScoreNumbers) {
        if (scoreByT === null) {
          scoreSubHtml = '<span class="cell-member-score cell-member-score-loading">\u2026</span>';
        } else {
          const memberScore = memberScoreMaps?.get(m.cardId)?.get(point.t);
          if (memberScore) scoreSubHtml = `<span class="cell-member-score">${memberScore.toLocaleString()}</span>`;
        }
      }
      if (m.active) {
        const isWinner = m.cardId === point.winnerCardId;
        const cls = isWinner ? 'cell-active cell-winner' : 'cell-active cell-suppressed';
        const borderColor = activationChanceColor(m.activationChance);
        const title = `${m.baseBonus.toFixed(1)}% + ${m.totalSupportBonus.toFixed(1)}% score support @ ${m.activationChance}% activation chance${isWinner ? '' : ' \u2014 suppressed by a higher/earlier bonus this second'}`;
        const bonusText = showBonusText ? `${m.baseBonus.toFixed(1)}% + ${m.totalSupportBonus.toFixed(1)}% @ ${m.activationChance}%` : '';
        rowHtml += `<td class="${cls}" style="border-color:${borderColor}" title="${title}">${bonusText}${scoreSubHtml}</td>`;
      } else {
        rowHtml += `<td>${showBonusText ? '\u2014' : ''}${scoreSubHtml}</td>`;
      }
    }
    tr.innerHTML = rowHtml;
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

/** "Recommend Frequency Nodes" panel: on click, brute-forces the 0-3-per-
 *  member "Activation Frequency UP" node tiers that maximize this team's
 *  active-skill coverage of the selected song, previews current-vs-
 *  recommended node counts and the board-point cost to get there, and lets
 *  the user apply it in one click - reusing the same unlock-path logic a
 *  manual board click would use, just automated across all 5 boards at once.
 *  Nothing is changed until "Apply to Boards" is pressed.
 *
 *  An optional "Prioritize special skill windows" checkbox switches the optimizer to
 *  lexicographic mode: fully cover the song's 5 special skill windows
 *  first, and only maximize the rest of the song's coverage as a tiebreak -
 *  same fever-window definition buildCoverageTable already uses elsewhere
 *  (each fever timestamp + that slot's Special Skill effect duration). */
function renderFrequencyNodePanel(unit, song, duration, specialResults) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-sm';
  wrap.style.marginTop = '16px';

  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Activation Frequency Nodes';
  wrap.appendChild(label);

  const feverRow = document.createElement('label');
  feverRow.style.display = 'flex';
  feverRow.style.alignItems = 'center';
  feverRow.style.gap = '6px';
  feverRow.style.margin = '4px 0 10px';
  feverRow.style.fontSize = '13px';
  feverRow.style.color = 'var(--text-dim)';
  const feverCheckbox = document.createElement('input');
  feverCheckbox.type = 'checkbox';
  feverCheckbox.checked = true;
  feverRow.appendChild(feverCheckbox);
  feverRow.appendChild(document.createTextNode('Prioritize special skill windows (cover those first, then the rest of the song)'));
  wrap.appendChild(feverRow);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'board-btn';
  btn.textContent = 'Recommend Frequency Nodes';
  wrap.appendChild(btn);

  const resultBox = document.createElement('div');
  resultBox.style.marginTop = '10px';
  wrap.appendChild(resultBox);

  btn.addEventListener('click', () => {
    const activeSkills = unit.map((u) => {
      const level = getSkillLevel(u.card, u.bloom, DATA.cardPotentials, SKILL_LEVEL_TYPES.ACTIVE);
      const levelData = u.card.activeSkill?.[String(level)];
      return levelData
        ? { coolTimeSeconds: levelData.coolTimeMs / 1000, effectDurationSeconds: levelData.effectDurationMs / 1000 }
        : { coolTimeSeconds: null, effectDurationSeconds: null };
    });

    const songDuration = song.playingSeconds || duration;

    // Fever windows: each of the song's 5 fever timestamps paired with that
    // slot's Special Skill effect duration - identical definition to
    // buildCoverageTable's own specialWindows, so "fever" means the same
    // thing everywhere in the app.
    const feverWindows = feverCheckbox.checked
      ? (song.feverSeconds || [])
          .map((start, i) => [start, start + (specialResults?.[i]?.effectDurationSeconds || 0)])
          .filter(([s, e]) => e > s)
      : [];

    const rec = findOptimalFrequencyNodes(activeSkills, songDuration, feverWindows);
    if (!rec) {
      resultBox.innerHTML = '<div class="empty-state">Could not compute a recommendation for this team.</div>';
      return;
    }

    const perMember = unit.map((u, i) => {
      const characterId = u.card.characterId;
      const charData = DATA.boardCategories[characterId];
      const boardIndex = charData ? buildBoardIndex(charData) : null;
      const currentSet = state.boardSelections[characterId] || new Set();
      const plan = boardIndex
        ? planFrequencyNodeUnlock(boardIndex, currentSet, rec.tiers[i])
        : { targetCount: rec.tiers[i], currentCount: 0, nodesToUnlock: [], nodesToLock: [], additionalPointCost: 0, pointsRefunded: 0, alreadySufficient: true };
      return { u, characterId, plan };
    });

    const totalAdditionalCost = perMember.reduce((sum, m) => sum + m.plan.additionalPointCost, 0);
    const totalRefunded = perMember.reduce((sum, m) => sum + m.plan.pointsRefunded, 0);
    const anyChanges = perMember.some((m) => m.plan.nodesToUnlock.length > 0 || m.plan.nodesToLock.length > 0);

    const rows = perMember
      .map(({ u, plan }) => {
        const changeCell =
          plan.currentCount === plan.targetCount
            ? `${plan.targetCount}/3 (no change)`
            : `${plan.currentCount}/3 \u2192 ${plan.targetCount}/3`;
        const costCell = plan.additionalPointCost
          ? `+${plan.additionalPointCost} pts`
          : plan.pointsRefunded
          ? `\u2212${plan.pointsRefunded} pts`
          : '\u2014';
        return `<tr><td>${u.card.shortName}</td><td>${changeCell}</td><td class="qty">${costCell}</td></tr>`;
      })
      .join('');

    const gapPill = rec.isFullCoverage
      ? '<span class="pill met">100% COVERAGE</span>'
      : `<span class="pill situational">${rec.coveragePercent.toFixed(1)}% COVERAGE</span>`;
    const gapNote = rec.isFullCoverage
      ? 'No gaps across the full track.'
      : `${rec.gaps.length} gap${rec.gaps.length === 1 ? '' : 's'} remain \u2014 this is the best achievable ceiling for this exact team at these skill levels.`;

    let feverLine = '';
    if (feverWindows.length) {
      const feverPill = rec.isFullFeverCoverage
        ? '<span class="pill met">100% SPECIAL SKILL COVERAGE</span>'
        : `<span class="pill unmet">${rec.feverCoveragePercent.toFixed(1)}% SPECIAL SKILL COVERAGE</span>`;
      feverLine = `<div class="effect-detail" style="margin-bottom:4px;">${feverPill} <span style="margin-left:8px;">across the song's 5 special skill windows (${rec.feverTotalSeconds.toFixed(1)}s total) \u2014 prioritized ahead of overall coverage.</span></div>`;
    }

    const costSummary = [
      totalAdditionalCost ? `<strong>${totalAdditionalCost}</strong> additional board points` : null,
      totalRefunded ? `<strong>${totalRefunded}</strong> points refunded from locking unneeded nodes` : null,
    ]
      .filter(Boolean)
      .join(' \u00b7 ') || 'no board point changes needed';

    resultBox.innerHTML = `
      ${feverLine}
      <div class="effect-detail" style="margin-bottom:8px;">${gapPill} <span style="margin-left:8px;">${gapNote}</span></div>
      <table class="cost-calc-mat-table">
        <thead><tr><th>Member</th><th>Nodes</th><th>Cost</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="effect-detail" style="margin-top:8px;">${costSummary}</div>
    `;

    if (anyChanges) {
      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'board-btn';
      applyBtn.style.marginTop = '10px';
      applyBtn.textContent = 'Apply to Boards';
      applyBtn.addEventListener('click', () => {
        for (const { characterId, plan } of perMember) {
          if (!plan.nodesToUnlock.length && !plan.nodesToLock.length) continue;
          if (!state.boardSelections[characterId]) state.boardSelections[characterId] = new Set();
          for (const posKey of plan.nodesToUnlock) state.boardSelections[characterId].add(posKey);
          for (const posKey of plan.nodesToLock) state.boardSelections[characterId].delete(posKey);
        }
        recompute();
        renderSelectionRow();
      });
      resultBox.appendChild(applyBtn);
    } else {
      const note = document.createElement('div');
      note.className = 'effect-detail';
      note.style.marginTop = '6px';
      note.textContent = 'Boards are already at the recommended configuration \u2014 nothing to apply.';
      resultBox.appendChild(note);
    }
  });

  return wrap;
}

/** Everything the Skill Coverage and Events tabs need for the song bar's song + difficulty:
 *  the skill timeline and (once note density has loaded) the Max / Auto score timeline.
 *  null without a song. `scoreData` is null while note density is still loading
 *  (noteDensityEntries === undefined) or when the chart has no data (null). */
function computeSongScore(computed, onDensityLoaded = recompute) {
  const { result, unit, scoreSupport, pureBaseStats, baseStats: memberOnlyBaseStats } = computed;
  const song = computed.song ?? null;
  if (!song) return null;
  const unitCards = unit.map((u) => u.card);
  const duration = song.playingSeconds || Math.max(...song.feverSeconds) + 15;

  const timeline = simulateActiveTimeline({
    activeResults: result.actives,
    specialResults: result.specials,
    unitCards,
    scoreSupport,
    feverSeconds: song.feverSeconds,
    durationSeconds: duration,
  });
  timeline._specials = result.specials; // stashed for buildCoverageTable's special-window highlighting

  const noteDensityBySong = getNoteDensity(song.id, onDensityLoaded);
  const noteDensityForDiff =
    noteDensityBySong === undefined ? undefined : noteDensityBySong === null ? null : noteDensityBySong[state.difficulty] ?? null;
  const noteDensityEntries = noteDensityForDiff == null ? noteDensityForDiff : noteDensityForDiff.perSecond;

  // Theoretical-max (all-PERFECT_PLUS) score timeline - only computable once
  // note density has actually loaded for this song/difficulty, and the song
  // carries both a difficulty rating and its own score coefficient.
  let scoreData = null;
  if (Array.isArray(noteDensityEntries)) {
    const difficultyLevel = song.difficultyLevels?.[state.difficulty];
    const liveScoreCoefficientPermil = song.liveScoreCoefficientPermil;
    if (difficultyLevel != null && liveScoreCoefficientPermil != null) {
      const deckPower = computeOverallPowerTotal(result, pureBaseStats, memberOnlyBaseStats, computed.team || state);
      const chartCoef = chartScoreCoefficient(song, state.difficulty);
      scoreData = computeScoreTimeline(
        timeline,
        noteDensityEntries,
        deckPower,
        liveScoreCoefficientPermil,
        difficultyLevel,
        noteDensityForDiff.totalChartWeight,
        undefined, // Yellow: the assumed-maxed default
        chartCoef
      );
      // Auto Live version of the same score, for the Event Points panel.
      scoreData.autoTotal = autoScore(
        timeline,
        noteDensityEntries,
        deckPower,
        liveScoreCoefficientPermil,
        difficultyLevel,
        noteDensityForDiff.totalChartWeight,
        undefined,
        chartCoef
      );
    }
  }
  return { song, unitCards, duration, timeline, noteDensityEntries, scoreData };
}

function renderCoverageRow(computed) {
  const { result, unit } = computed;
  coverageRowEl.innerHTML = '';
  coverageRowEl.className = 'panel';

  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Bonus Coverage \u00b7 Second-by-Second';
  coverageRowEl.appendChild(label);

  const songScore = computeSongScore(computed);
  if (!songScore) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'Choose a song in the song bar above to simulate active skill uptime across the track.';
    coverageRowEl.appendChild(empty);
    return;
  }
  const { song, unitCards, duration, timeline, noteDensityEntries, scoreData } = songScore;

  renderCoverageToggles(coverageRowEl);

  const cardCols = document.querySelectorAll('#selection-row .member-col');
  coverageRowEl.appendChild(
    buildCoverageTable(timeline, unitCards, song, cardCols, noteDensityEntries, scoreData, state.coverageShowBonusText, state.coverageShowScoreNumbers)
  );

  // Full-width horizontal summary, below the table.
  const noBonusSeconds = timeline.filter((p) => p.t > 20 && p.maxBonus === 0).length;
  const noBonusDuringSpecial = timeline.filter((p) => p.noBonusDuringSpecial).length;
  const noBonusPercent = (noBonusSeconds / duration) * 100;
  const noBonusDuringSpecialPercent = (noBonusDuringSpecial / duration) * 100;

  const summary = document.createElement('div');
  summary.className = 'coverage-summary';
  summary.style.marginTop = '16px';
  summary.style.marginBottom = '0';
  summary.innerHTML = `
    <div class="coverage-stat"><div class="stat-num">${noBonusSeconds} <span class="stat-num-sub">(${noBonusPercent.toFixed(0)}%)</span></div><div class="stat-label">Secs with no bonus (&gt;20s in)</div></div>
    <div class="coverage-stat"><div class="stat-num">${noBonusDuringSpecial} <span class="stat-num-sub">(${noBonusDuringSpecialPercent.toFixed(0)}%)</span></div><div class="stat-label">Special skill secs w/ no bonus</div></div>
  `;
  coverageRowEl.appendChild(summary);

  if (scoreData) {
    const specialWindows = song.feverSeconds
      .map((start, i) => ({ start, end: start + (result.specials?.[i]?.effectDurationSeconds || 0) }))
      .filter((w) => w.end > w.start);

    const windowScoreEl = document.createElement('div');
    windowScoreEl.className = 'coverage-summary';
    windowScoreEl.style.marginTop = '10px';
    windowScoreEl.style.marginBottom = '0';
    const windowStats = specialWindows
      .map((w, i) => {
        const total = scoreData.perSecond.filter((p) => p.t >= w.start && p.t < w.end).reduce((sum, p) => sum + p.score, 0);
        return `<div class="coverage-stat"><div class="stat-num">${total.toLocaleString()}</div><div class="stat-label">Special skill ${i + 1} window score</div></div>`;
      })
      .join('');
    const maxTotal = scoreData.grandTotal;
    windowScoreEl.innerHTML =
      windowStats + `<div class="coverage-stat"><div class="stat-num">${maxTotal.toLocaleString()}</div><div class="stat-label">Max total score</div></div>`;
    coverageRowEl.appendChild(windowScoreEl);

    coverageRowEl.appendChild(
      makeHowNote(
        'These scores assume the yellow/Content-area singer-conditional board bonus is maxed at 10% for this song, regardless of your actual board setup - a reasonable assumption for a theoretical max, but not necessarily what you\u2019d actually score.'
      )
    );
  }

  coverageRowEl.appendChild(renderFrequencyNodePanel(unit, song, duration, result.specials));

  // Per-member stats: how much of the song each member's skill was actually
  // up, how often that uptime got suppressed by someone else's bigger bonus,
  // and an expected-value figure (her typical bonus when active, weighted by
  // how likely she is to actually trigger).
  const memberLabel = document.createElement('div');
  memberLabel.className = 'panel-label';
  memberLabel.style.marginTop = '18px';
  memberLabel.textContent = 'Per-Member Stats';
  coverageRowEl.appendChild(memberLabel);

  const memberStatsWrap = document.createElement('div');
  memberStatsWrap.className = 'member-coverage-stats';

  for (const u of unitCards) {
    const activeSeconds = [];
    let suppressedCount = 0;
    for (const point of timeline) {
      const m = point.perMember.find((pm) => pm.cardId === u.cardId);
      if (m?.active) {
        activeSeconds.push(m);
        if (m.cardId !== point.winnerCardId) suppressedCount++;
      }
    }
    const coveragePercent = (activeSeconds.length / duration) * 100;
    const suppressedPercent = activeSeconds.length ? (suppressedCount / activeSeconds.length) * 100 : 0;
    // Per-second expected value (bonus x chance, THEN averaged) rather than
    // averaging bonus and chance separately - activation chance is boosted
    // during a Special Skill (fever) window, same seconds where the bonus
    // itself is often also boosted by that window's score support. Averaging
    // them separately loses that correlation and understates the expected value.
    const expectedValue = activeSeconds.length
      ? activeSeconds.reduce((s, m) => s + m.effectiveBonus * (m.activationChance / 100), 0) / activeSeconds.length
      : 0;

    const card = document.createElement('div');
    card.className = 'member-coverage-card';
    card.innerHTML = `
      <div class="member-coverage-name">${u.shortName}</div>
      <div class="member-coverage-row"><span>Coverage</span><span class="num">${coveragePercent.toFixed(0)}%</span></div>
      <div class="member-coverage-row"><span>Suppressed</span><span class="num">${suppressedPercent.toFixed(0)}%</span></div>
      <div class="member-coverage-row"><span>Expected bonus \u00d7 chance</span><span class="num">${expectedValue.toFixed(1)}%</span></div>
    `;
    memberStatsWrap.appendChild(card);
  }
  coverageRowEl.appendChild(memberStatsWrap);
}

// ---------------------------------------------------------------------------
// Green / Yellow SOURCE SWITCH: each can come from the player's manual
// in-game figure ("manual") or live from the Board Manager ("board").
// Defaults keep existing setups unchanged: manual if a manual value was ever
// entered, otherwise board. Works on any object carrying the four fields -
// the live `state` or a saved preset.
// ---------------------------------------------------------------------------
const greenSourceOf = (o) => o?.greenSource || (o?.manualGreenBonus != null ? 'manual' : 'board');
const yellowSourceOf = (o) => o?.yellowSource || (o?.manualYellowNodePercent != null ? 'manual' : 'board');

const gyAreaPositionCache = {};
/** "x,y" positions of one Green/Yellow area for a holomem's layout. */
function gyAreaPositions(characterId, tab) {
  const variant = DATA.boardCategories?.[characterId]?.greenYellowVariant;
  const key = `${variant}|${tab}`;
  if (!gyAreaPositionCache[key]) {
    const variantData = DATA.greenYellowBoard?.variants?.[variant];
    gyAreaPositionCache[key] = variantData ? greenYellowTabPositions(variantData, tab) : new Set();
  }
  return gyAreaPositionCache[key];
}
function hasGreenYellowArea(characterId, tab) {
  const set = state.greenYellowBoardSelections[characterId];
  if (!set?.size) return false;
  for (const p of gyAreaPositions(characterId, tab)) if (set.has(p)) return true;
  return false;
}

/** Green from the Board Manager for the performing members in `result`, in the
 *  Holomem Board Bonus's own units (summed Performance + Technique + Sense):
 *  the roster-wide Green stat nodes (every holomem's board, given to each
 *  performing member - confirmed in-game 2026-11-26) + 3 x the gen-boost All Stats she
 *  receives (roster-wide, capped at 900 - computeGreenGroupingBonuses).
 *  Also returns coverage counts so the UI can explain a low number. */
function computeBoardManagerGreen(result) {
  const members = (result?.memberStats || [])
    .map((m) => ({ cardId: m.cardId, characterId: DATA.byId[m.cardId]?.characterId, isUnitMember: true }))
    .filter((m) => m.characterId && DATA.boardCategories?.[m.characterId]);
  const own = computeGreenBoardBonuses(state.greenYellowBoardSelections, DATA.greenYellowBoard, DATA.boardCategories, members).statFlat;
  const gen = computeGreenGroupingBonuses(state.greenYellowBoardSelections, DATA.greenYellowBoard, DATA.boardCategories, DATA.characterGroupings);
  let ownTotal = 0;
  let genTotal = 0;
  for (const m of members) {
    const st = own[m.cardId];
    if (st) ownTotal += st.performance + st.technique + st.sense;
    genTotal += 3 * (gen.received[m.characterId] || 0);
  }
  // coverage: members' own boards, and every gen-mate whose board feeds the gen boost
  const targetGroups = new Set(
    Object.values(DATA.greenYellowBoard?.characterGroupingNodes || {}).flatMap((nodes) => Object.values(nodes).map((n) => n.targetGroupingId))
  );
  const mates = new Set();
  for (const m of members) {
    for (const gid of targetGroups) {
      if ((DATA.characterGroupings[gid] || []).includes(m.characterId)) {
        for (const id of DATA.characterGroupings[gid]) if (DATA.boardCategories?.[id]) mates.add(id);
      }
    }
  }
  return {
    value: ownTotal + genTotal,
    ownTotal,
    genTotal,
    members: members.length,
    membersWithBoard: members.filter((m) => hasGreenYellowArea(m.characterId, 'green')).length,
    rosterWithBoard: Object.keys(state.greenYellowBoardSelections || {}).filter((id) => hasGreenYellowArea(id, 'green')).length,
    genMates: mates.size,
    genMatesWithBoard: [...mates].filter((id) => hasGreenYellowArea(id, 'green')).length,
  };
}

/** Yellow from the Board Manager for `song`, as a PERCENT (0-10, same units as
 *  the manual input). Songs credited to all of hololive store no singer list,
 *  so every holomem's board is counted for them (unverified in-game; the
 *  10% cap usually makes it moot). */
function computeBoardManagerYellow(song) {
  if (!song) return { percent: 0, singers: 0, singersWithBoard: 0, allSong: false };
  const allSong = !song.characterIds?.length && song.musicSingerType === 'all';
  const singerIds = (song.characterIds?.length ? song.characterIds : allSong ? Object.keys(DATA.boardCategories || {}) : []).filter(
    (id) => DATA.boardCategories?.[id]
  );
  const permil = computeYellowScoreBonus(
    state.greenYellowBoardSelections,
    DATA.greenYellowBoard,
    DATA.boardCategories,
    singerIds,
    song.musicSingerType,
    state.greenYellowConnectSelections,
    DATA.cardConnectInfo,
    DATA.byId,
    DATA.cardPotentials,
    yellowConnectSelections()
  );
  return {
    percent: permil / 10,
    singers: singerIds.length,
    singersWithBoard: singerIds.filter((id) => hasGreenYellowArea(id, 'yellow')).length,
    allSong,
  };
}

/** The Green figure actually used for `o` (state or a preset) and team `result`. */
function effectiveGreenBonus(o, result) {
  return greenSourceOf(o) === 'board' ? computeBoardManagerGreen(result).value : o?.manualGreenBonus ?? null;
}
/** The Yellow percent actually used for `o` and `song`. */
function effectiveYellowPercent(o, song) {
  return yellowSourceOf(o) === 'board' ? computeBoardManagerYellow(song).percent : o?.manualYellowNodePercent || 0;
}

/** Small "Manual | Board Manager" toggle. */
function makeSourceToggle(current, onChange) {
  const wrap = document.createElement('span');
  wrap.className = 'source-toggle';
  wrap.onclick = (e) => e.stopPropagation();
  for (const [key, label] of [
    ['manual', 'Manual'],
    ['board', 'Holomem Boards'],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'source-toggle-btn' + (current === key ? ' active' : '');
    b.textContent = label;
    b.onclick = (e) => {
      e.stopPropagation();
      if (current !== key) onChange(key);
    };
    wrap.appendChild(b);
  }
  return wrap;
}

/** Red+Blue are always the site's own live board computation (recomputes
 *  automatically whenever the player edits either board) - only Green is a
 *  player-entered figure, and even that is just a delta (see
 *  openGreenBonusCalculator), not a value that locks out board edits.
 *  greenBonus is passed explicitly (not read from state directly) so this
 *  works the same for the live team (state.manualGreenBonus) and for a saved
 *  preset being compared (preset.manualGreenBonus) - same pattern as memory/
 *  power-up bonus, which are also per-preset rather than global. */
function effectiveHolomemBoardBonus(breakdown, greenBonus) {
  return breakdown.redBonus + breakdown.blueBonus + (greenBonus || 0);
}

/** The scalar "Overall Power" total shown in the Power panel, factored out so
 *  the score calculator (deckPower) can reuse the exact same formula instead
 *  of risking the two drifting apart. */
/** Member Power-Up Bonus ("Upgrade Bonus X%" on the Member training screen):
 *  the % is taken of each of the four Overall Power components separately -
 *  Member Parameter, Outfit Skill, Passive Skill and Holomem Board Bonus
 *  (Red + Blue + Green) - each rounded UP, then added. Memory Bonus is not
 *  included. Confirmed in-game (2026-12-14) on the TB01 demo unit at 6.15%:
 *  ceil(127,361) 7,833 + ceil(68,717) 4,227 + ceil(13,139) 809 +
 *  ceil(101,310) 6,231 = 19,100, exactly the game's figure (rounding per
 *  member, per member per stat, or once on the total all miss by 2-11).
 *  Also fits the 2026-12-01 Green before/after test (-4 when the board
 *  component dropped 100,948 -> 100,873; that team's Upgrade Bonus works out
 *  at 5.97%). The percentage is applied in fixed point so values like 6.15%
 *  don't pick up float error before the ceiling. */
function computeMemberPowerUpBonus(breakdown, greenBonus, powerUpPercent) {
  const scaled = Math.round((Number(powerUpPercent) || 0) * 10000); // % to 4 decimals
  if (!scaled) return 0;
  const part = (value) => Math.ceil((Math.round(value) * scaled) / 1000000);
  return (
    part(breakdown.memberParameter) +
    part(breakdown.outfitSkill) +
    part(breakdown.passiveSkill) +
    part(breakdown.redBonus + breakdown.blueBonus + (greenBonus || 0))
  );
}

/** Memory Bonus ("Unit Stats X%" on the Memory Stand screen) - a % of
 *  Member Parameter, but ceiled per member PER STAT (15 separate ceilings
 *  for a 5-member unit), not a single round of the aggregate total.
 *  Confirmed against the reverse-engineering doc: 112,960 x 5.6% ceiled
 *  per-stat = 6,336, vs 6,326 from Math.round(aggregate). */
function computeMemoryBonus(perMemberStats, percent) {
  const bonus = percent / 100;
  let total = 0;
  for (const m of perMemberStats) {
    total += Math.ceil(m.performance * bonus) + Math.ceil(m.technique * bonus) + Math.ceil(m.sense * bonus);
  }
  return total;
}

/** Overall Power for a team's computed result. `team` (default: the Builder's) supplies the Memory /
 *  Power-Up percentages and the Green source - Compare passes each side's own team. */
function computeOverallPowerTotal(result, pureBaseStats, memberOnlyBaseStats, team = state) {
  const breakdown = computeOverallPowerBreakdown(result, pureBaseStats, memberOnlyBaseStats);
  const memoryBonus = computeMemoryBonus(breakdown.perMemberStats, team.manualMemoryBonusPercent || 0);
  const green = effectiveGreenBonus(team, result);
  const holomemBoardBonus = effectiveHolomemBoardBonus(breakdown, green);
  const powerUpBonus = computeMemberPowerUpBonus(breakdown, green, team.manualPowerUpBonusPercent || 0);
  return breakdown.memberParameter + breakdown.outfitSkill + breakdown.passiveSkill + holomemBoardBonus + memoryBonus + powerUpBonus;
}

// UnitScore = 101,867/50,000 exactly, per the reverse-engineering doc's
// explicit correction - NOT the longer 2.0373445 in community circulation,
// which the doc identifies as a float-fitting artifact outside the
// admissible interval.
const UNIT_SCORE_CONSTANT = 101867 / 50000;

/**
 * Full Unit Score pipeline (Overall Power x constant x (1+ScoreBonus/1000)),
 * assembling every piece built across the last several steps. Returns null
 * if the team has no leader/active-skill data to work with.
 * @param {ReturnType<typeof computeFullResult>} computed
 */
function computeUnitScoreBreakdown(computed, opts = {}) {
  const { result, unit, pureBaseStats, baseStats: memberOnlyBaseStats, combinedBonuses, pureActives, passiveProbUp = {} } = computed;
  const unitCards = unit.map((u) => u.card);

  const team = computed.team || state;
  const overallPower = computeOverallPowerTotal(result, pureBaseStats, memberOnlyBaseStats, team);

  const eOutfit = computeLeaderScoreSupport(result.leader); // percent
  const ePassive = computeScoreSupport(result.passives); // percent
  // (Active-granted Score Support is part of the Active Skill line only:
  // computeBaseActiveSkillPercent adds it to the base pass; the boosted pass
  // and so Outfit/Passive/Board ignore it. Not a quota here.)
  const eBoard = combinedBonuses.scoreSupportPermil; // permil (per computeBoardBonuses) - red-leader nodes only, no yellow folded in
  const probUp = combinedBonuses.activationProbabilityPermil;
  const shorten = combinedBonuses.cooldownShortenPermil;

  // pureActives (not result.actives) - applyBoardBonuses mutates result.actives'
  // cooldown/probability in place for the coverage table's own purposes, which
  // would otherwise double-apply board effects into what's supposed to be the
  // fully unboosted base pass.
  const baseCards = extractActiveSkillInputs(pureActives, unitCards);
  const activeResult = computeBaseActiveSkillPercent(baseCards);

  // the merged E (percent) for the boosted pass is exactly computed.scoreSupport
  const boostedResult = computeBoostedActiveSkillPercent(baseCards, computed.scoreSupport, withPassiveProbUp(combinedBonuses, passiveProbUp).activationProbabilityPermil, shorten);

  const quotas = computeBoostQuotas(baseCards, boostedResult.boostedCards, eOutfit, ePassive, eBoard, probUp, shorten, passiveProbUp);
  const N = [quotas.qOutfit > 0, quotas.qPassive > 0, quotas.qBoard > 0].filter(Boolean).length;

  let outfitPermil = 0;
  let passivePermil = 0;
  let boardPermil = 0;
  if (N > 0) {
    const nonSpecialTotal = boostedResult.boostedPermil + (N - 1);
    // against the grant-free Active, so an active-granted Score Support doesn't move these lines
    const boost = Math.max(0, nonSpecialTotal - activeResult.activeOffPermil);
    [outfitPermil, passivePermil, boardPermil] = adamsApportionment([quotas.qOutfit, quotas.qPassive, quotas.qBoard], boost);
    // TEMPORARY DEBUG - remove once the Board_base discrepancy is resolved.
    if (!opts.quiet) console.log('[UnitScore debug]', {
      eOutfit,
      ePassive,
      eBoard,
      probUp,
      shorten,
      W: quotas.W,
      qOutfit: quotas.qOutfit,
      qPassive: quotas.qPassive,
      qBoard: quotas.qBoard,
      activePermil: activeResult.activePermil,
      boostedPermil: boostedResult.boostedPermil,
      N,
      nonSpecialTotal,
      boost,
      split: { outfitPermil, passivePermil, boardPermil },
      boostedCards: boostedResult.boostedCards,
    });
  }

  const specialInputs = extractSpecialSkillInputs(result.specials);
  const specialResult = computeSpecialSkillLine(activeResult.activePermil, specialInputs);

  // Yellow/Content-area singer-conditional contribution: NOT folded into
  // E_board/the boosted-pass pool (an earlier, wrong approach - it perturbed
  // Passive's apportioned share even though real data shows Passive staying
  // flat regardless of yellow). Confirmed formula, added directly to Board
  // AFTER the normal apportionment and AFTER Special is computed:
  //   Board_song = ceil(Board_base + eff3 * (1 + (Active+Outfit+Passive+Special)/1000))
  // where eff3 is the yellow value in PERMIL (10% -> 100). Validated bit-exact
  // against three independent real (yellow%, Board%) data points across two
  // differently-built teams (785, 646, and 198 - all matched precisely).
  // opts.yellowPercent (Challenge Live page) overrides the Builder's own song + source switch.
  const scoreSong = computed.song ?? null; // the song this result was computed for (Builder: the song bar's)
  const yellowPercent = opts.yellowPercent ?? effectiveYellowPercent(team, scoreSong); // manual figure or live Board Manager value (source switch)
  if (yellowPercent) {
    const eff3 = yellowPercent * 10; // percent -> permil
    const otherLinesSum = activeResult.activePermil + outfitPermil + passivePermil + specialResult.specialPermil;
    boardPermil = Math.ceil(boardPermil + eff3 * (1 + otherLinesSum / 1000));
  }

  const scoreBonusPermil = activeResult.activePermil + outfitPermil + passivePermil + boardPermil + specialResult.specialPermil;
  const unitScore = Math.ceil(overallPower * UNIT_SCORE_CONSTANT * (1 + scoreBonusPermil / 1000));

  return {
    overallPower,
    scoreBonusPermil,
    unitScore,
    lines: {
      active: activeResult.activePermil,
      outfit: outfitPermil,
      passive: passivePermil,
      board: boardPermil,
      special: specialResult.specialPermil,
    },
  };
}

/** Small horizontal proportional bar (matches the in-game panel's style):
 *  one colored segment per nonzero line, width proportional to its share. */
function buildProportionalBar(segments) {
  const bar = document.createElement('div');
  bar.className = 'power-bar';
  const total = segments.reduce((s, seg) => s + Math.max(0, seg.value), 0);
  if (total <= 0) return bar;
  for (const seg of segments) {
    if (seg.value <= 0) continue;
    const piece = document.createElement('div');
    piece.className = 'power-bar-segment';
    piece.style.width = `${(seg.value / total) * 100}%`;
    piece.style.background = seg.color;
    piece.title = `${seg.label}: ${seg.value.toLocaleString()}`;
    bar.appendChild(piece);
  }
  return bar;
}

const POWER_LINE_COLORS = {
  memberParameter: '#4ade80',
  outfit: '#e1801a',
  holomemBoard: '#4fa8e8',
  passive: '#ff6f91',
  memory: '#7ee0c0',
  powerUp: '#a78bfa',
};
const SCORE_BONUS_LINE_COLORS = {
  active: '#f2cf4a',
  outfit: '#e1801a',
  passive: '#ff6f91',
  board: '#4fa8e8',
  special: '#5fd0d6',
};

function renderPowerRow(computed) {
  powerRowEl.innerHTML = '';
  const { result, pureBaseStats, baseStats: memberOnlyBaseStats } = computed;

  const wrap = document.createElement('div');
  wrap.className = 'unit-score-wrap';

  const unitScoreData = computeUnitScoreBreakdown(computed);

  const hero = document.createElement('div');
  hero.className = 'unit-score-hero';
  hero.innerHTML = `<div class="unit-score-hero-label">Unit Score</div><div class="unit-score-hero-value">${unitScoreData.unitScore.toLocaleString()}</div>`;
  // Desktop: the Unit Score sits in the leader column under the Song (slot made
  // by renderInfoRow). Mobile has no such slot, so it heads the power row.
  const unitScoreSlot = document.getElementById('unit-score-slot');
  if (unitScoreSlot) {
    unitScoreSlot.innerHTML = '';
    hero.classList.add('in-slot', 'leader-accent');
    unitScoreSlot.appendChild(hero);
  } else {
    wrap.appendChild(hero);
  }

  const panelsRow = document.createElement('div');
  panelsRow.className = 'unit-score-panels';
  wrap.appendChild(panelsRow);

  const panel = document.createElement('div');
  panel.className = 'panel';
  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Overall Power';
  panel.appendChild(label);

  const breakdown = computeOverallPowerBreakdown(result, pureBaseStats, memberOnlyBaseStats);
  // Memory Bonus ("Unit Stats X%" on the Memory Stand screen) - a % of
  // Member Parameter only, not the whole subtotal.
  const memoryBonus = computeMemoryBonus(breakdown.perMemberStats, state.manualMemoryBonusPercent);
  const greenSource = greenSourceOf(state);
  const boardGreen = computeBoardManagerGreen(result);
  const green = greenSource === 'board' ? boardGreen.value : state.manualGreenBonus;
  const holomemBoardBonus = effectiveHolomemBoardBonus(breakdown, green);
  // Member Power-Up Bonus ("Upgrade Bonus X%" on the Member training screen)
  // - the % of Member Parameter, Outfit Skill, Passive Skill and Holomem
  // Board Bonus (incl. Green), each rounded up separately, then added.
  // Not Memory Bonus. See computeMemberPowerUpBonus.
  const powerUpBonus = computeMemberPowerUpBonus(breakdown, green, state.manualPowerUpBonusPercent);

  const total = breakdown.memberParameter + breakdown.outfitSkill + breakdown.passiveSkill + holomemBoardBonus + memoryBonus + powerUpBonus;

  const totalEl = document.createElement('div');
  totalEl.className = 'power-total';
  totalEl.textContent = total.toLocaleString();
  panel.appendChild(totalEl);

  panel.appendChild(
    buildProportionalBar([
      { value: breakdown.memberParameter, color: POWER_LINE_COLORS.memberParameter, label: 'Member Parameter' },
      { value: breakdown.outfitSkill, color: POWER_LINE_COLORS.outfit, label: 'Outfit Skill' },
      { value: holomemBoardBonus, color: POWER_LINE_COLORS.holomemBoard, label: 'Holomem Board Bonus' },
      { value: breakdown.passiveSkill, color: POWER_LINE_COLORS.passive, label: 'Passive Skill' },
      { value: memoryBonus, color: POWER_LINE_COLORS.memory, label: 'Memory Bonus' },
      { value: powerUpBonus, color: POWER_LINE_COLORS.powerUp, label: 'Member Power-Up Bonus' },
    ])
  );

  const grid = document.createElement('div');
  grid.className = 'power-breakdown';

  const addRow = (label, valueNode, infoIcon, indent) => {
    const labelEl = document.createElement('span');
    labelEl.textContent = label;
    if (indent) labelEl.classList.add('power-row-indent');
    if (infoIcon) labelEl.appendChild(infoIcon);
    grid.appendChild(labelEl);
    grid.appendChild(valueNode);
  };

  const makeNum = (n) => {
    const el = document.createElement('span');
    el.className = 'num';
    el.textContent = n.toLocaleString();
    return el;
  };
  addRow('Member Parameter', makeNum(breakdown.memberParameter));
  addRow('Outfit Skill', makeNum(breakdown.outfitSkill));
  addRow('Passive Skill', makeNum(breakdown.passiveSkill));

  const holomemTotalNum = makeNum(holomemBoardBonus);
  holomemTotalNum.classList.add('power-row-header-value');
  addRow(
    'Holomem Board Bonus',
    holomemTotalNum,
    createInfoIcon(
      'Sum of Red + Blue + Green board bonuses (listed below). Red and Blue are always live from your board selections; Green is a player-entered figure via the Calculate button.'
    )
  );

  addRow(
    'Red Bonus',
    makeNum(breakdown.redBonus),
    createInfoIcon('Leader-area board nodes plus the leader-portion of connect patterns. Always live - updates automatically when you edit the red board.'),
    true
  );
  addRow(
    'Blue Bonus',
    makeNum(breakdown.blueBonus),
    createInfoIcon('Member-area board nodes plus the member-portion of connect patterns. Always live - updates automatically when you edit the blue board.'),
    true
  );

  const greenWrap = document.createElement('span');
  greenWrap.className = 'power-percent-wrap';
  const greenNum = document.createElement('span');
  greenNum.className = 'num';
  greenNum.textContent = green != null ? green.toLocaleString() : '\u2014';
  greenWrap.appendChild(greenNum);
  greenWrap.appendChild(
    makeSourceToggle(greenSource, (src) => {
      state.greenSource = src;
      recompute();
    })
  );
  if (greenSource === 'manual') {
    const greenBtn = document.createElement('button');
    greenBtn.type = 'button';
    greenBtn.className = 'board-btn';
    greenBtn.textContent = state.manualGreenBonus != null ? 'Recalculate' : 'Calculate Green Bonus';
    greenBtn.onclick = (e) => {
      e.stopPropagation();
      openGreenBonusCalculator(breakdown.redBonus, breakdown.blueBonus, (value) => {
        state.manualGreenBonus = value;
        state.greenSource = 'manual';
        recompute();
      }, boardGreen.value);
    };
    greenWrap.appendChild(greenBtn);
  } else {
    const note = document.createElement('span');
    note.className = 'source-note' + (boardGreen.genMatesWithBoard < boardGreen.genMates ? ' incomplete' : '');
    note.textContent = `Green boards ${boardGreen.rosterWithBoard} \u00b7 gen-mates ${boardGreen.genMatesWithBoard}/${boardGreen.genMates}`;
    note.title = `Green stat nodes: ${boardGreen.ownTotal.toLocaleString()} (every holomem's Green stat nodes, given to each of the 5 members) \u00b7 gen boost: ${boardGreen.genTotal.toLocaleString()} (3 \u00d7 All Stats received, capped at 900 per member). "Green boards" = holomems with a Green board entered in Holomem Boards; "gen-mates" = holomems whose board feeds your members' gen boost. Missing boards make this lower than the game\u2019s.`;
    greenWrap.appendChild(note);
  }
  addRow(
    'Green Bonus',
    greenWrap,
    createInfoIcon(
      'Two sources. Manual: click Calculate, enter the Holomem Board Bonus shown in the Unit Score, and the difference from this site\u2019s live Red+Blue total is used as Green (stays fixed until you recalculate). Holomem Boards: computed live from the Green boards entered on the Holomem Boards page (Roster menu) - every holomem\u2019s Green stat nodes plus the gen boost your members receive - so it only matches the game once those boards are entered.',
      'images/help/holomem_board_bonus_reference.webp'
    ),
    true
  );

  const makePercentInput = (value, computedValue, onChange) => {
    const wrap = document.createElement('span');
    wrap.className = 'power-percent-wrap';
    const el = document.createElement('input');
    el.type = 'number';
    el.className = 'mini-input power-manual-input';
    el.min = 0;
    el.step = 0.01;
    el.value = value;
    el.onclick = (e) => e.stopPropagation();
    el.onchange = () => {
      onChange(clamp(Number(el.value) || 0, 0, 1000));
      recompute();
    };
    wrap.appendChild(el);
    const pct = document.createElement('span');
    pct.className = 'power-percent-sign';
    pct.textContent = '%';
    wrap.appendChild(pct);
    const computedEl = document.createElement('span');
    computedEl.className = 'num power-percent-computed';
    computedEl.textContent = `= +${computedValue.toLocaleString()}`;
    wrap.appendChild(computedEl);
    return wrap;
  };
  addRow(
    'Memory Bonus',
    makePercentInput(state.manualMemoryBonusPercent, memoryBonus, (v) => (state.manualMemoryBonusPercent = v)),
    createInfoIcon(
      'Enter the "Unit Stats" percentage shown on the Memory Stand screen (Memory tab).',
      'images/help/memory_bonus_reference.webp'
    )
  );
  addRow(
    'Member Power-Up Bonus',
    makePercentInput(state.manualPowerUpBonusPercent, powerUpBonus, (v) => (state.manualPowerUpBonusPercent = v)),
    createInfoIcon(
      'Enter the "Upgrade Bonus" percentage shown on the Member training screen (Level Up / SP Training / Bloom tab).',
      'images/help/power_up_bonus_reference.webp'
    )
  );

  panel.appendChild(grid);

  const note = makeHowNote(
    'Member Parameter, Outfit Skill, Passive Skill, and Holomem Board Bonus are computed directly from real game data. Green comes from either your in-game figure (Manual) or the Holomem Boards page (switch on the Green Bonus row). Memory Bonus is the "Unit Stats %" from the Memory Stand screen, applied to Member Parameter only. Member Power-Up Bonus is the "Upgrade Bonus %" from the Member training screen, applied to Member Parameter, Outfit Skill, Passive Skill and Holomem Board Bonus (not Memory Bonus), each rounded up separately. Enter both manually above.'
  );
  panel.appendChild(note);

  panelsRow.appendChild(panel);
  panelsRow.appendChild(buildScoreBonusPanel(unitScoreData));
  powerRowEl.appendChild(wrap);
}

/** Score Bonus panel - same listed-item shape as Overall Power, per the
 *  in-game "Unit Score Details" screen using one consistent UI language for
 *  both panels rather than mixing list/box styles. */
function buildScoreBonusPanel(unitScoreData) {
  const panel = document.createElement('div');
  panel.className = 'panel';
  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Score Bonus';
  panel.appendChild(label);

  const { lines, scoreBonusPermil } = unitScoreData;
  const totalEl = document.createElement('div');
  totalEl.className = 'power-total';
  totalEl.textContent = `${(scoreBonusPermil / 10).toFixed(1)}%`;
  panel.appendChild(totalEl);

  panel.appendChild(
    buildProportionalBar([
      { value: lines.active, color: SCORE_BONUS_LINE_COLORS.active, label: 'Active Skill' },
      { value: lines.outfit, color: SCORE_BONUS_LINE_COLORS.outfit, label: 'Outfit Skill' },
      { value: lines.passive, color: SCORE_BONUS_LINE_COLORS.passive, label: 'Passive Skill' },
      { value: lines.board, color: SCORE_BONUS_LINE_COLORS.board, label: 'Holomem Board Bonus' },
      { value: lines.special, color: SCORE_BONUS_LINE_COLORS.special, label: 'Special Skill' },
    ])
  );

  const grid = document.createElement('div');
  grid.className = 'power-breakdown';
  const addRow = (rowLabel, permilValue, infoIcon) => {
    const labelEl = document.createElement('span');
    labelEl.textContent = rowLabel;
    if (infoIcon) labelEl.appendChild(infoIcon);
    const valueEl = document.createElement('span');
    valueEl.className = 'num';
    valueEl.textContent = `${(permilValue / 10).toFixed(1)}%`;
    grid.appendChild(labelEl);
    grid.appendChild(valueEl);
  };
  addRow(
    'Active Skill',
    lines.active,
    createInfoIcon(
      'Probability-weighted expected value of every unit member\u2019s active skill across a standardized 200-second timeline - not the same calculation as the per-song coverage table\u2019s "strongest active wins" rule.'
    )
  );
  addRow(
    'Outfit Skill',
    lines.outfit,
    createInfoIcon('Only SCORE-type leader outfits contribute here (stat-type outfits feed Overall Power instead and leave this at 0).')
  );
  addRow('Passive Skill', lines.passive, createInfoIcon('Score Support passives, apportioned by their share of the boosted timeline.'));

  const boardWrap = document.createElement('span');
  boardWrap.className = 'power-percent-wrap';
  const boardNum = document.createElement('span');
  boardNum.className = 'num';
  boardNum.textContent = `${(lines.board / 10).toFixed(1)}%`;
  boardWrap.appendChild(boardNum);
  const yellowSource = yellowSourceOf(state);
  boardWrap.appendChild(
    makeSourceToggle(yellowSource, (src) => {
      state.yellowSource = src;
      recompute();
    })
  );
  if (yellowSource === 'manual') {
    const yellowInput = document.createElement('input');
    yellowInput.type = 'number';
    yellowInput.className = 'mini-input power-manual-input';
    yellowInput.min = 0;
    yellowInput.max = 10;
    yellowInput.step = 0.01;
    yellowInput.placeholder = 'yellow %';
    yellowInput.value = state.manualYellowNodePercent ?? '';
    yellowInput.onclick = (e) => e.stopPropagation();
    yellowInput.onchange = () => {
      const raw = yellowInput.value.trim();
      state.manualYellowNodePercent = raw === '' ? null : clamp(Number(raw) || 0, 0, 10);
      state.yellowSource = 'manual';
      recompute();
    };
    boardWrap.appendChild(yellowInput);
    const yellowSuffix = document.createElement('span');
    yellowSuffix.className = 'power-percent-sign';
    yellowSuffix.textContent = '% yellow';
    boardWrap.appendChild(yellowSuffix);
  } else {
    const ySong = state.songId ? DATA.songs.find((sg) => sg.id === state.songId) : null;
    const by = computeBoardManagerYellow(ySong);
    const yVal = document.createElement('span');
    yVal.className = 'num';
    yVal.textContent = `${by.percent.toFixed(1)}% yellow`;
    boardWrap.appendChild(yVal);
    const note = document.createElement('span');
    note.className = 'source-note' + (by.singersWithBoard < by.singers ? ' incomplete' : '');
    note.textContent = ySong ? (by.allSong ? `all-hololive song \u00b7 ${by.singersWithBoard} boards` : `singers ${by.singersWithBoard}/${by.singers}`) : 'no song selected';
    note.title = by.allSong
      ? 'Songs credited to all of hololive carry no singer list, so every holomem\u2019s Yellow board is counted (not yet verified in-game; the 10% cap usually makes it moot).'
      : '"singers" = holomems credited on this song with a Yellow board entered in Holomem Boards. Yellow comes only from the credited singers\u2019 boards, matched against the song\u2019s solo/group/all type, capped at 10%.';
    boardWrap.appendChild(note);
  }
  const boardLabelEl = document.createElement('span');
  boardLabelEl.textContent = 'Holomem Board Bonus';
  boardLabelEl.appendChild(
    createInfoIcon(
      'Yellow/Content-area singer-conditional board nodes can\u2019t be computed here - they can come from any card in your whole roster, not just your current unit. Look up the value on the in-game "Skill-Eligible Songs" screen for whichever song is currently selected (already capped at 10%, same value shown to every credited singer - no need to check more than one) and enter it. Formula: ceil(Board + yellow% \u00d7 10 \u00d7 (1 + (Active+Outfit+Passive+Special)/1000)), applied after the normal Board calculation. Validated bit-exact against three real (yellow%, Board%) data points across two differently-built teams. This is song-specific and resets automatically when you change songs.'
    )
  );
  grid.appendChild(boardLabelEl);
  grid.appendChild(boardWrap);

  addRow('Special Skill', lines.special, createInfoIcon('Scales with the Active Skill line and each equipped special\u2019s own magnitude/duration/rider.'));
  panel.appendChild(grid);

  const note = makeHowNote(
    'Matches the in-game Unit Score Details screen\u2019s formula: a fixed 200-second synthetic timeline (not any real song), with Outfit/Passive/Board split via Adams\u2019 divisor apportionment. The special-skill gate-rider law is not yet modeled - a small, occasional accuracy gap on decks whose special skill has an unmet deck-composition condition.'
  );
  panel.appendChild(note);

  return panel;
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

const PRESETS_STORAGE_KEY = 'hoshidori_presets';

/** Preset names are player text (and can arrive via backup files / transfer
 *  links), so escape them before putting them into innerHTML. */
function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function loadPresetsFromStorage() {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePresetsToStorage(presets) {
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
    return true;
  } catch {
    return false; // e.g. storage disabled/full
  }
}

/** Every filled slot's characterId (leader + unit), deduplicated - the set of
 *  characters whose board/connect selections are relevant to save/restore. */
function getTeamCharacterIds() {
  const ids = new Set();
  const leaderCard = state.leader.cardId ? DATA.byId[state.leader.cardId] : null;
  if (leaderCard) ids.add(leaderCard.characterId);
  for (const u of state.unit) {
    const card = u.cardId ? DATA.byId[u.cardId] : null;
    if (card) ids.add(card.characterId);
  }
  return [...ids];
}

function buildPresetFromCurrentState(name) {
  const characterData = {};
  for (const characterId of getTeamCharacterIds()) {
    characterData[characterId] = {
      boardSelections: [...(state.boardSelections[characterId] || [])],
      connectSelections: state.connectSelections[characterId] || null,
    };
  }
  return {
    name,
    savedAt: Date.now(),
    leader: { ...state.leader },
    unit: state.unit.map((u) => ({ ...u })),
    // No songId / manual Yellow / Yellow source since the 2026-11 revamp: a preset is the team only,
    // and the song (with its song-specific Yellow figure) belongs to the song bar.
    manualMemoryBonusPercent: state.manualMemoryBonusPercent,
    manualPowerUpBonusPercent: state.manualPowerUpBonusPercent,
    manualGreenBonus: state.manualGreenBonus,
    greenSource: greenSourceOf(state), // which source this team uses - the Board Manager's boards themselves are saved separately (roster-wide)
    characterData,
  };
}

let lastLoadedPresetKey = null; // which preset was loaded last (marked in the team bar's Presets list)
function applyPreset(preset) {
  lastLoadedPresetKey = `${preset.savedAt}|${preset.name}`;
  state.leader = { ...preset.leader };
  state.unit = preset.unit.map((u) => ({ ...u }));
  // The song bar keeps its song: older presets' songId, manual Yellow and Yellow source (song-specific)
  // are ignored, so loading teams one after another compares them on the same song.
  state.manualMemoryBonusPercent = preset.manualMemoryBonusPercent ?? 0;
  state.manualPowerUpBonusPercent = preset.manualPowerUpBonusPercent ?? 0;
  state.manualGreenBonus = preset.manualGreenBonus ?? null;
  state.greenSource = preset.greenSource ?? null; // older presets: null -> default rule in greenSourceOf()
  for (const [characterId, data] of Object.entries(preset.characterData || {})) {
    state.boardSelections[characterId] = new Set(data.boardSelections || []);
    if (data.connectSelections) state.connectSelections[characterId] = data.connectSelections;
  }
  renderSelectionRow();
  recompute();
}

function openPresetsPanel() {
  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';

  const box = document.createElement('div');
  box.className = 'picker-box presets-box';

  const header = document.createElement('div');
  header.className = 'picker-search';
  header.innerHTML = `<div class="board-editor-title">Presets</div><div class="board-editor-subtitle">Saves the current leader, unit, their levels/bloom, and their board + connect effect selections.</div>`;
  box.appendChild(header);
  const backupLink = document.createElement('button');
  backupLink.type = 'button';
  backupLink.className = 'board-btn dt-presets-link';
  backupLink.textContent = 'Back up or move your presets \u2192';
  backupLink.onclick = () => {
    overlay.remove();
    openDataTransfer();
  };
  header.appendChild(backupLink);

  const saveRow = document.createElement('div');
  saveRow.className = 'preset-save-row';
  const nameInput = document.createElement('input');
  nameInput.placeholder = 'Name this team\u2026';
  nameInput.maxLength = 60;
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'board-btn';
  saveBtn.textContent = 'Save current team';
  saveBtn.onclick = () => {
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      return;
    }
    const hasAnyone = state.leader.cardId || state.unit.some((u) => u.cardId);
    if (!hasAnyone) return;
    const presets = loadPresetsFromStorage();
    presets.unshift(buildPresetFromCurrentState(name));
    const ok = savePresetsToStorage(presets);
    if (!ok) {
      statusMsg.textContent = 'Could not save \u2014 your browser storage may be full or disabled.';
      return;
    }
    nameInput.value = '';
    statusMsg.textContent = '';
    renderList();
  };
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveBtn.click();
  });
  saveRow.appendChild(nameInput);
  saveRow.appendChild(saveBtn);
  box.appendChild(saveRow);

  const statusMsg = document.createElement('div');
  statusMsg.className = 'effect-detail';
  statusMsg.style.padding = '0 14px';
  box.appendChild(statusMsg);

  const list = document.createElement('div');
  list.className = 'picker-list';
  box.appendChild(list);

  function renderList() {
    list.innerHTML = '';
    const presets = loadPresetsFromStorage();
    if (!presets.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No saved presets yet.';
      list.appendChild(empty);
      return;
    }
    presets.forEach((preset, i) => {
      const row = document.createElement('div');
      row.className = 'preset-row';

      const leaderCard = preset.leader?.cardId ? DATA.byId[preset.leader.cardId] : null;
      const memberNames = preset.unit
        .map((u) => (u.cardId ? DATA.byId[u.cardId]?.shortName : null))
        .filter(Boolean)
        .join(', ');
      const date = new Date(preset.savedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

      const info = document.createElement('div');
      info.className = 'preset-row-info';
      info.innerHTML = `<div class="preset-row-name">${escapeHtml(preset.name)}</div><div class="picker-item-sub">Leader: ${leaderCard?.shortName ?? '\u2014'} \u00b7 ${memberNames || 'no members'}</div><div class="picker-item-sub">${date}</div>`;
      row.appendChild(info);

      const actions = document.createElement('div');
      actions.className = 'preset-row-actions';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'board-btn';
      loadBtn.textContent = 'Load';
      loadBtn.onclick = () => {
        applyPreset(preset);
        overlay.remove();
      };
      actions.appendChild(loadBtn);

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'board-btn';
      deleteBtn.textContent = 'Delete';
      deleteBtn.onclick = () => {
        const fresh = loadPresetsFromStorage();
        fresh.splice(i, 1);
        savePresetsToStorage(fresh);
        renderList();
      };
      actions.appendChild(deleteBtn);

      row.appendChild(actions);
      list.appendChild(row);
    });
  }
  renderList();

  const close = document.createElement('div');
  close.className = 'picker-close';
  close.textContent = 'CLOSE';
  close.onclick = () => overlay.remove();
  box.appendChild(close);

  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
  nameInput.focus();
}

/** Presets store board/connect data nested under characterData[id], while
 *  computeFullResult expects the flat, directly-keyed shape state itself
 *  uses (boardSelections as Sets, connectSelections as a direct map) -
 *  convert between the two, same logic as applyPreset() uses for the main page. */
function presetToTeamState(preset) {
  const boardSelections = {};
  const connectSelections = {};
  for (const [characterId, data] of Object.entries(preset.characterData || {})) {
    boardSelections[characterId] = new Set(data.boardSelections || []);
    if (data.connectSelections) connectSelections[characterId] = data.connectSelections;
  }
  return {
    leader: preset.leader,
    unit: preset.unit,
    songId: state.songId, // the song bar's song (presets don't keep a song since the 2026-11 revamp)
    boardSelections,
    connectSelections,
    manualMemoryBonusPercent: preset.manualMemoryBonusPercent ?? 0,
    manualPowerUpBonusPercent: preset.manualPowerUpBonusPercent ?? 0,
    manualGreenBonus: preset.manualGreenBonus ?? null,
    greenSource: preset.greenSource ?? null,
    yellowSource: 'board', // no song-specific Yellow figure in a preset: use the Board Manager's for the song
    manualYellowNodePercent: null,
  };
}

/** Builds a compact single-line summary of a preset's leader + unit, used in
 *  both the preset-picker sub-list and the compare page's column headers. */
function presetSummaryLine(preset) {
  const leaderCard = preset.leader?.cardId ? DATA.byId[preset.leader.cardId] : null;
  const memberNames = preset.unit
    .map((u) => (u.cardId ? DATA.byId[u.cardId]?.shortName : null))
    .filter(Boolean)
    .join(', ');
  return `Leader: ${leaderCard?.shortName ?? '\u2014'} \u00b7 ${memberNames || 'no members'}`;
}

/**
 * Ranks songs by theoretical max score (Expert + Hard only) for the CURRENT
 * team, restricted to songs the current leader actually sings on - only
 * those count toward that leader's scoring ranking. Recomputes per-song
 * (not just per-song fever/duration) since singer-conditional leader-area
 * board nodes can make deckPower itself vary by song.
 * @returns {{song:object, difficulty:string, maxTotalScore:number}[]} sorted descending
 */
async function computeSongRankings(team = state) {
  const leaderCard = team.leader.cardId ? DATA.byId[team.leader.cardId] : null;
  if (!leaderCard) return [];
  const eligibleSongs = DATA.songs.filter((s) => s.characterIds?.includes(leaderCard.characterId));
  if (!eligibleSongs.length) return [];

  await ensureNoteDensityLoaded(eligibleSongs);

  const results = [];
  for (const song of eligibleSongs) {
    const computed = computeFullResult(team, song);
    if (!computed) continue;
    const noteDensityBySong = NOTE_DENSITY_CACHE[song.id];
    if (!noteDensityBySong) continue;

    const deckPower = computeOverallPowerTotal(computed.result, computed.pureBaseStats, computed.baseStats, team);
    const unitCards = computed.unit.map((u) => u.card);
    const duration = song.playingSeconds || Math.max(...song.feverSeconds) + 15;
    const timeline = simulateActiveTimeline({
      activeResults: computed.result.actives,
      specialResults: computed.result.specials,
      unitCards,
      scoreSupport: computed.scoreSupport,
      feverSeconds: song.feverSeconds,
      durationSeconds: duration,
    });

    for (const difficulty of ['expert', 'hard']) {
      const noteDensityForDiff = noteDensityBySong[difficulty];
      if (!noteDensityForDiff) continue;
      const difficultyLevel = song.difficultyLevels?.[difficulty];
      const liveScoreCoefficientPermil = song.liveScoreCoefficientPermil;
      if (difficultyLevel == null || liveScoreCoefficientPermil == null) continue;
      const scoreData = computeScoreTimeline(
        timeline,
        noteDensityForDiff.perSecond,
        deckPower,
        liveScoreCoefficientPermil,
        difficultyLevel,
        noteDensityForDiff.totalChartWeight,
        undefined,
        chartScoreCoefficient(song, difficulty)
      );
      results.push({ song, difficulty, maxTotalScore: scoreData.grandTotal });
    }
  }

  results.sort((a, b) => b.maxTotalScore - a.maxTotalScore);
  return results;
}

// ---------------------------------------------------------------------------
// Challenge Live helpers (js/challengePage.js gets these through openChallenge()).
// ---------------------------------------------------------------------------

/** Everything that changes the team's scores, as one string - the Challenge Live cache key. */
function challengeTeamKey(team = state) {
  const sets = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, v instanceof Set ? [...v].sort() : v]));
  return JSON.stringify({
    leader: team.leader,
    unit: team.unit,
    board: sets(team.boardSelections),
    connect: team.connectSelections,
    gy: sets(state.greenYellowBoardSelections), // roster-wide (Board Manager)
    gyc: state.greenYellowConnectSelections,
    mem: team.manualMemoryBonusPercent,
    pu: team.manualPowerUpBonusPercent,
    green: [greenSourceOf(team), team.manualGreenBonus],
  });
}

/** Song-level part of a Challenge Live song (no note density needed): the Unit Score for that
 *  song (singer-conditional Red nodes + that song's Yellow) and the skill timelines. `yellowMode`
 *  'board' = Board Manager Yellow for this song, 'max' = assume the 10% cap. */
function evaluateChallengeSong(song, yellowMode, team = state) {
  const computed = computeFullResult(team, song);
  if (!computed) return null;
  const yellowPercent = yellowMode === 'max' ? 10 : computeBoardManagerYellow(song).percent;
  const unitScore = computeUnitScoreBreakdown(computed, { yellowPercent, quiet: true }).unitScore;
  const deckPower = computeOverallPowerTotal(computed.result, computed.pureBaseStats, computed.baseStats, team);
  const duration = song.playingSeconds || Math.max(...song.feverSeconds) + 15;
  const timeline = simulateActiveTimeline({
    activeResults: computed.result.actives,
    specialResults: computed.result.specials,
    unitCards: computed.unit.map((u) => u.card),
    scoreSupport: computed.scoreSupport,
    feverSeconds: song.feverSeconds,
    durationSeconds: duration,
  });
  return { song, unitScore, deckPower, yellowPercent, timeline, expected: expectedTimeline(timeline) };
}

/** A chart's own score multiplier in permyriad (game client 1.3.0; music.json
 *  `scoreCoefficientPermyriad`, written by tools/add_new_songs.py only when it isn't 10000). */
function chartScoreCoefficient(song, difficulty) {
  return song?.scoreCoefficientPermyriad?.[difficulty] ?? 10000;
}

/** Per-difficulty scores for an evaluated song: {difficulty: {level, auto, fc, max}} - Auto and
 *  full combo with EXPECTED skills, Max = full combo with every skill firing (Builder's Max). */
function scoreChallengeSong(ev, density) {
  const out = {};
  if (!ev || !density) return out;
  const coef = ev.song.liveScoreCoefficientPermil;
  const yellow = ev.yellowPercent / 100;
  for (const difficulty of CHALLENGE_DIFFICULTIES) {
    const d = density[difficulty];
    const level = ev.song.difficultyLevels?.[difficulty];
    if (!d || level == null || coef == null) continue;
    const args = [d.perSecond, ev.deckPower, coef, level, d.totalChartWeight, yellow, chartScoreCoefficient(ev.song, difficulty)];
    out[difficulty] = {
      level,
      auto: autoScore(ev.expected, ...args),
      fc: computeScoreTimeline(ev.expected, ...args).grandTotal,
      max: computeScoreTimeline(ev.timeline, ...args).grandTotal,
    };
  }
  return out;
}

let challengeExpandedStage = null; // the open Stage survives the tab re-rendering after a team change
function renderChallengeInto(mount) {
  openChallengePage({
    mount,
    expanded: challengeExpandedStage,
    onExpand: (n) => (challengeExpandedStage = n),
    useSong: (songId, difficulty) => {
      selectSong(songId, difficulty);
      setTab('unit');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    ready: () => !!state.leader.cardId && state.unit.every((u) => u.cardId),
    teamKey: challengeTeamKey,
    unitCharacterIds: () => state.unit.map((u) => DATA.byId[u.cardId]?.characterId).filter(Boolean),
    leaderCharacterId: () => DATA.byId[state.leader.cardId]?.characterId || null,
    songById: (id) => DATA.songs.find((s) => s.id === id) || null,
    characterName: (id) => DATA.members.find((m) => m.characterId === id)?.characterName || id,
    evaluateSong: evaluateChallengeSong,
    scoreSong: scoreChallengeSong,
    loadDensity: async (songId) => {
      if (!(songId in NOTE_DENSITY_CACHE)) await ensureNoteDensityLoaded([{ id: songId }]);
      return NOTE_DENSITY_CACHE[songId];
    },
  });
}

function computeCompareCoverage(computed, song) {
  if (!song) return null;
  const duration = song.playingSeconds || Math.max(...song.feverSeconds) + 15;
  const unitCards = computed.unit.map((u) => u.card);
  const timeline = simulateActiveTimeline({
    activeResults: computed.result.actives,
    specialResults: computed.result.specials,
    unitCards,
    scoreSupport: computed.scoreSupport,
    feverSeconds: song.feverSeconds,
    durationSeconds: duration,
  });
  const noBonusSeconds = timeline.filter((p) => p.t > 20 && p.maxBonus === 0).length;
  const noBonusDuringSpecial = timeline.filter((p) => p.noBonusDuringSpecial).length;
  const peakBonus = Math.max(...timeline.map((p) => p.maxBonus));
  const avgBonus = timeline.reduce((sum, p) => sum + p.maxBonus, 0) / timeline.length;

  const perMember = unitCards.map((u) => {
    const activeSeconds = [];
    let suppressedCount = 0;
    for (const point of timeline) {
      const m = point.perMember.find((pm) => pm.cardId === u.cardId);
      if (m?.active) {
        activeSeconds.push(m);
        if (m.cardId !== point.winnerCardId) suppressedCount++;
      }
    }
    const coveragePercent = (activeSeconds.length / duration) * 100;
    const suppressedPercent = activeSeconds.length ? (suppressedCount / activeSeconds.length) * 100 : 0;
    const expectedValue = activeSeconds.length
      ? activeSeconds.reduce((s, m) => s + m.effectiveBonus * (m.activationChance / 100), 0) / activeSeconds.length
      : 0;
    return { name: u.shortName, coveragePercent, suppressedPercent, expectedValue };
  });

  return { duration, noBonusSeconds, noBonusDuringSpecial, peakBonus, avgBonus, perMember, songTitle: song.title };
}

// ---------------------------------------------------------------------------
// Compare (2026-11 revamp): Team A | the Builder's tabs | Team B.
// Each side is the Builder's current team or a saved preset. Song and difficulty are the
// song bar's (shared with the Builder). Every tab shows both teams with the same settings.
// ---------------------------------------------------------------------------
const COMPARE_TABS = ['unit', 'coverage', 'events', 'challenge', 'ranking'];
const COMPARE_TAB_LABELS = { unit: 'Unit', coverage: 'Skill Coverage', events: 'Events', challenge: 'Challenge Live', ranking: 'Song Ranking' };
const COMPARE_TAB_KEY = 'hoshidori_compare_tab';
// Which team each side shows: {kind: 'builder'} | {kind: 'preset', name, savedAt}. Kept while the site is open.
const compareSides = { a: { kind: 'builder' }, b: null };
let compareApi = null; // set while the Compare page is open (lets the router switch its tab)
// "Assume Yellow 10% on every song" (both teams): replaces each side's own Yellow in the Unit Score and
// Challenge Live. Skill Coverage / Events / Song Ranking scores already assume the 10% cap.
const COMPARE_YELLOW10_KEY = 'hoshidori_compare_yellow10';
function readCompareYellow10() {
  try {
    return localStorage.getItem(COMPARE_YELLOW10_KEY) === '1';
  } catch {
    return false;
  }
}
let compareYellow10 = readCompareYellow10();

function readCompareTab() {
  try {
    const t = localStorage.getItem(COMPARE_TAB_KEY);
    return COMPARE_TABS.includes(t) ? t : 'unit';
  } catch {
    return 'unit';
  }
}

function builderTeamComplete() {
  return !!state.leader.cardId && state.unit.every((u) => u.cardId);
}

/** {label, team, computed} for one side, or null when the side isn't set / its preset is gone. */
function resolveCompareSide(spec) {
  if (!spec) return null;
  if (spec.kind === 'builder') {
    return { label: 'Builder team', isBuilder: true, team: state, computed: computeFullResult(state) };
  }
  const preset = loadPresetsFromStorage().find((p) => p.savedAt === spec.savedAt && p.name === spec.name);
  if (!preset) return null;
  const team = presetToTeamState(preset);
  return { label: preset.name, isBuilder: false, team, computed: computeFullResult(team) };
}

function computeComparePower(team, computed) {
  const breakdown = computeOverallPowerBreakdown(computed.result, computed.pureBaseStats, computed.baseStats);
  const memoryBonus = computeMemoryBonus(breakdown.perMemberStats, team.manualMemoryBonusPercent || 0);
  const green = effectiveGreenBonus(team, computed.result);
  const holomemBoardBonus = effectiveHolomemBoardBonus(breakdown, green);
  const powerUpBonus = computeMemberPowerUpBonus(breakdown, green, team.manualPowerUpBonusPercent || 0);
  const total = breakdown.memberParameter + breakdown.outfitSkill + breakdown.passiveSkill + holomemBoardBonus + memoryBonus + powerUpBonus;
  return { ...breakdown, holomemBoardBonus, memoryBonus, powerUpBonus, total };
}

/** A Team A | Team B | difference table. rows: [{label, a, b, fmt?, higherIsBetter?, strong?, sub?}] */
function compareTable(rows, { aLabel = 'Team A', bLabel = 'Team B', diffLabel = 'B vs A' } = {}) {
  const table = document.createElement('table');
  table.className = 'cmp-table';
  table.innerHTML = `<thead><tr><th></th><th class="n">${escapeHtml(aLabel)}</th><th class="n">${escapeHtml(bLabel)}</th><th class="n">${escapeHtml(diffLabel)}</th></tr></thead>`;
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    if (r.strong) tr.className = 'cmp-strong';
    if (r.sub) tr.classList.add('cmp-sub');
    if (r.section) {
      tr.className = 'cmp-section';
      tr.innerHTML = `<td colspan="4">${escapeHtml(r.section)}</td>`;
      tbody.appendChild(tr);
      continue;
    }
    const f = r.fmt || ((v) => (v == null ? '—' : Math.round(v).toLocaleString()));
    const better = r.higherIsBetter === false ? -1 : r.higherIsBetter === null ? 0 : 1;
    const has = r.a != null && r.b != null;
    const d = has ? r.b - r.a : null;
    const winA = has && better && d !== 0 && (d < 0) === better > 0;
    const winB = has && better && d !== 0 && !winA;
    let diffText = '—';
    let diffClass = '';
    if (has) {
      if (Math.abs(d) < 1e-9) diffText = 'same';
      else {
        const pct = r.a ? ` <span class="cmp-pct">(${d > 0 ? '+' : '\u2212'}${Math.abs((d / r.a) * 100).toFixed(1)}%)</span>` : '';
        diffText = `${d > 0 ? '+' : '−'}${f(Math.abs(d))}${r.noPct ? '' : pct}`;
        diffClass = better ? ((d > 0) === better > 0 ? 'cmp-up' : 'cmp-down') : '';
      }
    }
    tr.innerHTML = `<td>${escapeHtml(r.label)}</td><td class="n${winA ? ' cmp-win' : ''}">${f(r.a)}</td><td class="n${winB ? ' cmp-win' : ''}">${f(r.b)}</td><td class="n ${diffClass}">${diffText}</td>`;
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return table;
}

function openCompareSidePicker(side, onDone) {
  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';
  const box = document.createElement('div');
  box.className = 'picker-box';
  const header = document.createElement('div');
  header.className = 'picker-search';
  header.innerHTML = `<div class="board-editor-title">Team ${side.toUpperCase()}</div><div class="board-editor-subtitle">Your current Builder team or a saved preset.</div>`;
  box.appendChild(header);
  const list = document.createElement('div');
  list.className = 'picker-list';
  const addRow = (title, sub, spec, disabled = false) => {
    const row = document.createElement('div');
    row.className = 'preset-row';
    const info = document.createElement('div');
    info.className = 'preset-row-info';
    info.innerHTML = `<div class="preset-row-name">${escapeHtml(title)}</div><div class="picker-item-sub">${escapeHtml(sub)}</div>`;
    row.appendChild(info);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'board-btn';
    btn.textContent = 'Choose';
    btn.disabled = disabled;
    btn.onclick = () => {
      compareSides[side] = spec;
      overlay.remove();
      onDone();
    };
    row.appendChild(btn);
    list.appendChild(row);
  };
  addRow(
    'Builder team',
    builderTeamComplete() ? presetSummaryLine(state) : 'Pick a leader and 5 members in the Team Builder first',
    { kind: 'builder' },
    !builderTeamComplete()
  );
  const presets = loadPresetsFromStorage();
  if (!presets.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No saved presets yet — save one with the Presets button in the Team Builder.';
    list.appendChild(empty);
  }
  for (const preset of presets) addRow(preset.name, presetSummaryLine(preset), { kind: 'preset', name: preset.name, savedAt: preset.savedAt });
  box.appendChild(list);
  const close = document.createElement('div');
  close.className = 'picker-close';
  close.textContent = 'CLOSE';
  close.onclick = () => overlay.remove();
  box.appendChild(close);
  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
}

function renderCompareSide(side, resolved, onChange) {
  const yellowNote = compareYellow10
    ? 'Yellow: 10% assumed on every song (the Compare setting).'
    : resolved?.isBuilder
      ? 'Yellow: the Builder\u2019s own setting for the song.'
      : 'Yellow: from Holomem Boards for the song (presets don\u2019t keep a song-specific figure).';
  const col = document.createElement('div');
  col.className = 'cmp-side cmp-side-' + side;
  const head = document.createElement('div');
  head.className = 'cmp-side-head';
  head.innerHTML = `<div class="cmp-side-tag">Team ${side.toUpperCase()}</div>`;
  const name = document.createElement('div');
  name.className = 'cmp-side-name';
  name.textContent = resolved ? resolved.label : 'Not chosen';
  head.appendChild(name);
  const actions = document.createElement('div');
  actions.className = 'cmp-side-actions';
  const change = document.createElement('button');
  change.type = 'button';
  change.className = 'presets-btn';
  change.textContent = resolved ? 'Change' : 'Choose team';
  change.onclick = () => openCompareSidePicker(side, onChange);
  actions.appendChild(change);
  if (resolved?.isBuilder) {
    const edit = document.createElement('a');
    edit.className = 'presets-btn cmp-edit-link';
    edit.href = '#builder/unit';
    edit.textContent = 'Edit in Builder';
    actions.appendChild(edit);
  }
  head.appendChild(actions);
  col.appendChild(head);

  if (!resolved) return col;
  if (!resolved.computed) {
    const warn = document.createElement('div');
    warn.className = 'empty-state';
    warn.textContent = resolved.isBuilder ? 'The Builder team needs a leader and 5 members.' : 'This preset is missing its leader or a member.';
    col.appendChild(warn);
    return col;
  }
  const c = resolved.computed;
  const team = resolved.team;
  const rowFor = (card, slot, role) => {
    const row = document.createElement('div');
    row.className = 'cmp-member' + (role === 'Leader' ? ' is-leader' : '');
    row.innerHTML = `<img src="images/cards/${card.cardId}.webp" alt="" loading="lazy"><div class="cmp-member-info"><div class="cmp-member-name">${escapeHtml(card.characterName)}</div><div class="cmp-member-sub">${escapeHtml(role)} · Lv ${slot.level} · Bloom ${slot.bloom}</div></div>`;
    return row;
  };
  col.appendChild(rowFor(c.leaderCard, team.leader, 'Leader'));
  c.unit.forEach((u, i) => col.appendChild(rowFor(u.card, team.unit[i], u.card.cardSubtitle || 'Member')));
  const note = document.createElement('div');
  note.className = 'cmp-side-note';
  note.textContent = yellowNote;
  col.appendChild(note);
  return col;
}

function openComparePage(initialTab = null) {
  const overlay = document.createElement('div');
  overlay.className = 'compare-page-overlay cmp-page';
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  let alive = true;

  const header = document.createElement('div');
  header.className = 'compare-page-header';
  header.innerHTML =
    '<div><div class="board-editor-title">Compare Teams</div><div class="board-editor-subtitle">Two teams on the same song and settings. Each side can be your Builder team or a saved preset.</div></div>';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'compare-page-close';
  closeBtn.textContent = '✕ Back to Builder';
  closeBtn.onclick = () => {
    alive = false;
    compareApi = null;
    overlay.remove();
    document.body.style.overflow = '';
  };
  header.appendChild(closeBtn);
  overlay.appendChild(header);

  const layout = document.createElement('div');
  layout.className = 'cmp-layout';
  overlay.appendChild(layout);

  if (compareSides.a?.kind === 'builder' && !builderTeamComplete()) compareSides.a = null;
  let tab = COMPARE_TABS.includes(initialTab) ? initialTab : readCompareTab();

  const setTab = (t, updateHash = true) => {
    tab = COMPARE_TABS.includes(t) ? t : 'unit';
    try {
      localStorage.setItem(COMPARE_TAB_KEY, tab);
    } catch {
      /* not remembered */
    }
    if (updateHash) {
      try {
        history.replaceState(null, '', `#compare/${tab}`);
      } catch {
        /* ignore */
      }
    }
    render();
  };
  compareApi = { setTab: (t) => setTab(t, false), overlay };

  function render() {
    if (!alive) return;
    layout.innerHTML = '';
    const A = resolveCompareSide(compareSides.a);
    const B = resolveCompareSide(compareSides.b);
    layout.appendChild(renderCompareSide('a', A, render));

    const mid = document.createElement('div');
    mid.className = 'cmp-middle';
    layout.appendChild(mid);
    layout.appendChild(renderCompareSide('b', B, render));

    const tools = document.createElement('div');
    tools.className = 'cmp-tools';
    const swap = document.createElement('button');
    swap.type = 'button';
    swap.className = 'presets-btn';
    swap.textContent = '⇄ Swap A and B';
    swap.disabled = !compareSides.a && !compareSides.b;
    swap.onclick = () => {
      [compareSides.a, compareSides.b] = [compareSides.b, compareSides.a];
      render();
    };
    tools.appendChild(swap);
    const y10 = document.createElement('label');
    y10.className = 'coverage-toggle cmp-yellow10';
    y10.title = 'Both teams get the Yellow cap (10%) in the Unit Score and Challenge Live, whatever their boards or manual figures say. Skill Coverage, Events and Song Ranking scores already assume 10%.';
    const y10Box = document.createElement('input');
    y10Box.type = 'checkbox';
    y10Box.checked = compareYellow10;
    y10Box.onchange = () => {
      compareYellow10 = y10Box.checked;
      try {
        localStorage.setItem(COMPARE_YELLOW10_KEY, compareYellow10 ? '1' : '0');
      } catch {
        /* not remembered */
      }
      render();
    };
    y10.append(y10Box, document.createTextNode(' Assume Yellow 10% on every song'));
    tools.appendChild(y10);
    mid.appendChild(tools);

    const tabs = document.createElement('div');
    tabs.className = 'builder-tabs cmp-tabs';
    for (const t of COMPARE_TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'builder-tab' + (t === tab ? ' is-active' : '');
      b.textContent = COMPARE_TAB_LABELS[t];
      b.onclick = () => setTab(t);
      tabs.appendChild(b);
    }
    mid.appendChild(tabs);

    mid.appendChild(renderCompareSongBar(A, B, tab, render));

    const body = document.createElement('div');
    body.className = 'cmp-body';
    mid.appendChild(body);
    if (!A?.computed || !B?.computed) {
      body.innerHTML = `<div class="panel"><div class="empty-state">${
        !A || !B ? 'Choose a team for both sides.' : 'Both teams need a leader and 5 members.'
      }</div></div>`;
      return;
    }
    const ctx = { A, B, rerender: render, isAlive: () => alive && body.isConnected };
    if (tab === 'unit') renderCompareUnit(body, ctx);
    else if (tab === 'coverage') renderCompareCoverage(body, ctx);
    else if (tab === 'events') renderCompareEvents(body, ctx);
    else if (tab === 'challenge') renderCompareChallenge(body, ctx);
    else renderCompareRanking(body, ctx);
  }

  render();
}

function renderCompareSongBar(A, B, tab, rerender) {
  const bar = document.createElement('div');
  bar.className = 'song-bar';
  if (!SONG_TABS.has(tab)) {
    bar.classList.add('is-note');
    bar.innerHTML = `<div class="song-bar-note">${
      tab === 'challenge' ? 'Challenge Live picks its own songs for each Stage.' : 'Song Ranking scores every song the leader sings.'
    } The song bar is used by Unit, Skill Coverage and Events.</div>`;
    return bar;
  }
  const songGroup = document.createElement('div');
  songGroup.className = 'song-bar-group song-bar-song';
  songGroup.innerHTML = '<div class="song-bar-label">Song (shared with the Team Builder)</div>';
  const slot = renderSongSlot(() => {
    rerender();
  });
  songGroup.appendChild(slot);
  bar.appendChild(songGroup);

  const diffGroup = document.createElement('div');
  diffGroup.className = 'song-bar-group';
  diffGroup.innerHTML = '<div class="song-bar-label">Difficulty</div>';
  renderDifficultyPicker(diffGroup, () => {
    recompute();
    rerender();
  });
  bar.appendChild(diffGroup);

  const song = state.songId ? DATA.songs.find((sg) => sg.id === state.songId) : null;
  if (song) {
    for (const [side, r] of [
      ['A', A],
      ['B', B],
    ]) {
      const leader = r?.computed?.leaderCard;
      if (!leader) continue;
      const sings = (song.characterIds || []).includes(leader.characterId);
      const chip = document.createElement('div');
      chip.className = 'song-bar-sings ' + (sings ? 'yes' : 'no');
      chip.textContent = `${side}: ${sings ? '✓' : '✗'} ${leader.shortName} ${sings ? 'sings this' : 'doesn’t sing this'}`;
      bar.appendChild(chip);
    }
  }
  return bar;
}

function renderCompareUnit(body, { A, B }) {
  const panel = document.createElement('div');
  panel.className = 'panel';
  body.appendChild(panel);
  const yellowOpt = compareYellow10 ? { yellowPercent: 10 } : {};
  const usA = computeUnitScoreBreakdown(A.computed, { quiet: true, ...yellowOpt });
  const usB = computeUnitScoreBreakdown(B.computed, { quiet: true, ...yellowOpt });
  const pA = computeComparePower(A.team, A.computed);
  const pB = computeComparePower(B.team, B.computed);
  const pctF = (v) => (v == null ? '—' : `${(v / 10).toFixed(1)}%`);
  panel.appendChild(
    compareTable(
      [
        { label: 'Unit Score', a: usA.unitScore, b: usB.unitScore, strong: true },
        { section: 'Overall Power' },
        { label: 'Overall Power', a: pA.total, b: pB.total, strong: true },
        { label: 'Member Parameter', a: pA.memberParameter, b: pB.memberParameter, sub: true },
        { label: 'Outfit Skill', a: pA.outfitSkill, b: pB.outfitSkill, sub: true },
        { label: 'Passive Skill', a: pA.passiveSkill, b: pB.passiveSkill, sub: true },
        { label: 'Holomem Board Bonus', a: pA.holomemBoardBonus, b: pB.holomemBoardBonus, sub: true },
        { label: 'Memory Bonus', a: pA.memoryBonus, b: pB.memoryBonus, sub: true },
        { label: 'Member Power-Up Bonus', a: pA.powerUpBonus, b: pB.powerUpBonus, sub: true },
        { section: 'Score Bonus' },
        { label: 'Score Bonus', a: usA.scoreBonusPermil, b: usB.scoreBonusPermil, fmt: pctF, strong: true, noPct: true },
        { label: 'Active Skill', a: usA.lines.active, b: usB.lines.active, fmt: pctF, sub: true, noPct: true },
        { label: 'Outfit Skill', a: usA.lines.outfit, b: usB.lines.outfit, fmt: pctF, sub: true, noPct: true },
        { label: 'Passive Skill', a: usA.lines.passive, b: usB.lines.passive, fmt: pctF, sub: true, noPct: true },
        { label: 'Holomem Board Bonus', a: usA.lines.board, b: usB.lines.board, fmt: pctF, sub: true, noPct: true },
        { label: 'Special Skill', a: usA.lines.special, b: usB.lines.special, fmt: pctF, sub: true, noPct: true },
      ],
      { aLabel: A.label, bLabel: B.label }
    )
  );
  panel.appendChild(
    makeHowNote(
      'Same formulas as the Team Builder’s Unit tab. Score Bonus lines are percentage points, so their difference is shown in points. Unit Score and Holomem Board Bonus depend on the song bar’s song (singer-only Red nodes, Yellow). The Builder team uses its own Green/Yellow settings; a preset uses its saved Green setting and the Yellow from Holomem Boards for the song — unless “Assume Yellow 10% on every song” is ticked, which gives both teams 10%.'
    )
  );
}

function renderCompareCoverage(body, { A, B, rerender }) {
  const panel = document.createElement('div');
  panel.className = 'panel';
  body.appendChild(panel);
  const song = state.songId ? DATA.songs.find((sg) => sg.id === state.songId) : null;
  if (!song) {
    panel.innerHTML = '<div class="empty-state">Choose a song in the song bar above.</div>';
    return;
  }
  const covA = computeCompareCoverage(A.computed, song);
  const covB = computeCompareCoverage(B.computed, song);
  const ssA = computeSongScore(A.computed, rerender);
  const ssB = computeSongScore(B.computed, rerender);
  const secF = (dur) => (v) => (v == null ? '—' : `${v} (${((v / dur) * 100).toFixed(0)}%)`);
  const pctF = (v) => (v == null ? '—' : `${v.toFixed(0)}%`);
  const rows = [
    { label: 'Max total score', a: ssA?.scoreData?.grandTotal ?? null, b: ssB?.scoreData?.grandTotal ?? null, strong: true },
  ];
  const winA = ssA?.scoreData ? specialWindowScores(ssA, A.computed) : null;
  const winB = ssB?.scoreData ? specialWindowScores(ssB, B.computed) : null;
  for (let i = 0; i < 5; i++) {
    if (winA?.[i] == null && winB?.[i] == null) continue;
    rows.push({ label: `Special skill ${i + 1} window score`, a: winA?.[i] ?? null, b: winB?.[i] ?? null, sub: true });
  }
  rows.push(
    { section: 'Coverage' },
    { label: 'Secs with no bonus (>20s in)', a: covA.noBonusSeconds, b: covB.noBonusSeconds, fmt: secF(covA.duration), higherIsBetter: false, noPct: true },
    { label: 'Special skill secs w/ no bonus', a: covA.noBonusDuringSpecial, b: covB.noBonusDuringSpecial, fmt: secF(covA.duration), higherIsBetter: false, noPct: true },
    { label: 'Peak score bonus', a: covA.peakBonus, b: covB.peakBonus, fmt: pctF, noPct: true },
    { label: 'Average score bonus', a: covA.avgBonus, b: covB.avgBonus, fmt: pctF, noPct: true }
  );
  for (let i = 0; i < 5; i++) {
    const ma = covA.perMember[i];
    const mb = covB.perMember[i];
    rows.push({ section: `Position ${i + 1}: ${ma.name}${ma.name === mb.name ? '' : ` vs ${mb.name}`}` });
    rows.push({ label: 'Coverage', a: ma.coveragePercent, b: mb.coveragePercent, fmt: pctF, sub: true, noPct: true });
    rows.push({ label: 'Suppressed', a: ma.suppressedPercent, b: mb.suppressedPercent, fmt: pctF, sub: true, higherIsBetter: null, noPct: true });
    rows.push({ label: 'Expected bonus × chance', a: ma.expectedValue, b: mb.expectedValue, fmt: (v) => (v == null ? '—' : `${v.toFixed(1)}%`), sub: true, noPct: true });
  }
  panel.appendChild(compareTable(rows, { aLabel: A.label, bLabel: B.label }));
  if (!ssA?.scoreData || !ssB?.scoreData) {
    const note = document.createElement('div');
    note.className = 'estimate-note';
    note.textContent =
      ssA?.noteDensityEntries === undefined || ssB?.noteDensityEntries === undefined ? 'Loading the chart…' : 'No chart data for this song and difficulty.';
    panel.appendChild(note);
  }

  // Second-by-second table, one team at a time.
  const secPanel = document.createElement('div');
  secPanel.className = 'panel';
  body.appendChild(secPanel);
  const label = document.createElement('div');
  label.className = 'panel-label';
  label.textContent = 'Bonus Coverage · Second-by-Second';
  secPanel.appendChild(label);
  const pick = document.createElement('div');
  pick.className = 'difficulty-picker';
  const holder = document.createElement('div');
  const show = (which) => {
    for (const b of pick.children) b.classList.toggle('active', b.dataset.side === which);
    const ss = which === 'a' ? ssA : ssB;
    holder.innerHTML = '';
    holder.appendChild(buildCoverageTable(ss.timeline, ss.unitCards, song, undefined, ss.noteDensityEntries, ss.scoreData));
    compareSecSide = which;
  };
  for (const [which, r] of [
    ['a', A],
    ['b', B],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'difficulty-btn';
    b.dataset.side = which;
    b.textContent = `Team ${which.toUpperCase()}: ${r.label}`;
    b.onclick = () => show(which);
    pick.appendChild(b);
  }
  secPanel.appendChild(pick);
  secPanel.appendChild(holder);
  show(compareSecSide);
}
let compareSecSide = 'a';

/** Score in each special skill window, from a computeSongScore() result. */
function specialWindowScores(ss, computed) {
  return ss.song.feverSeconds
    .map((start, i) => ({ start, end: start + (computed.result.specials?.[i]?.effectDurationSeconds || 0) }))
    .map((w) => (w.end > w.start ? ss.scoreData.perSecond.filter((p) => p.t >= w.start && p.t < w.end).reduce((sum, p) => sum + p.score, 0) : null));
}

async function renderCompareEvents(body, { A, B, rerender, isAlive }) {
  const panel = document.createElement('div');
  panel.className = 'panel';
  body.appendChild(panel);
  const song = state.songId ? DATA.songs.find((sg) => sg.id === state.songId) : null;
  if (!song) {
    panel.innerHTML = '<div class="empty-state">Choose a song in the song bar above — the event points use its length and each team’s score on it.</div>';
    return;
  }
  const ssA = computeSongScore(A.computed, rerender);
  const ssB = computeSongScore(B.computed, rerender);
  if (!ssA?.scoreData || !ssB?.scoreData) {
    panel.innerHTML = `<div class="empty-state">${
      ssA?.noteDensityEntries === undefined || ssB?.noteDensityEntries === undefined ? 'Loading the chart…' : 'No chart data for this song and difficulty.'
    }</div>`;
    return;
  }
  panel.innerHTML = '<div class="empty-state">Loading the event…</div>';
  const ctxFor = (side, ss) => ({ unit: side.computed.unit, song, maxScore: ss.scoreData.grandTotal, autoScore: ss.scoreData.autoTotal ?? null });
  const [ea, eb] = await Promise.all([eventPointsSummary(ctxFor(A, ssA)), eventPointsSummary(ctxFor(B, ssB))]);
  if (!isAlive()) return;
  panel.innerHTML = '';
  if (!ea || !eb) {
    panel.innerHTML = '<div class="empty-state">No event is running or announced right now.</div>';
    return;
  }
  const head = document.createElement('div');
  head.className = 'cmp-event-head';
  const srcLabel = { auto: 'Auto score', max: 'Max score', custom: 'your own score' }[ea.source] || ea.source;
  head.innerHTML = `<div class="cmp-event-name">${escapeHtml(ea.eventName)} <span class="cmp-dim">${escapeHtml(ea.typeLabel)}${ea.isUpcoming ? ' · upcoming' : ''}</span></div>
    <div class="cmp-dim">${ea.multi ? 'Multi' : 'Solo'} · ${ea.boosts} Live Boost${ea.boosts > 1 ? 's' : ''} per live${ea.passport ? ' · HoloPassport' : ''}${ea.highlight ? ' · Highlight' : ''} · ${escapeHtml(srcLabel)}</div>`;
  panel.appendChild(head);
  const pctF = (v) => (v == null ? '—' : `+${v}%`);
  const rows = [
    { label: 'Event bonus', a: ea.earned, b: eb.earned, fmt: pctF, strong: true, noPct: true },
    { label: `Own score (${srcLabel})`, a: ea.ownScore, b: eb.ownScore },
    { section: ea.multi ? 'Event points per live, by room rank' : 'Event points per live' },
  ];
  ea.rows.forEach((r, i) => rows.push({ label: r.label, a: r.points, b: eb.rows[i]?.points ?? null, sub: true }));
  if (ea.showBoosts) {
    rows.push({ section: `By event end (${ea.boostsTotal} Live Boosts left)` });
    ea.rows.forEach((r, i) => rows.push({ label: r.label, a: r.byEnd, b: eb.rows[i]?.byEnd ?? null, sub: true }));
  }
  panel.appendChild(compareTable(rows, { aLabel: A.label, bLabel: B.label }));
  const note = document.createElement('div');
  note.className = 'estimate-note';
  note.innerHTML =
    'Event, solo/multi, Live Boosts, HoloPassport, Highlight and the score source come from the Team Builder’s <a href="#builder/events">Events tab</a> — change them there.';
  panel.appendChild(note);
}

async function renderCompareRanking(body, { A, B, isAlive }) {
  const panel = document.createElement('div');
  panel.className = 'panel';
  body.appendChild(panel);
  const la = A.computed.leaderCard;
  const lb = B.computed.leaderCard;
  if (la.characterId !== lb.characterId) {
    panel.innerHTML = `<div class="empty-state cmp-disabled">Song Ranking compares teams with the same leader — the ranking only counts songs the leader sings. Team A is led by ${escapeHtml(
      la.characterName
    )}, Team B by ${escapeHtml(lb.characterName)}.</div>`;
    return;
  }
  panel.innerHTML = `<div class="empty-state">Computing scores for every song ${escapeHtml(la.characterName)} sings on…</div>`;
  const [ra, rb] = await Promise.all([computeSongRankings(A.team), computeSongRankings(B.team)]);
  if (!isAlive()) return;
  panel.innerHTML = '';
  if (!ra.length) {
    panel.innerHTML = `<div class="empty-state">${escapeHtml(la.characterName)} doesn't sing on any song with usable chart data yet.</div>`;
    return;
  }
  const byKey = new Map(rb.map((r) => [`${r.song.id}|${r.difficulty}`, r.maxTotalScore]));
  const merged = ra
    .map((r) => ({ song: r.song, difficulty: r.difficulty, a: r.maxTotalScore, b: byKey.get(`${r.song.id}|${r.difficulty}`) ?? null }))
    .sort((x, y) => Math.max(y.a, y.b ?? 0) - Math.max(x.a, x.b ?? 0));
  const table = document.createElement('table');
  table.className = 'cmp-table';
  table.innerHTML = `<thead><tr><th>#</th><th>Song</th><th>Difficulty</th><th class="n">${escapeHtml(A.label)}</th><th class="n">${escapeHtml(B.label)}</th><th class="n">B vs A</th></tr></thead>`;
  const tb = document.createElement('tbody');
  merged.forEach((r, i) => {
    const d = r.b == null ? null : r.b - r.a;
    const tr = document.createElement('tr');
    const diffClass = r.difficulty === 'expert' ? 'song-rank-diff-expert' : 'song-rank-diff-hard';
    tr.innerHTML = `<td>${i + 1}</td><td>${escapeHtml(r.song.title)}</td><td><span class="${diffClass}">${r.difficulty[0].toUpperCase() + r.difficulty.slice(1)}</span></td>
      <td class="n${d != null && d < 0 ? ' cmp-win' : ''}">${r.a.toLocaleString()}</td><td class="n${d != null && d > 0 ? ' cmp-win' : ''}">${r.b == null ? '—' : r.b.toLocaleString()}</td>
      <td class="n ${d == null || d === 0 ? '' : d > 0 ? 'cmp-up' : 'cmp-down'}">${d == null ? '—' : d === 0 ? 'same' : `${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString()} (${d > 0 ? '+' : '−'}${Math.abs((d / r.a) * 100).toFixed(1)}%)`}</td>`;
    tb.appendChild(tr);
  });
  table.appendChild(tb);
  panel.appendChild(table);
  const note = document.createElement('div');
  note.className = 'estimate-note';
  note.textContent = 'Max total score (every note Perfect+, every skill firing) on Expert and Hard, sorted by the better of the two teams.';
  panel.appendChild(note);
}

// ---- Compare: Challenge Live ----------------------------------------------------------------
let compareTowerPromise = null;
function loadCompareTower() {
  if (!compareTowerPromise) {
    compareTowerPromise = fetch('data/live_tower.json').then((r) => {
      if (!r.ok) throw new Error(`live_tower.json: HTTP ${r.status}`);
      return r.json();
    });
    compareTowerPromise.catch(() => (compareTowerPromise = null));
  }
  return compareTowerPromise;
}
const compareChallengeCache = new Map(); // teamKey|yellow -> {evals: Map, scores: Map}
function compareChallengeCacheFor(key) {
  if (!compareChallengeCache.has(key)) {
    if (compareChallengeCache.size > 6) compareChallengeCache.delete(compareChallengeCache.keys().next().value);
    compareChallengeCache.set(key, { evals: new Map(), scores: new Map() });
  }
  return compareChallengeCache.get(key);
}
let compareChallengeOnlyDiff = true;

async function renderCompareChallenge(body, { A, B, isAlive }) {
  const panel = document.createElement('div');
  panel.className = 'panel';
  body.appendChild(panel);
  panel.innerHTML = '<div class="empty-state">Loading Challenge Live…</div>';
  let tower;
  try {
    tower = (await loadCompareTower()).towers[0];
  } catch (err) {
    panel.innerHTML = `<div class="empty-state">Couldn’t load Challenge Live data (${escapeHtml(err.message)}).</div>`;
    return;
  }
  if (!isAlive()) return;
  let settings;
  try {
    settings = normalizeChallengeSettings(JSON.parse(localStorage.getItem(CHALLENGE_STORAGE_KEY) || 'null'));
  } catch {
    settings = normalizeChallengeSettings(null);
  }
  if (compareYellow10) settings = { ...settings, yellow: 'max' };
  const floors = tower.floors;
  const sides = [A, B].map((side) => ({
    side,
    unitIds: side.computed.unit.map((u) => u.card.characterId),
    cache: compareChallengeCacheFor(`${challengeTeamKey(side.team)}|${settings.yellow}`),
  }));

  panel.innerHTML = '';
  const intro = document.createElement('div');
  intro.className = 'estimate-note cmp-intro';
  intro.innerHTML = `Same rules as the Team Builder’s <a href="#builder/challenge">Challenge Live tab</a> (Yellow: ${
    settings.yellow === 'max' ? (compareYellow10 ? '10% assumed' : 'max 10%') : 'Holomem Boards'
  }${settings.cleared ? ` · cleared up to Stage ${settings.cleared}` : ''}). Counts and the list cover Stages you haven’t cleared.`;
  panel.appendChild(intro);
  const status = document.createElement('div');
  status.className = 'challenge-status cmp-status';
  panel.appendChild(status);
  const summary = document.createElement('div');
  panel.appendChild(summary);
  const filterRow = document.createElement('label');
  filterRow.className = 'coverage-toggle cmp-filter';
  const filterBox = document.createElement('input');
  filterBox.type = 'checkbox';
  filterBox.checked = compareChallengeOnlyDiff;
  filterBox.onchange = () => {
    compareChallengeOnlyDiff = filterBox.checked;
    draw();
  };
  filterRow.append(filterBox, document.createTextNode(' Only Stages where the teams differ'));
  panel.appendChild(filterRow);
  const tableHost = document.createElement('div');
  panel.appendChild(tableHost);

  const allSongs = [];
  for (const f of floors) for (const id of f.musicIds) if (!allSongs.includes(id)) allSongs.push(id);
  const songById = (id) => DATA.songs.find((s) => s.id === id) || null;
  const songTitle = (id) => songById(id)?.title || id;

  const rating = (sd, f) => {
    const bonus = floorBonusPermil(f, sd.unitIds);
    let best = null;
    for (const id of f.musicIds) {
      const ev = sd.cache.evals.get(id);
      if (!ev) continue;
      const score = withBonus(ev.unitScore, bonus);
      if (!best || score > best.score) best = { score, grade: gradeFor(score, f.thresholds) };
    }
    return best;
  };
  const best = (sd, f) => {
    const opts = [];
    for (const id of f.musicIds) {
      const scores = sd.cache.scores.get(id);
      if (!scores) continue;
      for (const d of CHALLENGE_DIFFICULTIES) if (scores[d]) opts.push({ songId: id, difficulty: d, level: scores[d].level, scores: scores[d] });
    }
    return bestOption(opts, floorBonusPermil(f, sd.unitIds), f.clearScore);
  };
  const fullyScored = (f) => f.musicIds.every((id) => sides.every((sd) => sd.cache.scores.has(id)));
  const open = floors.filter((f) => f.number > settings.cleared);

  let drawTimer = null;
  const scheduleDraw = () => {
    if (drawTimer) return;
    drawTimer = setTimeout(() => {
      drawTimer = null;
      if (isAlive()) draw();
    }, 300);
  };

  function draw() {
    const scored = allSongs.filter((id) => sides.every((sd) => sd.cache.scores.has(id))).length;
    status.textContent = scored < allSongs.length ? `Scoring songs ${scored}/${allSongs.length}…` : '';
    // summary
    const counts = sides.map(() => ({ auto: 0, fc: 0, lucky: 0, no: 0 }));
    let done = 0;
    for (const f of open) {
      if (!fullyScored(f)) continue;
      done++;
      sides.forEach((sd, i) => {
        const b = best(sd, f);
        if (b) counts[i][b.verdict.key]++;
      });
    }
    summary.innerHTML = '';
    const rows = [
      { label: 'Clears on Auto', a: counts[0].auto, b: counts[1].auto, strong: true, noPct: true },
      { label: 'Clears with a full combo', a: counts[0].fc, b: counts[1].fc, higherIsBetter: null, noPct: true },
      { label: 'Needs lucky skills', a: counts[0].lucky, b: counts[1].lucky, higherIsBetter: null, noPct: true },
      { label: 'Out of reach', a: counts[0].no, b: counts[1].no, higherIsBetter: false, noPct: true },
    ];
    summary.appendChild(compareTable(rows, { aLabel: A.label, bLabel: B.label }));
    const sumNote = document.createElement('div');
    sumNote.className = 'cmp-dim cmp-count-note';
    sumNote.textContent = `Unplayed Stages counted: ${done} of ${open.length}${done < open.length ? ' (the rest are still being scored)' : ''}.`;
    summary.appendChild(sumNote);

    // per-Stage list
    const t = document.createElement('table');
    t.className = 'cmp-table cmp-stage-table';
    t.innerHTML = `<thead><tr><th>Stage</th><th class="n">Target</th><th>${escapeHtml(A.label)}</th><th>${escapeHtml(B.label)}</th></tr></thead>`;
    const tb = document.createElement('tbody');
    let shown = 0;
    for (const f of open) {
      const scoredAll = fullyScored(f);
      const cells = sides.map((sd) => ({ r: rating(sd, f), b: scoredAll ? best(sd, f) : null, done: scoredAll }));
      const differs =
        cells[0].r?.grade !== cells[1].r?.grade ||
        (cells[0].b && cells[1].b && (cells[0].b.verdict.key !== cells[1].b.verdict.key));
      if (compareChallengeOnlyDiff && !differs) continue;
      shown++;
      const tr = document.createElement('tr');
      const rank = (c) => (c.b ? CHALLENGE_VERDICTS[c.b.verdict.key].rank : 9);
      const cell = (c, other) => {
        const grade = c.r ? `<span class="challenge-grade cg-${c.r.grade === '-' ? 'none' : c.r.grade}">${c.r.grade === '-' ? 'below B' : c.r.grade}</span>` : '';
        const verdict = c.b
          ? `<span class="challenge-verdict cv-${c.b.verdict.key}">${CHALLENGE_VERDICTS[c.b.verdict.key].label}</span> <span class="cmp-dim">${escapeHtml(songTitle(c.b.songId))} ${c.b.difficulty[0].toUpperCase() + c.b.difficulty.slice(1)}</span>`
          : `<span class="cmp-dim">${c.done ? 'no chart data' : 'scoring\u2026'}</span>`;
        const better = c.b && other.b && rank(c) < rank(other);
        return `<td class="${better ? 'cmp-win-cell' : ''}">${grade} ${verdict}</td>`;
      };
      tr.innerHTML = `<td>${f.number}${f.mandatory ? ' <span class="challenge-mandatory">Can’t skip</span>' : ''}</td><td class="n">${f.clearScore.toLocaleString()}</td>${cell(cells[0], cells[1])}${cell(cells[1], cells[0])}`;
      tb.appendChild(tr);
    }
    if (!shown) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td colspan="4" class="cmp-dim">${compareChallengeOnlyDiff ? 'No differences so far between the two teams.' : 'No unplayed Stages.'}</td>`;
      tb.appendChild(tr);
    }
    t.appendChild(tb);
    tableHost.innerHTML = '';
    tableHost.appendChild(t);
  }

  // Background work: ratings (no fetch) for both teams, then chart scores, nearest Stages first.
  const order = [];
  for (const f of [...open, ...floors.filter((f) => f.number <= settings.cleared)]) for (const id of f.musicIds) if (!order.includes(id)) order.push(id);
  const idle = (fn) =>
    typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 200 }) : setTimeout(() => fn({ timeRemaining: () => 12 }), 0);
  const toEval = [];
  for (const sd of sides) for (const id of order) if (!sd.cache.evals.has(id)) toEval.push([sd, id]);
  draw();
  await new Promise((resolve) => {
    const slice = (deadline) => {
      if (!isAlive()) return resolve();
      while (toEval.length && deadline.timeRemaining() > 2) {
        const [sd, id] = toEval.shift();
        const song = songById(id);
        sd.cache.evals.set(id, song ? evaluateChallengeSong(song, settings.yellow, sd.side.team) : null);
      }
      scheduleDraw();
      if (toEval.length) idle(slice);
      else resolve();
    };
    idle(slice);
  });
  const queue = order.filter((id) => sides.some((sd) => !sd.cache.scores.has(id)));
  let running = 0;
  await new Promise((resolve) => {
    const pump = () => {
      if (!isAlive()) return resolve();
      while (running < 4 && queue.length) {
        const id = queue.shift();
        running++;
        (id in NOTE_DENSITY_CACHE ? Promise.resolve() : ensureNoteDensityLoaded([{ id }]))
          .catch(() => null)
          .then(() => {
            running--;
            if (!isAlive()) return resolve();
            const density = NOTE_DENSITY_CACHE[id];
            for (const sd of sides) {
              if (sd.cache.scores.has(id)) continue;
              const ev = sd.cache.evals.get(id);
              sd.cache.scores.set(id, ev && density ? scoreChallengeSong(ev, density) : {});
            }
            scheduleDraw();
            pump();
          });
      }
      if (!running && !queue.length) resolve();
    };
    pump();
  });
  if (isAlive()) draw();
}

const COST_CALC_RARITIES = [
  { key: 'rarity_3', label: '3\u2605', maxLevel: 60 },
  { key: 'rarity_4', label: '4\u2605', maxLevel: 70 },
  { key: 'rarity_5', label: '5\u2605', maxLevel: 80 },
];
const COST_CALC_ATTRS = [
  { key: 'attribute_1', label: 'Cute', cls: 'attr-cute' },
  { key: 'attribute_2', label: 'Pure', cls: 'attr-pure' },
  { key: 'attribute_3', label: 'Happy', cls: 'attr-happy' },
];

/** Song Ranking tab: every song the leader sings, ranked by Max total score (Expert and Hard).
 *  "Use" puts that song + difficulty in the song bar and opens the Unit tab. */
function renderRankingInto(main) {
  main.innerHTML = '';
  const disclaimer = document.createElement('div');
  disclaimer.className = 'ca-disclaimer';
  disclaimer.innerHTML = `
    Ranks songs by theoretical max score (Expert and Hard only) for your <strong>current team</strong>,
    limited to songs your <strong>leader</strong> actually sings on \u2014 only those count toward
    their scoring ranking. <strong>Use</strong> puts a song in the song bar and opens the Unit tab.`;
  main.appendChild(disclaimer);

  const body = document.createElement('div');
  main.appendChild(body);

  const leaderCard = state.leader.cardId ? DATA.byId[state.leader.cardId] : null;
  const loading = document.createElement('div');
  loading.className = 'empty-state';
  loading.textContent = `Computing scores for every song ${leaderCard?.characterName ?? 'your leader'} sings on\u2026`;
  body.appendChild(loading);

  computeSongRankings().then((results) => {
    if (!main.isConnected || !body.isConnected) return; // tab re-rendered or left before this resolved
    body.innerHTML = '';

    if (!results.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = `${leaderCard?.characterName ?? 'Your leader'} doesn't sing on any song with usable chart data yet.`;
      body.appendChild(empty);
      return;
    }

    const table = document.createElement('table');
    table.className = 'song-ranking-table';
    const thead = document.createElement('thead');
    thead.innerHTML = '<tr><th>#</th><th>Song</th><th>Difficulty</th><th>Max Total Score</th><th></th></tr>';
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    results.forEach((r, i) => {
      const tr = document.createElement('tr');
      if (r.song.id === state.songId && r.difficulty === state.difficulty) tr.className = 'is-current';
      const diffClass = r.difficulty === 'expert' ? 'song-rank-diff-expert' : 'song-rank-diff-hard';
      tr.innerHTML = `
        <td>${i + 1}</td>
        <td>${escapeHtml(r.song.title)}</td>
        <td><span class="${diffClass}">${r.difficulty[0].toUpperCase() + r.difficulty.slice(1)}</span></td>
        <td class="num">${r.maxTotalScore.toLocaleString()}</td>
        <td></td>
      `;
      const useBtn = document.createElement('button');
      useBtn.type = 'button';
      useBtn.className = 'use-song-btn';
      useBtn.textContent = 'Use';
      useBtn.title = 'Put this song and difficulty in the song bar and open the Unit tab';
      useBtn.onclick = () => {
        selectSong(r.song.id, r.difficulty);
        setTab('unit');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
      tr.lastElementChild.appendChild(useBtn);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    body.appendChild(table);
  });
}

function openCostCalculator() {
  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';

  const box = document.createElement('div');
  box.className = 'picker-box cost-calc-box';

  const header = document.createElement('div');
  header.className = 'picker-search';
  header.innerHTML = `<div class="board-editor-title">Cost Calculator</div><div class="board-editor-subtitle">Level and SP Training costs for any rarity/attribute combination \u2014 not tied to a specific card.</div>`;
  box.appendChild(header);

  const body = document.createElement('div');
  body.className = 'cost-calc-body';
  box.appendChild(body);

  const close = document.createElement('div');
  close.className = 'picker-close';
  close.textContent = 'CLOSE';
  close.onclick = () => overlay.remove();
  box.appendChild(close);

  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);

  const cc = { rarity: 'rarity_5', attr: 'attribute_1', lvlFrom: 1, lvlTo: 80, exchangeAmount: 0 };

  function maxLevel() {
    return COST_CALC_RARITIES.find((r) => r.key === cc.rarity).maxLevel;
  }

  function render() {
    body.innerHTML = '';

    // Rarity pills
    const raritySection = document.createElement('div');
    raritySection.className = 'cost-calc-section';
    const rarityLabel = document.createElement('div');
    rarityLabel.className = 'board-group-label';
    rarityLabel.textContent = 'Card Rarity';
    raritySection.appendChild(rarityLabel);
    const rarityRow = document.createElement('div');
    rarityRow.className = 'cost-calc-pill-row';
    COST_CALC_RARITIES.forEach((r) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cost-calc-pill' + (cc.rarity === r.key ? ' cost-calc-pill-active-rar' : '');
      btn.textContent = r.label;
      btn.onclick = () => {
        cc.rarity = r.key;
        const max = maxLevel();
        cc.lvlFrom = Math.min(cc.lvlFrom, max);
        cc.lvlTo = Math.min(cc.lvlTo, max);
        render();
      };
      rarityRow.appendChild(btn);
    });
    raritySection.appendChild(rarityRow);
    body.appendChild(raritySection);

    // Attribute pills
    const attrSection = document.createElement('div');
    attrSection.className = 'cost-calc-section';
    const attrLabelEl = document.createElement('div');
    attrLabelEl.className = 'board-group-label';
    attrLabelEl.textContent = 'Attribute';
    attrSection.appendChild(attrLabelEl);
    const attrRow = document.createElement('div');
    attrRow.className = 'cost-calc-pill-row';
    COST_CALC_ATTRS.forEach((a) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cost-calc-pill' + (cc.attr === a.key ? ' cost-calc-pill-active ' + a.cls : '');
      btn.textContent = a.label;
      btn.onclick = () => {
        cc.attr = a.key;
        render();
      };
      attrRow.appendChild(btn);
    });
    attrSection.appendChild(attrRow);
    body.appendChild(attrSection);

    // Level range
    const levelSection = document.createElement('div');
    levelSection.className = 'cost-calc-section';
    const levelLabel = document.createElement('div');
    levelLabel.className = 'board-group-label';
    levelLabel.textContent = 'Level Range';
    levelSection.appendChild(levelLabel);
    const levelGrid = document.createElement('div');
    levelGrid.className = 'cost-calc-range-grid';
    const max = maxLevel();

    const makeLevelField = (labelText, value, onChange) => {
      const field = document.createElement('div');
      field.className = 'cost-calc-range-field';
      const lbl = document.createElement('label');
      lbl.textContent = labelText;
      field.appendChild(lbl);
      const input = document.createElement('input');
      input.type = 'range';
      input.min = 1;
      input.max = max;
      input.value = value;
      input.oninput = () => onChange(Number(input.value));
      field.appendChild(input);
      const valEl = document.createElement('div');
      valEl.className = 'cost-calc-range-value';
      valEl.textContent = value + (labelText.includes('Target') ? ` (max ${max})` : '');
      field.appendChild(valEl);
      return field;
    };
    levelGrid.appendChild(
      makeLevelField('Current Level', cc.lvlFrom, (v) => {
        cc.lvlFrom = Math.min(v, cc.lvlTo);
        render();
      })
    );
    levelGrid.appendChild(
      makeLevelField('Target Level', cc.lvlTo, (v) => {
        cc.lvlTo = Math.max(v, cc.lvlFrom);
        render();
      })
    );
    levelSection.appendChild(levelGrid);
    body.appendChild(levelSection);

    // Results
    const resultsSection = document.createElement('div');
    resultsSection.className = 'cost-calc-section';
    const resultsLabel = document.createElement('div');
    resultsLabel.className = 'board-group-label';
    resultsLabel.textContent = 'Results';
    resultsSection.appendChild(resultsLabel);

    const expTable = COST_CALC_DATA.expTables[cc.rarity];
    const expFrom = expTable[String(cc.lvlFrom)] || 0;
    const expTo = expTable[String(cc.lvlTo)] || 0;
    const expNeeded = Math.max(0, expTo - expFrom);

    const heroGrid = document.createElement('div');
    heroGrid.className = 'cost-calc-hero-grid cost-calc-hero-grid-single';
    heroGrid.innerHTML = `
      <div class="cost-calc-stat"><div class="cost-calc-stat-num">${expNeeded.toLocaleString()}</div><div class="cost-calc-stat-lbl">EXP needed</div></div>
    `;
    resultsSection.appendChild(heroGrid);

    const stepCaption = document.createElement('div');
    stepCaption.className = 'cost-calc-step-caption';
    stepCaption.textContent = 'SP Training materials (level cap steps crossed)';
    resultsSection.appendChild(stepCaption);

    const steps = COST_CALC_DATA.spTraining[cc.rarity + '_' + cc.attr] || [];
    const crossedSteps = steps.filter((s) => s.newCap > cc.lvlFrom && s.newCap <= cc.lvlTo);

    if (!crossedSteps.length) {
      const note = document.createElement('div');
      note.className = 'empty-state';
      note.textContent = 'No level cap steps crossed in this range \u2014 no SP Training needed.';
      resultsSection.appendChild(note);
    } else {
      const totals = {};
      crossedSteps.forEach((s) => {
        s.materials.forEach((m) => {
          totals[m.name] = (totals[m.name] || 0) + m.qty;
        });
      });

      // Find the Crystal/Beads pair for this attribute, if present, so the
      // exchange slider can trade directly-farmed Crystals for Beads + Mega
      // Sphere Coins (Material Exchange Shop rate: 1 Crystal = 3 Beads + 20
      // Sphere Coins).
      const crystalName = Object.keys(totals).find((n) => n.endsWith('Crystals'));
      const beadsName = crystalName ? crystalName.replace('Crystals', 'Beads') : null;
      const baseCrystals = crystalName ? totals[crystalName] : 0;
      const baseBeads = beadsName ? totals[beadsName] || 0 : 0;

      cc.exchangeAmount = clamp(cc.exchangeAmount, 0, baseCrystals);
      const adjustedCrystals = baseCrystals - cc.exchangeAmount;
      const adjustedBeads = baseBeads + cc.exchangeAmount * 3;
      const sphereCoins = cc.exchangeAmount * 20;

      const displayTotals = { ...totals };
      if (crystalName) displayTotals[crystalName] = adjustedCrystals;
      if (beadsName) displayTotals[beadsName] = adjustedBeads;
      else if (crystalName && cc.exchangeAmount > 0) displayTotals[crystalName.replace('Crystals', 'Beads')] = cc.exchangeAmount * 3;
      if (sphereCoins > 0) displayTotals['Mega Sphere Coins'] = sphereCoins;

      const table = document.createElement('table');
      table.className = 'cost-calc-mat-table';
      table.innerHTML =
        '<thead><tr><th>Material</th><th style="text-align:right">Quantity</th></tr></thead><tbody>' +
        Object.entries(displayTotals)
          .filter(([, qty]) => qty > 0)
          .map(([name, qty]) => `<tr><td>${name}</td><td class="qty">${qty.toLocaleString()}</td></tr>`)
          .join('') +
        '</tbody>';
      resultsSection.appendChild(table);

      if (crystalName) {
        const sliderWrap = document.createElement('div');
        sliderWrap.className = 'cost-calc-exchange-slider-wrap';
        const sliderLabel = document.createElement('div');
        sliderLabel.className = 'cost-calc-note';
        sliderLabel.innerHTML = `Farm directly vs. exchange for <b>${crystalName}</b> (Material Exchange Shop, 1 Crystal = 3 Beads + 20 Mega Sphere Coins):`;
        sliderWrap.appendChild(sliderLabel);

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = 0;
        slider.max = baseCrystals;
        slider.value = cc.exchangeAmount;
        slider.className = 'cost-calc-exchange-slider';
        slider.oninput = () => {
          cc.exchangeAmount = Number(slider.value);
          render();
        };
        sliderWrap.appendChild(slider);

        const sliderReadout = document.createElement('div');
        sliderReadout.className = 'cost-calc-exchange-readout';
        sliderReadout.innerHTML = `<span>${adjustedCrystals.toLocaleString()} farmed directly</span><span>${cc.exchangeAmount.toLocaleString()} via exchange (+${(cc.exchangeAmount * 3).toLocaleString()} Beads, +${sphereCoins.toLocaleString()} Sphere Coins)</span>`;
        sliderWrap.appendChild(sliderReadout);

        resultsSection.appendChild(sliderWrap);
      }

      const stepList = document.createElement('div');
      stepList.className = 'cost-calc-note';
      stepList.style.marginTop = '8px';
      stepList.textContent = 'Steps: ' + crossedSteps.map((s) => `cap \u2192 ${s.newCap}`).join(', ');
      resultsSection.appendChild(stepList);
    }

    body.appendChild(resultsSection);
  }

  render();
}

/** Normalizes every filterable attribute for one card into a flat, queryable
 *  shape, using each skill's base (level 1) values for consistent comparison
 *  across cards regardless of a specific bloom context. Computed once per
 *  card and cached by the Card Viewer, not recomputed per-filter-change. */
function computeCardFilterData(card) {
  const perf = card.performancePermilMultiply;
  const tech = card.techniquePermilMultiply;
  const sense = card.sensePermilMultiply;
  const mainStat = mainStatOf(card);

  const passiveLvl1 = card.passiveSkill?.['1'];
  const passive = {
    hasCondition: !!passiveLvl1?.condition,
    conditionType: passiveLvl1?.condition?.type || null,
    effects: [...(passiveLvl1?.effects || []), ...(passiveLvl1?.additionalEffects || [])].map((e) => ({
      type: e.type,
      valuePermil: Number(e.value),
      recipientType: e.target?.type || null,
      recipientAttribute: e.target?.cardAttributeType || null,
      recipientGrouping: e.target?.characterGroupingId || null,
      recipientCount: e.target?.targetCount ?? null,
    })),
  };

  const specialLvl1 = card.specialSkill?.['1'];
  const specialConditionType = specialLvl1?.additionalCondition?.type || null;
  const special = {
    durationSeconds: specialLvl1 ? specialLvl1.effectDurationMs / 1000 : null,
    hasScoreSupport: (specialLvl1?.effects || []).some((e) => e.type.includes('SCORE_UP_EFFECT_UP')),
    hasActivationRateBonus: (specialLvl1?.additionalEffects || []).some((e) => e.type.includes('ACTIVATION_PROBABILITY')),
    hasComboCondition: specialConditionType?.includes('COMBO') || false,
    hasLifeCondition: specialConditionType?.includes('LIFE') || false,
    hasTypeCondition: specialConditionType?.includes('ATTRIBUTE') || false,
    hasGenerationCondition: specialConditionType?.includes('CHARACTER_GROUPING') || false,
  };

  const leaderData = card.leaderSkill;
  const leader = {
    hasCondition: !!leaderData?.condition,
    conditionType: leaderData?.condition?.type || null,
    effects: (leaderData?.effects || []).map((e) => ({ type: e.type, valuePermil: Number(e.value) })),
  };

  const activeLvl1 = card.activeSkill?.['1'];
  const active = {
    durationSeconds: activeLvl1 ? activeLvl1.effectDurationMs / 1000 : null,
    intervalSeconds: activeLvl1 ? activeLvl1.coolTimeMs / 1000 : null,
    chancePercent: activeLvl1 ? activeLvl1.activationProbabilityPermil / 10 : null,
    effects: (activeLvl1?.effects || []).map((e) => ({ type: e.type, valuePermil: Number(e.value) })),
    hasComboCondition: activeLvl1?.enhancedCondition?.type?.includes('COMBO') || false,
    hasLifeCondition: activeLvl1?.enhancedCondition?.type?.includes('LIFE') || false,
  };

  const connectInfo = DATA.cardConnectInfo?.[card.cardId];
  const patternCells = new Set((connectInfo?.pattern || []).map((p) => `${p.x || 0},${p.y || 0}`));
  const connect = {
    isEligible: !!connectInfo,
    area: connectInfo?.area || null,
    nodeCount: connectInfo?.nodeCount ?? null,
    boostPercent: connectInfo ? connectInfo.boostPermilLevel1 / 10 : null,
    patternCells,
  };

  return {
    card,
    mainStat,
    passive,
    special,
    leader,
    active,
    connect,
  };
}

const CARD_VIEWER_STATE = {
  view: 'card',
  search: '',
  filters: {
    types: new Set(),
    rarities: new Set(),
    generations: new Set(),
    mainStats: new Set(),
    passiveHasCondition: null,
    passiveRecipientTypes: new Set(),
    passiveBonusTypes: new Set(),
    specialDurationMin: null,
    specialDurationMax: null,
    specialHasActivationRate: null,
    specialHasCombo: null,
    specialHasLife: null,
    specialHasTypeCondition: null,
    specialHasGenerationCondition: null,
    leaderHasCondition: null,
    leaderBonusTypes: new Set(),
    activeDurationMin: null,
    activeDurationMax: null,
    activeChanceMin: null,
    activeChanceMax: null,
    activeIntervalMin: null,
    activeIntervalMax: null,
    activeHasCombo: null,
    activeHasLife: null,
    connectPatternCells: new Set(), // "x,y" strings the user has checked on the pattern grid
    connectBonusMin: null,
    connectBonusMax: null,
  },
};

function cardMatchesStandardFilters(card, f) {
  if (f.types.size && !f.types.has(card.attributeType)) return false;
  if (f.rarities.size && !f.rarities.has(rarityNumber(card.rarity))) return false;
  if (f.generations.size && !f.generations.has(card.generation)) return false;
  if (f.mainStats.size && !f.mainStats.has(mainStatOf(card))) return false;
  return true;
}

function inRange(value, min, max) {
  if (value == null) return min == null && max == null;
  if (min != null && value < min) return false;
  if (max != null && value > max) return false;
  return true;
}

function cardMatchesAllFilters(d, f) {
  if (!cardMatchesStandardFilters(d.card, f)) return false;

  if (f.passiveHasCondition != null && d.passive.hasCondition !== f.passiveHasCondition) return false;
  if (f.passiveRecipientTypes.size && !d.passive.effects.some((e) => f.passiveRecipientTypes.has(e.recipientType))) return false;
  if (f.passiveBonusTypes.size && !d.passive.effects.some((e) => f.passiveBonusTypes.has(e.type))) return false;

  if (!inRange(d.special.durationSeconds, f.specialDurationMin, f.specialDurationMax)) return false;
  if (f.specialHasActivationRate != null && d.special.hasActivationRateBonus !== f.specialHasActivationRate) return false;
  if (f.specialHasCombo != null && d.special.hasComboCondition !== f.specialHasCombo) return false;
  if (f.specialHasLife != null && d.special.hasLifeCondition !== f.specialHasLife) return false;
  if (f.specialHasTypeCondition != null && d.special.hasTypeCondition !== f.specialHasTypeCondition) return false;
  if (f.specialHasGenerationCondition != null && d.special.hasGenerationCondition !== f.specialHasGenerationCondition) return false;

  if (f.leaderHasCondition != null && d.leader.hasCondition !== f.leaderHasCondition) return false;
  if (f.leaderBonusTypes.size && !d.leader.effects.some((e) => f.leaderBonusTypes.has(e.type))) return false;

  if (!inRange(d.active.durationSeconds, f.activeDurationMin, f.activeDurationMax)) return false;
  if (!inRange(d.active.chancePercent, f.activeChanceMin, f.activeChanceMax)) return false;
  if (!inRange(d.active.intervalSeconds, f.activeIntervalMin, f.activeIntervalMax)) return false;
  if (f.activeHasCombo != null && d.active.hasComboCondition !== f.activeHasCombo) return false;
  if (f.activeHasLife != null && d.active.hasLifeCondition !== f.activeHasLife) return false;

  if (f.connectPatternCells.size) {
    if (!d.connect.isEligible) return false;
    for (const cell of f.connectPatternCells) {
      if (!d.connect.patternCells.has(cell)) return false;
    }
  }
  if (!inRange(d.connect.boostPercent, f.connectBonusMin, f.connectBonusMax)) return false;

  return true;
}

const MUSIC_VIEWER_STATE = {
  search: '',
  sort: { column: null, direction: 1 },
  filters: {
    releaseTypes: new Set(),
    durationMin: null,
    durationMax: null,
    releaseDateAfter: null,
    releaseDateBefore: null,
    atLaunchOnly: false,
    hasUnlockCost: null,
    hasMvUrl: null,
    singers: new Set(),
  },
};

function songMatchesFilters(song, f, singerNamesById) {
  if (f.releaseTypes.size && !f.releaseTypes.has(song.releaseType)) return false;
  if (!inRange(song.playingSeconds, f.durationMin, f.durationMax)) return false;
  if (f.atLaunchOnly) {
    if (song.releaseDate !== '2022-12-31') return false;
  } else {
    if (f.releaseDateAfter && (!song.releaseDate || song.releaseDate < f.releaseDateAfter)) return false;
    if (f.releaseDateBefore && (!song.releaseDate || song.releaseDate > f.releaseDateBefore)) return false;
  }
  if (f.hasUnlockCost != null && !!song.unlockCost !== f.hasUnlockCost) return false;
  if (f.hasMvUrl != null && !!song.mvUrl !== f.hasMvUrl) return false;
  if (f.singers.size && !song.characterIds.some((cid) => f.singers.has(cid))) return false;
  return true;
}

const CHARACTER_ACTIVITY_STATE = {
  search: '',
  sort: { column: 'final', direction: 1 }, // ascending by default = most "due" first
  weights: { wCard: 0.59, wGen: 0.15, halfLifeDays: 30 }, // wSong derived as 1 - wCard
};

/** "Character Activity" - a just-for-fun heuristic guessing which characters
 *  are most "due" for a new card/song, from card-release recency, song
 *  recency, and a generation-mate contagion effect. NOT a validated
 *  prediction - weights are exposed as sliders specifically so it reads as
 *  the toy it is, not a forecast. See js/activityModel.js for the model. */
function openCharacterActivityView() {
  const overlay = document.createElement('div');
  overlay.className = 'compare-page-overlay';
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  const header = document.createElement('div');
  header.className = 'compare-page-header';
  header.innerHTML = `<div class="board-editor-title">Character Activity \u{1F52E}</div>`;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'compare-page-close';
  closeBtn.textContent = '\u2715 Back to Builder';
  closeBtn.onclick = () => {
    overlay.remove();
    document.body.style.overflow = '';
  };
  header.appendChild(closeBtn);
  overlay.appendChild(header);

  const disclaimer = document.createElement('div');
  disclaimer.className = 'ca-disclaimer';
  disclaimer.innerHTML = `
    <strong>Just for fun \u{1F52E}</strong> \u2014 this is a made-up heuristic guessing which characters are
    "due" for a new card or song, based on how recently they've gotten one (plus a bit of
    generation peer pressure). It's not based on real dev plans or any historical accuracy check.
    Drag the sliders and watch the ranking shuffle \u2014 that's the whole point.
  `;
  overlay.appendChild(disclaimer);

  const controls = document.createElement('div');
  controls.className = 'ca-controls';
  overlay.appendChild(controls);

  const main = document.createElement('div');
  main.className = 'ca-main';
  overlay.appendChild(main);

  const ca = CHARACTER_ACTIVITY_STATE;
  const NOW = Date.now();

  function makeSlider(labelText, min, max, step, value, onInput, formatValue) {
    const group = document.createElement('div');
    group.className = 'ca-control-group';
    const labelRow = document.createElement('div');
    labelRow.className = 'ca-control-label';
    const valueSpan = document.createElement('span');
    valueSpan.textContent = formatValue(value);
    labelRow.innerHTML = `<span>${labelText}</span>`;
    labelRow.appendChild(valueSpan);
    group.appendChild(labelRow);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = value;
    input.oninput = () => {
      const v = Number(input.value);
      valueSpan.textContent = formatValue(v);
      onInput(v);
      renderMain();
    };
    group.appendChild(input);
    return group;
  }

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'board-btn';
  resetBtn.textContent = 'Reset weights';
  resetBtn.onclick = () => {
    ca.weights = { wCard: 0.59, wGen: 0.15, halfLifeDays: 30 };
    renderControls();
    renderMain();
  };

  function renderControls() {
    controls.innerHTML = '';
    controls.appendChild(
      makeSlider('Card \u2194 Song emphasis', 0, 1, 0.01, ca.weights.wCard, (v) => (ca.weights.wCard = v), (v) => `${Math.round(v * 100)}% card / ${Math.round((1 - v) * 100)}% song`)
    );
    controls.appendChild(
      makeSlider('Generation peer pressure', 0, 0.6, 0.01, ca.weights.wGen, (v) => (ca.weights.wGen = v), (v) => `${Math.round(v * 100)}%`)
    );
    controls.appendChild(
      makeSlider('Song recency half-life', 7, 180, 1, ca.weights.halfLifeDays, (v) => (ca.weights.halfLifeDays = v), (v) => `${v} days`)
    );
    controls.appendChild(resetBtn);
  }

  function renderMain() {
    main.innerHTML = '';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'cv-search-wrap';
    const searchInput = document.createElement('input');
    searchInput.placeholder = 'Search character\u2026';
    searchInput.value = ca.search;
    searchInput.oninput = () => {
      ca.search = searchInput.value;
      renderMain();
    };
    searchWrap.appendChild(searchInput);
    main.appendChild(searchWrap);

    const scores = computeCharacterActivityScores(DATA.members, DATA.songs, {
      wCard: ca.weights.wCard,
      wSong: 1 - ca.weights.wCard,
      wGen: ca.weights.wGen,
      halfLifeDays: ca.weights.halfLifeDays,
      nowMs: NOW,
    });

    const q = ca.search.trim().toLowerCase();
    const filtered = q ? scores.filter((r) => r.name.toLowerCase().includes(q)) : scores;

    const toolbar = document.createElement('div');
    toolbar.className = 'cv-toolbar';
    const countEl = document.createElement('div');
    countEl.className = 'cv-count';
    countEl.textContent = `${filtered.length} of ${scores.length} characters`;
    toolbar.appendChild(countEl);
    main.appendChild(toolbar);

    const SORT_COLUMNS = [
      { key: 'name', label: 'Character', getValue: (r) => r.name.toLowerCase() },
      { key: 'generation', label: 'Generation', getValue: (r) => r.generation },
      { key: 'card', label: 'Last Card', getValue: (r) => r.lastCardOrder },
      { key: 'song', label: 'Last Song', getValue: (r) => r.lastSongDateMs ?? -1 },
      { key: 'final', label: 'Saturation', getValue: (r) => r.finalScore },
    ];

    filtered.sort((a, b) => {
      const col = SORT_COLUMNS.find((c) => c.key === ca.sort.column);
      const av = col.getValue(a);
      const bv = col.getValue(b);
      if (av < bv) return -1 * ca.sort.direction;
      if (av > bv) return 1 * ca.sort.direction;
      return 0;
    });

    const list = document.createElement('div');
    list.className = 'ca-list';
    const headerRow = document.createElement('div');
    headerRow.className = 'ca-list-row ca-list-header';
    headerRow.appendChild(document.createElement('span')); // rank column, no header text
    for (const col of SORT_COLUMNS) {
      const span = document.createElement('span');
      span.className = 'mv-sortable-header';
      const isActive = ca.sort.column === col.key;
      span.textContent = col.label + (isActive ? (ca.sort.direction === 1 ? ' \u25b2' : ' \u25bc') : '');
      span.onclick = () => {
        if (ca.sort.column === col.key) {
          ca.sort.direction *= -1;
        } else {
          ca.sort.column = col.key;
          ca.sort.direction = 1;
        }
        renderMain();
      };
      headerRow.appendChild(span);
    }
    list.appendChild(headerRow);

    filtered.forEach((r, i) => {
      const row = document.createElement('div');
      row.className = 'ca-list-row';
      const cardDisplay = !r.lastCardOrder
        ? '\u2014'
        : r.lastCardOrder <= LAUNCH_ORDER_THRESHOLD
        ? 'At Launch'
        : `#${r.lastCardOrder}`;
      let songDisplay = '\u2014';
      if (r.lastSongDateMs != null) {
        const iso = new Date(r.lastSongDateMs).toISOString().slice(0, 10);
        songDisplay = iso === '2022-12-31' ? 'At Launch' : iso;
      }
      const satPercent = Math.round(r.finalScore * 100);
      const hue = Math.round(120 - r.finalScore * 120); // 120=green (due) -> 0=red (recently covered)
      row.innerHTML = `
        <span class="ca-rank">${i + 1}</span>
        <span class="ca-name">${r.name}</span>
        <span>${r.generation}</span>
        <span>${cardDisplay}</span>
        <span>${songDisplay}</span>
        <span class="ca-sat-cell">
          <span class="ca-sat-bar-track"><span class="ca-sat-bar-fill" style="width:${satPercent}%; background:hsl(${hue},65%,45%);"></span></span>
          <span class="ca-sat-num">${satPercent}%</span>
        </span>
      `;
      list.appendChild(row);
    });
    main.appendChild(list);
  }

  renderControls();
  renderMain();
}

function openMusicViewer() {
  const overlay = document.createElement('div');
  overlay.className = 'compare-page-overlay';
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  const header = document.createElement('div');
  header.className = 'compare-page-header';
  header.innerHTML = `<div class="board-editor-title">Music</div>`;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'compare-page-close';
  closeBtn.textContent = '\u2715 Back to Builder';
  closeBtn.onclick = () => {
    overlay.remove();
    document.body.style.overflow = '';
  };
  header.appendChild(closeBtn);
  overlay.appendChild(header);

  const layout = document.createElement('div');
  layout.className = 'cv-layout';
  overlay.appendChild(layout);

  const sidebar = document.createElement('div');
  sidebar.className = 'cv-sidebar';
  layout.appendChild(sidebar);

  const main = document.createElement('div');
  main.className = 'cv-main';
  layout.appendChild(main);

  const mv = MUSIC_VIEWER_STATE;
  const charNameById = {};
  for (const m of DATA.members) charNameById[m.characterId] = m.characterName;
  const singerIdsInUse = [...new Set(DATA.songs.flatMap((s) => s.characterIds))].sort((a, b) =>
    (charNameById[a] || a).localeCompare(charNameById[b] || b)
  );

  function renderSidebar() {
    sidebar.innerHTML = '';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'cv-search-wrap';
    const searchInput = document.createElement('input');
    searchInput.placeholder = 'Search song title\u2026';
    searchInput.value = mv.search;
    searchInput.oninput = () => {
      mv.search = searchInput.value;
      renderMain();
    };
    searchWrap.appendChild(searchInput);
    sidebar.appendChild(searchWrap);

    const makeCheckboxGroup = (title, options, selectedSet, getKey, getLabel) => {
      const group = document.createElement('div');
      group.className = 'cv-filter-group';
      const label = document.createElement('div');
      label.className = 'cv-filter-group-label';
      label.textContent = title;
      group.appendChild(label);
      const row = document.createElement('div');
      row.className = 'cv-filter-chip-row';
      for (const opt of options) {
        const key = getKey(opt);
        const chip = document.createElement('label');
        chip.className = 'filter-checkbox';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = selectedSet.has(key);
        cb.onchange = () => {
          cb.checked ? selectedSet.add(key) : selectedSet.delete(key);
          renderMain();
        };
        chip.appendChild(cb);
        chip.appendChild(document.createTextNode(getLabel(opt)));
        row.appendChild(chip);
      }
      group.appendChild(row);
      sidebar.appendChild(group);
    };

    makeCheckboxGroup(
      'Release Type',
      ['Reward', 'Preset (default unlocked)', 'Shop'],
      mv.filters.releaseTypes,
      (t) => t,
      (t) => t
    );

    const makeTriState = (title, currentValue, onChange) => {
      const group = document.createElement('div');
      group.className = 'cv-filter-group';
      const label = document.createElement('div');
      label.className = 'cv-filter-group-label';
      label.textContent = title;
      group.appendChild(label);
      const row = document.createElement('div');
      row.className = 'cv-tri-row';
      for (const opt of [
        { key: null, label: 'Any' },
        { key: true, label: 'Yes' },
        { key: false, label: 'No' },
      ]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cv-tri-btn' + (currentValue === opt.key ? ' cv-tri-btn-active' : '');
        btn.textContent = opt.label;
        btn.onclick = () => {
          onChange(opt.key);
          renderMain();
          renderSidebar();
        };
        row.appendChild(btn);
      }
      group.appendChild(row);
      sidebar.appendChild(group);
    };
    makeTriState('Has Unlock Cost', mv.filters.hasUnlockCost, (v) => (mv.filters.hasUnlockCost = v));
    makeTriState('Has YouTube Link', mv.filters.hasMvUrl, (v) => (mv.filters.hasMvUrl = v));

    const durationGroup = document.createElement('div');
    durationGroup.className = 'cv-filter-group';
    durationGroup.innerHTML = '<div class="cv-filter-group-label">Duration</div>';
    const durRow = document.createElement('div');
    durRow.className = 'cv-filter-range-row';
    const durMin = document.createElement('input');
    durMin.type = 'number';
    durMin.placeholder = 'min';
    durMin.value = mv.filters.durationMin ?? '';
    durMin.onchange = () => {
      mv.filters.durationMin = durMin.value === '' ? null : Number(durMin.value);
      renderMain();
    };
    durRow.appendChild(durMin);
    durRow.appendChild(document.createTextNode('\u2013'));
    const durMax = document.createElement('input');
    durMax.type = 'number';
    durMax.placeholder = 'max';
    durMax.value = mv.filters.durationMax ?? '';
    durMax.onchange = () => {
      mv.filters.durationMax = durMax.value === '' ? null : Number(durMax.value);
      renderMain();
    };
    durRow.appendChild(durMax);
    durRow.appendChild(document.createTextNode('s'));
    durationGroup.appendChild(durRow);
    sidebar.appendChild(durationGroup);

    const dateGroup = document.createElement('div');
    dateGroup.className = 'cv-filter-group';
    dateGroup.innerHTML = '<div class="cv-filter-group-label">Release Date</div>';
    const dateRow = document.createElement('div');
    dateRow.className = 'cv-filter-range-row';
    const dateAfter = document.createElement('input');
    dateAfter.type = 'date';
    dateAfter.value = mv.filters.releaseDateAfter || '';
    dateAfter.disabled = mv.filters.atLaunchOnly;
    dateAfter.onchange = () => {
      mv.filters.releaseDateAfter = dateAfter.value || null;
      renderMain();
    };
    dateRow.appendChild(dateAfter);
    dateGroup.appendChild(dateRow);
    const dateRow2 = document.createElement('div');
    dateRow2.className = 'cv-filter-range-row';
    dateRow2.style.marginTop = '6px';
    const dateBefore = document.createElement('input');
    dateBefore.type = 'date';
    dateBefore.value = mv.filters.releaseDateBefore || '';
    dateBefore.disabled = mv.filters.atLaunchOnly;
    dateBefore.onchange = () => {
      mv.filters.releaseDateBefore = dateBefore.value || null;
      renderMain();
    };
    dateRow2.appendChild(dateBefore);
    dateGroup.appendChild(dateRow2);
    const atLaunchChip = document.createElement('label');
    atLaunchChip.className = 'filter-checkbox';
    atLaunchChip.style.marginTop = '8px';
    const atLaunchCb = document.createElement('input');
    atLaunchCb.type = 'checkbox';
    atLaunchCb.checked = mv.filters.atLaunchOnly;
    atLaunchCb.onchange = () => {
      mv.filters.atLaunchOnly = atLaunchCb.checked;
      renderMain();
      renderSidebar();
    };
    atLaunchChip.appendChild(atLaunchCb);
    atLaunchChip.appendChild(document.createTextNode('At Launch only'));
    dateGroup.appendChild(atLaunchChip);
    sidebar.appendChild(dateGroup);

    makeCheckboxGroup(
      'Singer',
      singerIdsInUse,
      mv.filters.singers,
      (cid) => cid,
      (cid) => charNameById[cid] || cid
    );

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'filter-clear-btn';
    clearBtn.textContent = 'Clear filters';
    clearBtn.onclick = () => {
      mv.filters.releaseTypes.clear();
      mv.filters.durationMin = null;
      mv.filters.durationMax = null;
      mv.filters.releaseDateAfter = null;
      mv.filters.releaseDateBefore = null;
      mv.filters.atLaunchOnly = false;
      mv.filters.hasUnlockCost = null;
      mv.filters.hasMvUrl = null;
      mv.filters.singers.clear();
      renderSidebar();
      renderMain();
    };
    sidebar.appendChild(clearBtn);
  }

  function renderMain() {
    main.innerHTML = '';

    const toolbar = document.createElement('div');
    toolbar.className = 'cv-toolbar';
    const countEl = document.createElement('div');
    countEl.className = 'cv-count';
    toolbar.appendChild(countEl);
    main.appendChild(toolbar);

    const q = mv.search.trim().toLowerCase();
    const filtered = DATA.songs.filter((s) => {
      if (!songMatchesFilters(s, mv.filters, charNameById)) return false;
      if (q && !s.title.toLowerCase().includes(q)) return false;
      return true;
    });
    countEl.textContent = `${filtered.length} of ${DATA.songs.length} songs`;

    const SORT_COLUMNS = [
      { key: 'title', label: 'Title', getValue: (s) => s.title.toLowerCase() },
      { key: 'duration', label: 'Duration', getValue: (s) => s.playingSeconds },
      { key: 'singers', label: 'Singers', getValue: (s) => s.characterIds.map((cid) => charNameById[cid] || cid).join(', ').toLowerCase() },
      { key: 'releaseDate', label: 'Release Date', getValue: (s) => s.releaseDate || '' },
      { key: 'releaseType', label: 'Type', getValue: (s) => s.releaseType || '' },
      { key: 'unlockCost', label: 'Unlock Cost', getValue: (s) => s.unlockCost?.quantity ?? -1 },
      { key: 'mv', label: 'MV', getValue: (s) => (s.mvUrl ? 1 : 0) },
    ];

    if (mv.sort.column) {
      const col = SORT_COLUMNS.find((c) => c.key === mv.sort.column);
      filtered.sort((a, b) => {
        const av = col.getValue(a);
        const bv = col.getValue(b);
        if (av < bv) return -1 * mv.sort.direction;
        if (av > bv) return 1 * mv.sort.direction;
        return 0;
      });
    }

    const list = document.createElement('div');
    list.className = 'mv-list';
    const headerRow = document.createElement('div');
    headerRow.className = 'mv-list-row mv-list-header';
    for (const col of SORT_COLUMNS) {
      const span = document.createElement('span');
      span.className = 'mv-sortable-header';
      const isActive = mv.sort.column === col.key;
      span.textContent = col.label + (isActive ? (mv.sort.direction === 1 ? ' \u25b2' : ' \u25bc') : '');
      span.onclick = () => {
        if (mv.sort.column === col.key) {
          mv.sort.direction *= -1;
        } else {
          mv.sort.column = col.key;
          mv.sort.direction = 1;
        }
        renderMain();
      };
      headerRow.appendChild(span);
    }
    list.appendChild(headerRow);

    for (const s of filtered) {
      const row = document.createElement('div');
      row.className = 'mv-list-row';
      const mins = Math.floor(s.playingSeconds / 60);
      const secs = s.playingSeconds % 60;
      const singerNames = s.characterIds.map((cid) => charNameById[cid] || cid).join(', ');
      const releaseDateDisplay = s.releaseDate === '2022-12-31' ? 'At Launch' : s.releaseDate || '\u2014';
      row.innerHTML = `
        <span class="mv-title">${s.title}</span>
        <span>${mins}:${String(secs).padStart(2, '0')}</span>
        <span>${singerNames}</span>
        <span>${releaseDateDisplay}</span>
        <span>${s.releaseType || '\u2014'}</span>
        <span>${s.unlockCost ? `${s.unlockCost.quantity}x ${s.unlockCost.item}` : '\u2014'}</span>
        <span>${s.mvUrl ? `<a href="${s.mvUrl}" target="_blank" rel="noopener" class="mv-yt-link">Watch</a>` : '\u2014'}</span>
      `;
      list.appendChild(row);
    }
    main.appendChild(list);
  }

  renderSidebar();
  renderMain();
}

function openCardViewer() {
  const overlay = document.createElement('div');
  overlay.className = 'compare-page-overlay';
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  const header = document.createElement('div');
  header.className = 'compare-page-header';
  header.innerHTML = `<div class="board-editor-title">Card Viewer</div>`;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'compare-page-close';
  closeBtn.textContent = '\u2715 Back to Builder';
  closeBtn.onclick = () => {
    overlay.remove();
    document.body.style.overflow = '';
  };
  header.appendChild(closeBtn);
  overlay.appendChild(header);

  const layout = document.createElement('div');
  layout.className = 'cv-layout';
  overlay.appendChild(layout);

  const sidebar = document.createElement('div');
  sidebar.className = 'cv-sidebar';
  layout.appendChild(sidebar);

  const main = document.createElement('div');
  main.className = 'cv-main';
  layout.appendChild(main);

  const cv = CARD_VIEWER_STATE;
  const allCardData = DATA.members.map((card) => computeCardFilterData(card));

  function renderSidebar() {
    sidebar.innerHTML = '';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'cv-search-wrap';
    const searchInput = document.createElement('input');
    searchInput.placeholder = 'Search name or subtitle\u2026';
    searchInput.value = cv.search;
    searchInput.oninput = () => {
      cv.search = searchInput.value;
      renderMain();
    };
    searchWrap.appendChild(searchInput);
    sidebar.appendChild(searchWrap);

    const makeCheckboxGroup = (title, options, selectedSet, getKey, getLabel) => {
      const group = document.createElement('div');
      group.className = 'cv-filter-group';
      const label = document.createElement('div');
      label.className = 'cv-filter-group-label';
      label.textContent = title;
      group.appendChild(label);
      const row = document.createElement('div');
      row.className = 'cv-filter-chip-row';
      for (const opt of options) {
        const key = getKey(opt);
        const chip = document.createElement('label');
        chip.className = 'filter-checkbox';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = selectedSet.has(key);
        cb.onchange = () => {
          cb.checked ? selectedSet.add(key) : selectedSet.delete(key);
          renderMain();
        };
        chip.appendChild(cb);
        chip.appendChild(document.createTextNode(getLabel(opt)));
        row.appendChild(chip);
      }
      group.appendChild(row);
      sidebar.appendChild(group);
    };

    makeCheckboxGroup(
      'Type',
      ['CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_1', 'CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_2', 'CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_3'],
      cv.filters.types,
      (t) => t,
      (t) => attrLabel(t)
    );
    makeCheckboxGroup(
      'Rarity',
      [5, 4, 3],
      cv.filters.rarities,
      (r) => r,
      (r) => `${r}\u2605`
    );
    makeCheckboxGroup(
      'Main Stat',
      ['performance', 'technique', 'sense'],
      cv.filters.mainStats,
      (s) => s,
      (s) => s[0].toUpperCase() + s.slice(1)
    );
    const generations = [...new Set(DATA.members.map((m) => m.generation))].sort();
    makeCheckboxGroup(
      'Generation',
      generations,
      cv.filters.generations,
      (g) => g,
      (g) => genLabel(g) || g
    );

    const makeTriState = (title, currentValue, onChange) => {
      const group = document.createElement('div');
      group.className = 'cv-filter-group';
      const label = document.createElement('div');
      label.className = 'cv-filter-group-label';
      label.textContent = title;
      group.appendChild(label);
      const row = document.createElement('div');
      row.className = 'cv-tri-row';
      for (const opt of [
        { key: null, label: 'Any' },
        { key: true, label: 'Yes' },
        { key: false, label: 'No' },
      ]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cv-tri-btn' + (currentValue === opt.key ? ' cv-tri-btn-active' : '');
        btn.textContent = opt.label;
        btn.onclick = () => {
          onChange(opt.key);
          renderMain();
          renderSidebar();
        };
        row.appendChild(btn);
      }
      group.appendChild(row);
      sidebar.appendChild(group);
    };

    const makeRange = (title, unit, minVal, maxVal, onChangeMin, onChangeMax) => {
      const group = document.createElement('div');
      group.className = 'cv-filter-group';
      const label = document.createElement('div');
      label.className = 'cv-filter-group-label';
      label.textContent = title;
      group.appendChild(label);
      const row = document.createElement('div');
      row.className = 'cv-filter-range-row';
      const minInput = document.createElement('input');
      minInput.type = 'number';
      minInput.placeholder = 'min';
      minInput.value = minVal ?? '';
      minInput.onchange = () => {
        onChangeMin(minInput.value === '' ? null : Number(minInput.value));
        renderMain();
      };
      row.appendChild(minInput);
      row.appendChild(document.createTextNode('\u2013'));
      const maxInput = document.createElement('input');
      maxInput.type = 'number';
      maxInput.placeholder = 'max';
      maxInput.value = maxVal ?? '';
      maxInput.onchange = () => {
        onChangeMax(maxInput.value === '' ? null : Number(maxInput.value));
        renderMain();
      };
      row.appendChild(maxInput);
      if (unit) row.appendChild(document.createTextNode(unit));
      group.appendChild(row);
      sidebar.appendChild(group);
    };

    const BONUS_TYPE_OPTIONS = [
      'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_ALL_PARAMETER_UP_PERMIL_UP',
      'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_PERFORMANCE_UP_PERMIL_UP',
      'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_TECHNIQUE_UP_PERMIL_UP',
      'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_SENSE_UP_PERMIL_UP',
      'LivePassiveSkillEffectType_LIVE_PASSIVE_SKILL_EFFECT_TYPE_LIVE_ACTIVE_SKILL_EFFECT_UP_PERMIL_UP',
    ];
    const RECIPIENT_TYPE_OPTIONS = [
      'LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_ATTRIBUTE',
      'LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_CHARACTER_GROUPING',
      'LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_SELF',
    ];
    const RECIPIENT_TYPE_LABELS = {
      LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_ATTRIBUTE: 'PARAMETER',
      LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_CHARACTER_GROUPING: 'GENERATION',
      LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_SELF: 'SELF',
    };
    const recipientShortLabel = (t) => RECIPIENT_TYPE_LABELS[t] ?? t;

    const passiveHeader = document.createElement('div');
    passiveHeader.className = 'cv-section-header';
    passiveHeader.textContent = 'Passive Skill';
    sidebar.appendChild(passiveHeader);
    makeTriState('Has Condition', cv.filters.passiveHasCondition, (v) => (cv.filters.passiveHasCondition = v));
    makeCheckboxGroup('Recipient Type', RECIPIENT_TYPE_OPTIONS, cv.filters.passiveRecipientTypes, (t) => t, recipientShortLabel);
    makeCheckboxGroup('Bonus Type', BONUS_TYPE_OPTIONS, cv.filters.passiveBonusTypes, (t) => t, effectLabel);

    const specialHeader = document.createElement('div');
    specialHeader.className = 'cv-section-header';
    specialHeader.textContent = 'Special Skill';
    sidebar.appendChild(specialHeader);
    makeRange(
      'Duration',
      's',
      cv.filters.specialDurationMin,
      cv.filters.specialDurationMax,
      (v) => (cv.filters.specialDurationMin = v),
      (v) => (cv.filters.specialDurationMax = v)
    );
    makeTriState('Has Activation Rate Bonus', cv.filters.specialHasActivationRate, (v) => (cv.filters.specialHasActivationRate = v));
    makeTriState('Has Combo Condition', cv.filters.specialHasCombo, (v) => (cv.filters.specialHasCombo = v));
    makeTriState('Has Life Condition', cv.filters.specialHasLife, (v) => (cv.filters.specialHasLife = v));
    makeTriState('Has Type Condition', cv.filters.specialHasTypeCondition, (v) => (cv.filters.specialHasTypeCondition = v));
    makeTriState('Has Generation Condition', cv.filters.specialHasGenerationCondition, (v) => (cv.filters.specialHasGenerationCondition = v));

    const leaderHeader = document.createElement('div');
    leaderHeader.className = 'cv-section-header';
    leaderHeader.textContent = 'Outfit (Leader) Skill';
    sidebar.appendChild(leaderHeader);
    makeTriState('Has Condition', cv.filters.leaderHasCondition, (v) => (cv.filters.leaderHasCondition = v));
    makeCheckboxGroup('Bonus Type', BONUS_TYPE_OPTIONS, cv.filters.leaderBonusTypes, (t) => t, effectLabel);

    const activeHeader = document.createElement('div');
    activeHeader.className = 'cv-section-header';
    activeHeader.textContent = 'Active Skill';
    sidebar.appendChild(activeHeader);
    makeRange(
      'Duration',
      's',
      cv.filters.activeDurationMin,
      cv.filters.activeDurationMax,
      (v) => (cv.filters.activeDurationMin = v),
      (v) => (cv.filters.activeDurationMax = v)
    );
    makeRange(
      'Chance',
      '%',
      cv.filters.activeChanceMin,
      cv.filters.activeChanceMax,
      (v) => (cv.filters.activeChanceMin = v),
      (v) => (cv.filters.activeChanceMax = v)
    );
    makeRange(
      'Interval',
      's',
      cv.filters.activeIntervalMin,
      cv.filters.activeIntervalMax,
      (v) => (cv.filters.activeIntervalMin = v),
      (v) => (cv.filters.activeIntervalMax = v)
    );
    makeTriState('Has Combo Condition', cv.filters.activeHasCombo, (v) => (cv.filters.activeHasCombo = v));
    makeTriState('Has Life Condition', cv.filters.activeHasLife, (v) => (cv.filters.activeHasLife = v));

    const connectHeader = document.createElement('div');
    connectHeader.className = 'cv-section-header';
    connectHeader.textContent = 'Connect Effect';
    sidebar.appendChild(connectHeader);

    const patternGroup = document.createElement('div');
    patternGroup.className = 'cv-filter-group';
    const patternLabel = document.createElement('div');
    patternLabel.className = 'cv-filter-group-label';
    patternLabel.textContent = 'Pattern (click cells the connector must cover)';
    patternGroup.appendChild(patternLabel);

    const patternGrid = document.createElement('div');
    patternGrid.className = 'cv-pattern-grid';
    // Grid renders top-to-bottom in DOM order, but the game's convention is
    // +Y = up (same flip as buildPatternIcon), so iterate y from high to low.
    for (let y = 3; y >= -3; y--) {
      for (let x = -3; x <= 3; x++) {
        const key = `${x},${y}`;
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'cv-pattern-cell' + (x === 0 && y === 0 ? ' cv-pattern-cell-anchor' : '');
        if (cv.filters.connectPatternCells.has(key)) cell.classList.add('cv-pattern-cell-active');
        cell.onclick = () => {
          cv.filters.connectPatternCells.has(key) ? cv.filters.connectPatternCells.delete(key) : cv.filters.connectPatternCells.add(key);
          cell.classList.toggle('cv-pattern-cell-active');
          renderMain();
        };
        patternGrid.appendChild(cell);
      }
    }
    patternGroup.appendChild(patternGrid);
    const patternNote = document.createElement('div');
    patternNote.className = 'cv-filter-range-row';
    patternNote.style.marginTop = '6px';
    patternNote.textContent = 'Center = connector anchor';
    patternGroup.appendChild(patternNote);
    sidebar.appendChild(patternGroup);

    makeRange(
      'Bonus',
      '%',
      cv.filters.connectBonusMin,
      cv.filters.connectBonusMax,
      (v) => (cv.filters.connectBonusMin = v),
      (v) => (cv.filters.connectBonusMax = v)
    );

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'filter-clear-btn';
    clearBtn.textContent = 'Clear filters';
    clearBtn.onclick = () => {
      cv.filters.types.clear();
      cv.filters.rarities.clear();
      cv.filters.generations.clear();
      cv.filters.mainStats.clear();
      cv.filters.passiveHasCondition = null;
      cv.filters.passiveRecipientTypes.clear();
      cv.filters.passiveBonusTypes.clear();
      cv.filters.specialDurationMin = null;
      cv.filters.specialDurationMax = null;
      cv.filters.specialHasActivationRate = null;
      cv.filters.specialHasCombo = null;
      cv.filters.specialHasLife = null;
      cv.filters.specialHasTypeCondition = null;
      cv.filters.specialHasGenerationCondition = null;
      cv.filters.leaderHasCondition = null;
      cv.filters.leaderBonusTypes.clear();
      cv.filters.activeDurationMin = null;
      cv.filters.activeDurationMax = null;
      cv.filters.activeChanceMin = null;
      cv.filters.activeChanceMax = null;
      cv.filters.activeIntervalMin = null;
      cv.filters.activeIntervalMax = null;
      cv.filters.activeHasCombo = null;
      cv.filters.activeHasLife = null;
      cv.filters.connectPatternCells.clear();
      cv.filters.connectBonusMin = null;
      cv.filters.connectBonusMax = null;
      renderSidebar();
      renderMain();
    };
    sidebar.appendChild(clearBtn);
  }

  function renderMain() {
    main.innerHTML = '';

    const toolbar = document.createElement('div');
    toolbar.className = 'cv-toolbar';
    const countEl = document.createElement('div');
    countEl.className = 'cv-count';
    toolbar.appendChild(countEl);
    const viewToggle = document.createElement('div');
    viewToggle.className = 'cv-view-toggle';
    for (const v of ['card', 'list']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cv-view-btn' + (cv.view === v ? ' cv-view-btn-active' : '');
      btn.textContent = v === 'card' ? 'Card View' : 'List View';
      btn.onclick = () => {
        cv.view = v;
        renderMain();
      };
      viewToggle.appendChild(btn);
    }
    toolbar.appendChild(viewToggle);
    main.appendChild(toolbar);

    const q = cv.search.trim().toLowerCase();
    const filtered = allCardData.filter((d) => {
      if (!cardMatchesAllFilters(d, cv.filters)) return false;
      if (q && !(d.card.characterName.toLowerCase().includes(q) || d.card.cardSubtitle?.toLowerCase().includes(q))) return false;
      return true;
    });
    countEl.textContent = `${filtered.length} of ${allCardData.length} cards`;

    const resultsWrap = document.createElement('div');
    resultsWrap.className = cv.view === 'card' ? 'cv-card-grid' : 'cv-list';
    main.appendChild(resultsWrap);

    if (cv.view === 'card') {
      for (const d of filtered) resultsWrap.appendChild(renderCardViewerTile(d));
    } else {
      resultsWrap.appendChild(renderCardViewerListHeader());
      for (const d of filtered) resultsWrap.appendChild(renderCardViewerListRow(d));
    }
  }

  renderSidebar();
  renderMain();
}

function openCardDetailsPopup(d) {
  const card = d.card;
  const overlay = document.createElement('div');
  overlay.className = 'picker-overlay';
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });

  const box = document.createElement('div');
  box.className = 'picker-box cv-details-box';

  const maxLevel = maxLevelFor(card);
  const stats = resolveMemberStats(card, maxLevel, 0, DATA.cardPotentials);

  const condText = (condition) => (condition ? CONDITION_LABELS[condition.type]?.(condition) ?? 'Conditional' : 'Always active');
  const recipientText = (e) => {
    if (e.recipientType === 'LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_SELF') return 'Self';
    if (e.recipientType === 'LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_ATTRIBUTE')
      return `Up to ${e.recipientCount} ${attrLabel(e.recipientAttribute)} member${e.recipientCount === 1 ? '' : 's'}`;
    if (e.recipientType === 'LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_CHARACTER_GROUPING')
      return `Up to ${e.recipientCount} members from ${e.recipientGrouping}`;
    if (e.recipientType === 'LiveSkillEffectTargetType_LIVE_SKILL_EFFECT_TARGET_TYPE_ALL') return 'All members';
    return '\u2014';
  };

  const activeLvl1 = card.activeSkill?.['1'];
  const specialLvl1 = card.specialSkill?.['1'];

  box.innerHTML = `
    <div class="picker-search">
      <div class="cv-details-header">
        <img class="cv-details-portrait" src="images/cards/${card.cardId}.webp" alt="${card.characterName}" loading="lazy">
        <div>
          <div class="board-editor-title">${card.characterName}</div>
          <div class="board-editor-subtitle">${card.cardSubtitle || ''}</div>
          <div class="cv-tile-chips" style="justify-content:flex-start; margin-top:8px;">
            <span class="attr-chip ${attrClass(card.attributeType)}">${attrLabel(card.attributeType)}</span>
            <span class="gen-chip">${genLabel(card.generation) || ''}</span>
            <span class="rarity-badge">${rarityLabel(card.rarity)}</span>
          </div>
        </div>
      </div>
    </div>
    <div class="cv-details-body">
      <div class="cv-details-section">
        <div class="cv-section-header" style="margin-top:0; padding-top:0; border-top:none;">Parameters (Lv${maxLevel}, Bloom 0)</div>
        <div class="cv-details-stat-row"><span>PERF</span><b>${stats.performance}</b></div>
        <div class="cv-details-stat-row"><span>TECH</span><b>${stats.technique}</b></div>
        <div class="cv-details-stat-row"><span>SENSE</span><b>${stats.sense}</b></div>
      </div>

      <div class="cv-details-section">
        <div class="cv-section-header">Outfit (Leader) Skill</div>
        <div class="cv-details-note">Condition: ${condText(card.leaderSkill?.condition)}</div>
        ${(card.leaderSkill?.effects || []).map((e) => `<div class="cv-details-effect">${effectLabel(e.type)} <b>+${Number(e.value) / 10}%</b></div>`).join('') || '<div class="cv-details-note">No effect data</div>'}
      </div>

      <div class="cv-details-section">
        <div class="cv-section-header">Passive Skill</div>
        <div class="cv-details-note">Condition: ${condText(d.passive.hasCondition ? card.passiveSkill?.['1']?.condition : null)}</div>
        ${d.passive.effects.map((e) => `<div class="cv-details-effect">${effectLabel(e.type)} <b>+${e.valuePermil / 10}%</b> \u2192 ${recipientText(e)}</div>`).join('') || '<div class="cv-details-note">No effect data</div>'}
      </div>

      <div class="cv-details-section">
        <div class="cv-section-header">Active Skill</div>
        ${
          activeLvl1
            ? `
          ${activeLvl1.activationCondition ? `<div class="cv-details-note">Only fires with: ${condText(activeLvl1.activationCondition)}</div>` : ''}
          <div class="cv-details-note">Cooldown: ${activeLvl1.coolTimeMs / 1000}s &middot; Activation: ${activeLvl1.activationProbabilityPermil / 10}% &middot; Duration: ${activeLvl1.effectDurationMs / 1000}s</div>
          ${(activeLvl1.effects || []).map((e) => `<div class="cv-details-effect">${effectLabel(e.type)} <b>+${Number(e.value) / 10}%</b></div>`).join('')}
          ${activeLvl1.enhancedCondition ? `<div class="cv-details-note" style="margin-top:6px;">Enhanced if: ${condText(activeLvl1.enhancedCondition)}</div>` : ''}
          ${(activeLvl1.enhancedEffects || []).map((e) => `<div class="cv-details-effect">${effectLabel(e.type)} <b>+${Number(e.value) / 10}%</b> (enhanced)</div>`).join('')}
        `
            : '<div class="cv-details-note">No active skill</div>'
        }
      </div>

      <div class="cv-details-section">
        <div class="cv-section-header">Special Skill</div>
        ${
          specialLvl1
            ? `
          <div class="cv-details-note">Duration: ${specialLvl1.effectDurationMs / 1000}s</div>
          ${(specialLvl1.effects || []).map((e) => `<div class="cv-details-effect">${effectLabel(e.type)} <b>+${Number(e.value) / 10}%</b></div>`).join('')}
          ${(specialLvl1.additionalEffects || []).map((e) => `<div class="cv-details-effect">${effectLabel(e.type)} <b>+${Number(e.value) / 10}%</b>${specialLvl1.effects?.[0]?.type === e.type ? ' (replaces the above when the condition is met)' : ''}</div>`).join('')}
          ${specialLvl1.additionalCondition ? `<div class="cv-details-note" style="margin-top:6px;">Condition: ${condText(specialLvl1.additionalCondition)}</div>` : ''}
        `
            : '<div class="cv-details-note">No special skill</div>'
        }
      </div>

      <div class="cv-details-section">
        <div class="cv-section-header">Connect Effect</div>
        ${
          d.connect.isEligible
            ? `
          <div class="cv-details-connect-row">
            ${buildPatternIcon(DATA.cardConnectInfo[card.cardId].pattern, d.connect.area === 'leader' ? '--attr-cute' : '--attr-pure')}
            <div class="cv-details-note">Bonus: <b>+${d.connect.boostPercent}%</b> &middot; Area: ${d.connect.area}</div>
          </div>
        `
            : '<div class="cv-details-note">Not connect-eligible</div>'
        }
      </div>
    </div>
    <div class="picker-close">CLOSE</div>
  `;
  box.querySelector('.picker-close').onclick = () => overlay.remove();

  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

function renderCardViewerTile(d) {
  const card = d.card;
  const tile = document.createElement('div');
  tile.className = 'cv-tile cv-tile-clickable';
  tile.innerHTML = `
    <img class="cv-tile-portrait" src="images/cards/${card.cardId}.webp" alt="${card.characterName}" loading="lazy">
    <div class="cv-tile-name">${card.characterName}</div>
    <div class="cv-tile-sub">${card.cardSubtitle || ''}</div>
    <div class="cv-tile-chips">
      <span class="attr-chip ${attrClass(card.attributeType)}">${attrLabel(card.attributeType)}</span>
      <span class="gen-chip">${genLabel(card.generation) || ''}</span>
      <span class="rarity-badge">${rarityLabel(card.rarity)}</span>
    </div>
    <div class="cv-tile-stat">Main: ${d.mainStat[0].toUpperCase() + d.mainStat.slice(1)}</div>
  `;
  tile.onclick = () => openCardDetailsPopup(d);
  return tile;
}

function renderCardViewerListHeader() {
  const row = document.createElement('div');
  row.className = 'cv-list-row cv-list-header';
  row.innerHTML = `<span>Character</span><span>Type</span><span>Gen</span><span>Rarity</span><span>Main Stat</span>`;
  return row;
}

function renderCardViewerListRow(d) {
  const card = d.card;
  const row = document.createElement('div');
  row.className = 'cv-list-row cv-tile-clickable';
  row.innerHTML = `
    <span class="cv-list-name">${card.characterName} <span class="cv-list-sub">${card.cardSubtitle || ''}</span></span>
    <span class="attr-chip ${attrClass(card.attributeType)}">${attrLabel(card.attributeType)}</span>
    <span>${genLabel(card.generation) || ''}</span>
    <span class="rarity-badge">${rarityLabel(card.rarity)}</span>
    <span>${d.mainStat[0].toUpperCase() + d.mainStat.slice(1)}</span>
  `;
  row.onclick = () => openCardDetailsPopup(d);
  return row;
}

async function main() {
  // A #import=<data> transfer link (see js/dataTransfer.js) asks to save its
  // data before anything else; not awaited so the site still loads behind it.
  handleImportLink();
  window.addEventListener('hashchange', handleImportLink);
  await loadData();
  await loadRosterBoards();
  setupSiteNav();
  initWhatsNew(document.getElementById('whats-new-btn'));
  renderSelectionRow();
  const startRoute = parseRoute(location.hash);
  setTab(startRoute?.page === 'builder' && startRoute.tab ? startRoute.tab : state.activeTab, { updateHash: false });
  recompute();
  // Every page has its own address: #materials, #faq-<id>, #builder/challenge, ...
  window.addEventListener('hashchange', route);
  route();

  document.getElementById('presets-btn').addEventListener('click', openPresetsPanel);
  const syncTeamBtn = document.getElementById('sync-team-btn');
  syncTeamBtn.title = 'Replaces the leader\u2019s Red board and every unit member\u2019s Blue board with what the Holomem Boards page has (one-way). Saved presets are not changed.';
  syncTeamBtn.addEventListener('click', async () => {
    syncTeamBtn.disabled = true;
    const original = syncTeamBtn.textContent;
    try {
      const { synced, total, missing } = await syncTeamFromTracker();
      syncTeamBtn.textContent = total ? `Synced ${synced}/${total}` : 'No team yet';
      if (missing.length) syncTeamBtn.title = `Not on the Holomem Boards page: ${missing.join(', ')}`;
    } catch (err) {
      syncTeamBtn.textContent = 'Sync failed';
      syncTeamBtn.title = String(err?.message || err);
    }
    setTimeout(() => {
      syncTeamBtn.textContent = original;
      syncTeamBtn.disabled = false;
    }, 2500);
  });

  // Re-render when crossing the mobile breakpoint (resize, orientation change,
  // or devtools responsive mode) so the layout mode always matches viewport width.
  window.matchMedia(MOBILE_BREAKPOINT).addEventListener('change', () => {
    renderSelectionRow();
    recompute();
  });
}

main().catch((err) => {
  coverageRowEl.innerHTML = `<div class="empty-state">Failed to load data: ${err.message}</div>`;
  console.error(err);
});

// Exposed for headless smoke-testing only (see /tmp/smoke_test.mjs) - harmless
// in production since this file is the page's root module and nothing else
// imports it.
export { state, DATA, recompute, renderSelectionRow, computeFullResult };
