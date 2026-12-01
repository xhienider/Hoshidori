/**
 * Card Roster page (Roster menu -> "Card Roster", #my-cards; 2026-12-01). The player ticks the
 * cards they own and types in each one's level and Bloom. Saved in this browser
 * (js/cardRoster.js); the Team Builder's card picker reads it for its "Cards I own" filter and
 * fills an owned card's level / Bloom when it's picked.
 *
 * ctx (from app.js): { members, cardsById, rarityNumber, rarityLabel, attrLabel, attrClass,
 *   genLabel, onChange(roster) }. DOM only - the record logic lives in js/cardRoster.js.
 */
import { readRoster, writeRoster, setOwned, setCardStats, rosterCounts, maxLevelOf, MAX_BLOOM } from './cardRoster.js';

const TYPES = [
  'CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_2', // Pure
  'CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_3', // Happy
  'CardAttributeType_CARD_ATTRIBUTE_TYPE_ATTRIBUTE_1', // Cute
];

// Filters are kept for the session (like the pickers').
const filters = { search: '', show: 'all', rarities: new Set(), types: new Set(), generation: '' };

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

export function openCardRosterPage(ctx) {
  const { members, cardsById, rarityNumber, rarityLabel, attrLabel, attrClass, genLabel } = ctx;
  const roster = readRoster(cardsById);
  let status = '';
  let removeArmed = false;

  const overlay = el('div', 'compare-page-overlay roster-page');
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  const header = el('div', 'compare-page-header');
  const titleWrap = el('div');
  titleWrap.appendChild(el('div', 'board-editor-title', 'Card Roster'));
  titleWrap.appendChild(
    el(
      'div',
      'board-editor-subtitle',
      'Tick the cards you own and enter each one’s level and Bloom as they are in the game. In the Team Builder, the card picker can show only your cards ("Cards I own"), and picking one of them fills in its level and Bloom. Saved in this browser.'
    )
  );
  header.appendChild(titleWrap);
  const closeBtn = el('button', 'compare-page-close', '✕ Back to Builder');
  closeBtn.type = 'button';
  closeBtn.onclick = () => {
    overlay.remove();
    document.body.style.overflow = '';
  };
  header.appendChild(closeBtn);
  overlay.appendChild(header);

  const toolbar = el('div', 'roster-toolbar');
  const summaryEl = el('div', 'roster-summary');
  const listEl = el('div', 'roster-list');
  overlay.append(toolbar, summaryEl, listEl);

  // Holomems in id order (≈ generation order), each holomem's cards highest rarity first.
  const holomemOrder = [...new Set(members.map((c) => c.characterId))].sort();
  const cardsOf = new Map(holomemOrder.map((id) => [id, []]));
  for (const c of members) cardsOf.get(c.characterId).push(c);
  for (const list of cardsOf.values()) list.sort((a, b) => rarityNumber(b.rarity) - rarityNumber(a.rarity) || Number(a.order || 0) - Number(b.order || 0));
  const generations = [...new Set(members.map((c) => c.generation).filter(Boolean))];

  const save = () => {
    status = writeRoster(roster) ? '' : 'Could not save - browser storage is unavailable. Use Backup & Transfer to keep your data.';
    ctx.onChange?.(roster);
  };

  const matches = (c) => {
    const q = filters.search.trim().toLowerCase();
    if (q && !c.characterName?.toLowerCase().includes(q) && !c.cardSubtitle?.toLowerCase().includes(q)) return false;
    const owned = !!roster.cards[c.cardId];
    if (filters.show === 'owned' && !owned) return false;
    if (filters.show === 'missing' && owned) return false;
    if (filters.rarities.size && !filters.rarities.has(rarityNumber(c.rarity))) return false;
    if (filters.types.size && !filters.types.has(c.attributeType)) return false;
    if (filters.generation && c.generation !== filters.generation) return false;
    return true;
  };
  const shownCards = () => members.filter(matches);

  // ---------------- toolbar ----------------
  function renderToolbar() {
    toolbar.innerHTML = '';
    const search = el('input', 'mini-input roster-search');
    search.type = 'text';
    search.placeholder = 'Search holomem or card…';
    search.value = filters.search;
    search.oninput = () => {
      filters.search = search.value;
      renderList();
    };
    toolbar.appendChild(search);

    const seg = el('div', 'roster-seg');
    for (const [key, label] of [
      ['all', 'All'],
      ['owned', 'Owned'],
      ['missing', 'Not owned'],
    ]) {
      const b = el('button', 'gy-tab-btn' + (filters.show === key ? ' active' : ''), label);
      b.type = 'button';
      b.onclick = () => {
        filters.show = key;
        renderToolbar();
        renderList();
      };
      seg.appendChild(b);
    }
    toolbar.appendChild(seg);

    const chips = (labelText, values, set, labelOf, classOf) => {
      const g = el('div', 'filter-group');
      g.appendChild(el('span', 'filter-group-label', labelText));
      for (const v of values) {
        const chip = el('label', 'filter-checkbox' + (classOf ? ' ' + classOf(v) : ''));
        const cb = el('input');
        cb.type = 'checkbox';
        cb.checked = set.has(v);
        cb.onchange = () => {
          cb.checked ? set.add(v) : set.delete(v);
          renderList();
        };
        chip.append(cb, document.createTextNode(labelOf(v)));
        g.appendChild(chip);
      }
      toolbar.appendChild(g);
    };
    chips('Rarity', [5, 4, 3], filters.rarities, (r) => `${r}★`);
    chips('Type', TYPES, filters.types, attrLabel, attrClass);

    const gen = el('select', 'mini-input roster-gen');
    gen.appendChild(new Option('All generations', ''));
    for (const g of generations) gen.appendChild(new Option(g, g));
    gen.value = filters.generation;
    gen.onchange = () => {
      filters.generation = gen.value;
      renderList();
    };
    toolbar.appendChild(gen);

    const clear = el('button', 'filter-clear-btn', 'Clear filters');
    clear.type = 'button';
    clear.onclick = () => {
      Object.assign(filters, { search: '', show: 'all', generation: '' });
      filters.rarities.clear();
      filters.types.clear();
      renderToolbar();
      renderList();
    };
    toolbar.appendChild(clear);
  }

  // ---------------- summary + bulk ----------------
  function renderSummary() {
    summaryEl.innerHTML = '';
    const counts = rosterCounts(roster, members, (c) => rarityNumber(c.rarity));
    const parts = [5, 4, 3].filter((r) => counts.byRarity[r]).map((r) => `${r}★ ${counts.byRarity[r].owned}/${counts.byRarity[r].total}`);
    summaryEl.appendChild(el('span', 'roster-summary-text', `You own ${counts.owned} of ${counts.total} cards · ${parts.join(' · ')}`));

    const shown = shownCards();
    const toOwn = shown.filter((c) => !roster.cards[c.cardId]);
    const toRemove = shown.filter((c) => roster.cards[c.cardId]);
    const ownAll = el('button', 'presets-btn', `Own all ${toOwn.length} shown`);
    ownAll.type = 'button';
    ownAll.disabled = !toOwn.length;
    ownAll.title = 'Ticks every card in the list below (Lv1, Bloom 0) - filter first, e.g. by rarity.';
    ownAll.onclick = () => {
      for (const c of toOwn) setOwned(roster, c, true);
      save();
      renderList();
    };
    const removeAll = el('button', 'presets-btn' + (removeArmed ? ' mat-danger' : ''), removeArmed ? `Click again to remove ${toRemove.length}` : `Remove all ${toRemove.length} shown`);
    removeAll.type = 'button';
    removeAll.disabled = !toRemove.length;
    removeAll.title = 'Unticks every card in the list below (their level and Bloom are forgotten).';
    removeAll.onclick = () => {
      if (!removeArmed) {
        removeArmed = true;
        renderSummary();
        return;
      }
      removeArmed = false;
      for (const c of toRemove) setOwned(roster, c, false);
      save();
      renderList();
    };
    summaryEl.append(ownAll, removeAll);
    if (status) summaryEl.appendChild(el('div', 'estimate-note', status));
  }

  // ---------------- list ----------------
  function renderTile(c) {
    const entry = roster.cards[c.cardId];
    const tile = el('div', 'roster-tile' + (entry ? ' owned' : ''));
    tile.title = entry ? 'Click to mark as not owned' : 'Click to mark as owned';

    const img = el('img', 'roster-tile-img');
    img.src = `images/cards/${c.cardId}.webp`;
    img.alt = '';
    img.loading = 'lazy';
    tile.appendChild(img);

    const info = el('div', 'roster-tile-info');
    const name = el('div', 'roster-tile-name');
    name.textContent = c.cardSubtitle || c.characterName;
    info.appendChild(name);
    const meta = el('div', 'roster-tile-meta');
    const rb = el('span', 'rarity-badge', rarityLabel(c.rarity));
    const chip = el('span', 'attr-chip ' + attrClass(c.attributeType), attrLabel(c.attributeType));
    meta.append(rb, chip);
    info.appendChild(meta);

    if (entry) {
      const stats = el('div', 'roster-tile-stats');
      const num = (label, value, min, max, key) => {
        const wrap = el('label', 'roster-stat');
        wrap.appendChild(el('span', null, label));
        const input = el('input', 'mini-input');
        input.type = 'number';
        input.min = String(min);
        input.max = String(max);
        input.value = String(value);
        input.onclick = (e) => e.stopPropagation();
        input.onchange = () => {
          setCardStats(roster, c, { [key]: input.value });
          input.value = String(roster.cards[c.cardId][key]);
          save();
        };
        wrap.onclick = (e) => e.stopPropagation();
        wrap.appendChild(input);
        return wrap;
      };
      stats.append(num('Lv', entry.level, 1, maxLevelOf(c), 'level'), num('Bloom', entry.bloom, 0, MAX_BLOOM, 'bloom'));
      info.appendChild(stats);
    }
    tile.appendChild(info);

    const tick = el('span', 'roster-tick', entry ? '✓' : '+');
    tile.appendChild(tick);

    tile.onclick = () => {
      setOwned(roster, c, !entry);
      save();
      tile.replaceWith(renderTile(c));
      refreshCounts();
    };
    return tile;
  }

  const headCounts = new Map(); // characterId -> count element
  function refreshCounts() {
    for (const [id, countEl] of headCounts) {
      const all = cardsOf.get(id);
      countEl.textContent = `${all.filter((c) => roster.cards[c.cardId]).length}/${all.length} owned`;
    }
    removeArmed = false;
    renderSummary();
  }

  function renderList() {
    removeArmed = false;
    listEl.innerHTML = '';
    headCounts.clear();
    let any = false;
    for (const id of holomemOrder) {
      const cards = cardsOf.get(id).filter(matches);
      if (!cards.length) continue;
      any = true;
      const group = el('div', 'roster-group');
      const head = el('div', 'roster-group-head');
      const first = cardsOf.get(id)[0];
      head.appendChild(el('span', 'roster-group-name', first.characterName));
      const gen = genLabel(first.generation);
      if (gen) head.appendChild(el('span', 'gen-chip', gen));
      const countEl = el('span', 'roster-group-count');
      headCounts.set(id, countEl);
      head.appendChild(countEl);
      group.appendChild(head);
      const grid = el('div', 'roster-grid');
      for (const c of cards) grid.appendChild(renderTile(c));
      group.appendChild(grid);
      listEl.appendChild(group);
    }
    if (!any) listEl.appendChild(el('div', 'empty-state', 'No cards match these filters.'));
    refreshCounts();
  }

  renderToolbar();
  renderList();
}
