// Backup & Transfer (2026-11-29).
//
// Everything a player saves (unit presets, Board Manager boards, Materials
// Tracker, Rank Calc, Event Points / Challenge Live settings, sort choices) lives
// in this browser's localStorage under keys starting with "hoshidori_". Browser
// storage belongs to one site address, so moving the site from
// xhienider.github.io/Hoshidori to hoshidori.gg starts everyone empty. This
// module lets players:
//   - download every hoshidori_* key as one backup file, and restore it;
//   - copy their data to hoshidori.gg in one click: the old site opens
//     https://hoshidori.gg/#import=<data>. The part after "#" is never sent to
//     any server; the new site reads it, asks before saving, then reloads.
// It is a COPY - the site you copy from keeps its data.
//
// The SAME file ships on both branches (`main` = hoshidori.gg, `old` = GitHub
// Pages); the only difference in behaviour is isNewSite().
//
// Restoring / importing:
//   - unit presets ("hoshidori_presets", an array) are MERGED: incoming presets
//     are added after the ones already here, exact duplicates skipped;
//   - every other key is REPLACED by the incoming value;
//   - keys the backup doesn't contain are left alone.
// Only "hoshidori_" keys with string values are ever written. Every reader in
// the app already parses its key defensively (try/catch, shape checks).

export const NEW_SITE_ORIGIN = 'https://hoshidori.gg';
export const NEW_SITE_HOSTS = ['hoshidori.gg', 'www.hoshidori.gg'];
export const KEY_PREFIX = 'hoshidori_';
export const BACKUP_FORMAT = 'hoshidori-backup';
export const BACKUP_VERSION = 1;
export const PRESETS_KEY = 'hoshidori_presets';
const HASH_PREFIX = '#import=';
// Browsers accept far longer URLs, but past this a backup file is the safer route.
export const MAX_LINK_LENGTH = 1_500_000;

/** True on hoshidori.gg itself (the "Copy to hoshidori.gg" button is hidden there). */
export function isNewSite(hostname = location.hostname) {
  return NEW_SITE_HOSTS.includes(hostname);
}

// ---------------------------------------------------------------------------
// Pure helpers (no DOM; storage passed in so they can be tested in Node)
// ---------------------------------------------------------------------------

/** Every hoshidori_* key in `storage` as { key: rawString }. */
export function readAllData(storage) {
  const data = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && key.startsWith(KEY_PREFIX)) data[key] = storage.getItem(key);
  }
  return data;
}

export function buildBackup(storage, now = new Date(), from = '') {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), from, data: readAllData(storage) };
}

/** Validates a parsed backup object; returns its { key: string } data or throws. */
export function backupData(backup) {
  if (!backup || typeof backup !== 'object' || backup.format !== BACKUP_FORMAT) {
    throw new Error('This isn’t a Hoshidori backup.');
  }
  if (typeof backup.version !== 'number' || backup.version > BACKUP_VERSION) {
    throw new Error('This backup was made by a newer version of Hoshidori.');
  }
  const out = {};
  for (const [key, value] of Object.entries(backup.data || {})) {
    if (key.startsWith(KEY_PREFIX) && typeof value === 'string') out[key] = value;
  }
  if (!Object.keys(out).length) throw new Error('This backup has no saved data in it.');
  return out;
}

function parseJson(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function countKeys(obj) {
  return obj && typeof obj === 'object' ? Object.keys(obj).length : 0;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Human-readable lines describing what `data` holds (for dialogs). */
export function summarizeData(data) {
  const lines = [];
  const rest = { ...data };
  const take = (key) => {
    const raw = rest[key];
    delete rest[key];
    return raw === undefined ? undefined : parseJson(raw);
  };

  const presets = take(PRESETS_KEY);
  if (Array.isArray(presets) && presets.length) lines.push(plural(presets.length, 'unit preset'));
  const gy = take('hoshidori_gy_boards_v1');
  if (countKeys(gy?.boards)) lines.push(`Board Manager: Green/Yellow boards for ${plural(countKeys(gy.boards), 'holomem')}`);
  const materials = take('hoshidori_materials_v1');
  if (countKeys(materials?.boards) || countKeys(materials?.held)) {
    lines.push(`Materials Tracker: ${plural(countKeys(materials.boards), 'holomem')}${countKeys(materials.held) ? ', held items' : ''}`);
  }
  const cards = take('hoshidori_cards_v1'); // Card Roster (2026-12-01)
  if (countKeys(cards?.cards)) lines.push(`Card Roster: ${plural(countKeys(cards.cards), 'card')} owned`);
  const rank = take('hoshidori_rank_v1');
  if (countKeys(rank?.chars)) lines.push(`Holomem Rank Calc: ${plural(countKeys(rank.chars), 'holomem')}`);
  const settings = [];
  if (take('hoshidori_event_v1') !== undefined) settings.push('Event Points');
  if (take('hoshidori_challenge_v1') !== undefined) settings.push('Challenge Live');
  if (settings.length) lines.push(`${settings.join(' and ')} settings`);
  const other = Object.keys(rest).length;
  if (other) lines.push(`${plural(other, 'other saved setting')} (list sorting etc.)`);
  return lines;
}

function presetIdentity(p) {
  return JSON.stringify(p);
}

/**
 * Writes `data` into `storage` (presets merged, everything else replaced).
 * Returns { written, presetsAdded, presetsSkipped }. Throws if storage refuses
 * (full/disabled) - nothing is half-written for the key that failed.
 */
export function applyData(storage, data) {
  let written = 0;
  let presetsAdded = 0;
  let presetsSkipped = 0;
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith(KEY_PREFIX) || typeof value !== 'string') continue;
    let toWrite = value;
    if (key === PRESETS_KEY) {
      const incoming = parseJson(value);
      if (!Array.isArray(incoming)) continue;
      const existing = parseJson(storage.getItem(PRESETS_KEY));
      const base = Array.isArray(existing) ? existing : [];
      const seen = new Set(base.map(presetIdentity));
      const merged = [...base];
      for (const p of incoming) {
        if (!p || typeof p !== 'object') continue;
        const id = presetIdentity(p);
        if (seen.has(id)) {
          presetsSkipped++;
          continue;
        }
        seen.add(id);
        merged.push(p);
        presetsAdded++;
      }
      toWrite = JSON.stringify(merged);
    }
    storage.setItem(key, toWrite);
    written++;
  }
  return { written, presetsAdded, presetsSkipped };
}

// --- link encoding: JSON -> UTF-8 -> deflate-raw (when available) -> base64url.
// Prefix "z" = compressed, "j" = plain JSON (browsers without CompressionStream).

function bytesToBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes, stream) {
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(buf);
}

export async function encodeBackup(backup) {
  const bytes = new TextEncoder().encode(JSON.stringify(backup));
  if (typeof CompressionStream === 'function') {
    return 'z' + bytesToBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')));
  }
  return 'j' + bytesToBase64Url(bytes);
}

export async function decodeBackup(payload) {
  const kind = payload[0];
  let bytes = base64UrlToBytes(payload.slice(1));
  if (kind === 'z') {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('This browser can’t read transfer links. Use a backup file instead.');
    }
    bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  } else if (kind !== 'j') {
    throw new Error('This transfer link is damaged.');
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, onClick, extraClass = '') {
  const b = el('button', `board-btn dt-btn ${extraClass}`.trim(), label);
  b.type = 'button';
  b.onclick = onClick;
  return b;
}

function summaryList(data) {
  const lines = summarizeData(data);
  const ul = el('ul', 'dt-summary');
  if (!lines.length) ul.appendChild(el('li', 'dt-empty', 'Nothing saved yet.'));
  for (const line of lines) ul.appendChild(el('li', '', line));
  return ul;
}

/** Overlay shell in the site's usual picker style; returns { overlay, body, close }. */
function openShell(title, subtitle) {
  const overlay = el('div', 'picker-overlay dt-overlay');
  const box = el('div', 'picker-box dt-box');
  const header = el('div', 'picker-search');
  header.appendChild(el('div', 'board-editor-title', title));
  if (subtitle) header.appendChild(el('div', 'board-editor-subtitle', subtitle));
  const body = el('div', 'dt-body');
  const closeBar = el('div', 'picker-close', 'CLOSE');
  box.append(header, body, closeBar);
  overlay.appendChild(box);
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  closeBar.onclick = close;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
  return { overlay, body, close, closeBar };
}

/** Shared "are you sure?" view for restoring a file and importing a link. */
function renderConfirm(body, { data, sourceLabel, onConfirm, onCancel }) {
  body.innerHTML = '';
  body.appendChild(el('div', 'dt-section-title', sourceLabel));
  body.appendChild(summaryList(data));

  const here = readAllData(localStorage);
  const note = el('div', 'dt-note');
  note.textContent = Object.keys(here).length
    ? 'This browser already has Hoshidori data. Unit presets will be ADDED to the ones here; Board Manager, Materials, Rank Calc and settings will be REPLACED by the incoming ones.'
    : 'Nothing is saved on this site yet, so everything above will be added.';
  body.appendChild(note);

  const status = el('div', 'dt-status');
  const actions = el('div', 'dt-actions');
  const yes = button('Save to this browser', () => {
    try {
      const result = applyData(localStorage, data);
      status.textContent = `Saved${result.presetsAdded ? ` (${plural(result.presetsAdded, 'preset')} added)` : ''}. Reloading…`;
      onConfirm(result);
    } catch (err) {
      status.textContent = `Could not save: ${err?.message || err}. Your browser storage may be full or disabled.`;
    }
  }, 'dt-primary');
  const no = button('Cancel', onCancel);
  actions.append(yes, no);
  body.append(actions, status);
}

function downloadBackup() {
  const backup = buildBackup(localStorage, new Date(), location.host);
  const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' });
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hoshidori-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function linkTarget() {
  return isNewSite() ? `${location.origin}${location.pathname}` : `${NEW_SITE_ORIGIN}/`;
}

/** Main dialog: Tools -> "Backup & Transfer". */
export function openDataTransfer() {
  if (document.querySelector('.dt-overlay')) return;
  const { body, close } = openShell(
    'Backup & Transfer',
    'Everything Hoshidori saves stays in this browser only. Back it up to a file, restore it, or copy it to another site or device.',
  );

  function renderMain() {
    body.innerHTML = '';
    const data = readAllData(localStorage);
    const hasData = summarizeData(data).length > 0;

    body.appendChild(el('div', 'dt-section-title', 'Saved in this browser'));
    body.appendChild(summaryList(data));

    if (!isNewSite()) {
      const move = el('div', 'dt-callout');
      move.appendChild(el('div', 'dt-section-title', 'Copy to hoshidori.gg'));
      move.appendChild(
        el('div', 'dt-note', 'Hoshidori’s new home is hoshidori.gg. This opens it in a new tab with your data ready to save there. Nothing on this site changes.'),
      );
      const moveStatus = el('div', 'dt-status');
      const moveBtn = button('Copy my data to hoshidori.gg', async () => {
        moveBtn.disabled = true;
        try {
          const url = `${NEW_SITE_ORIGIN}/${HASH_PREFIX}${await encodeBackup(buildBackup(localStorage, new Date(), location.host))}`;
          if (url.length > MAX_LINK_LENGTH) {
            moveStatus.textContent = 'Too much data for a link. Download a backup file here, then use "Restore from file" on hoshidori.gg.';
            return;
          }
          // Not 'noopener' in the features string: that makes window.open
          // return null even on success, hiding a blocked popup.
          const win = window.open(url, '_blank');
          if (win) win.opener = null;
          moveStatus.textContent = !win
            ? 'Your browser blocked the new tab. Use "Copy transfer link" below and paste it into the address bar.'
            : 'Opened hoshidori.gg in a new tab — confirm there to save.';
        } catch (err) {
          moveStatus.textContent = `Could not build the link: ${err?.message || err}`;
        } finally {
          moveBtn.disabled = !hasData;
        }
      }, 'dt-primary');
      moveBtn.disabled = !hasData;
      move.append(el('div', 'dt-actions'), moveStatus);
      move.querySelector('.dt-actions').appendChild(moveBtn);
      body.appendChild(move);
    }

    body.appendChild(el('div', 'dt-section-title', 'Backup file'));
    const fileStatus = el('div', 'dt-status');
    const input = el('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    input.onchange = async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      try {
        const data = backupData(JSON.parse(await file.text()));
        renderConfirm(body, {
          data,
          sourceLabel: `From ${file.name}`,
          onConfirm: () => setTimeout(() => location.reload(), 600),
          onCancel: renderMain,
        });
      } catch (err) {
        fileStatus.textContent = `${file.name}: ${err instanceof SyntaxError ? 'not a valid backup file.' : err.message}`;
      }
    };
    const fileActions = el('div', 'dt-actions');
    const dl = button('Download backup', downloadBackup);
    dl.disabled = !hasData;
    fileActions.append(dl, button('Restore from file…', () => input.click()), input);
    body.append(fileActions, fileStatus);

    body.appendChild(el('div', 'dt-section-title', 'Transfer link'));
    body.appendChild(
      el('div', 'dt-note', `A link that carries your data${isNewSite() ? ' — open it in another browser or device to copy it there' : ' to hoshidori.gg'}. Anyone who opens it can see your saved teams, so only send it to yourself.`),
    );
    const linkStatus = el('div', 'dt-status');
    const linkActions = el('div', 'dt-actions');
    const copyBtn = button('Copy transfer link', async () => {
      try {
        const url = `${linkTarget()}${HASH_PREFIX}${await encodeBackup(buildBackup(localStorage, new Date(), location.host))}`;
        if (url.length > MAX_LINK_LENGTH) {
          linkStatus.textContent = 'Too much data for a link — use a backup file instead.';
          return;
        }
        await navigator.clipboard.writeText(url);
        linkStatus.textContent = `Copied (${Math.ceil(url.length / 1024)} KB). Paste it into the address bar where you want the data.`;
      } catch (err) {
        linkStatus.textContent = `Could not copy: ${err?.message || err}`;
      }
    });
    copyBtn.disabled = !hasData;
    linkActions.appendChild(copyBtn);
    body.append(linkActions, linkStatus);
  }

  renderMain();
  return close;
}

function clearImportHash() {
  history.replaceState(null, '', `${location.pathname}${location.search}`);
}

/**
 * Runs at startup and on hashchange: if the address ends in #import=<data>,
 * decode it and ask before saving. Saving reloads the page (without the hash)
 * so every part of the app reads the new data; cancelling just drops the hash.
 */
export async function handleImportLink() {
  if (!location.hash.startsWith(HASH_PREFIX)) return;
  const payload = location.hash.slice(HASH_PREFIX.length);
  document.querySelector('.dt-overlay')?.remove();
  const { body, close, closeBar } = openShell(
    'Copy data into this site',
    'A Hoshidori transfer link was opened. Check what it contains, then save it to this browser.',
  );
  const cancel = () => {
    clearImportHash();
    close();
  };
  closeBar.onclick = cancel;
  try {
    const backup = await decodeBackup(payload);
    const data = backupData(backup);
    const from = typeof backup.from === 'string' && backup.from ? ` from ${backup.from}` : '';
    const when = Date.parse(backup.exportedAt);
    const whenText = Number.isFinite(when) ? `, ${new Date(when).toLocaleString()}` : '';
    renderConfirm(body, {
      data,
      sourceLabel: `Data${from}${whenText}`,
      onConfirm: () => setTimeout(() => location.replace(`${location.pathname}${location.search}`), 600),
      onCancel: cancel,
    });
  } catch (err) {
    body.innerHTML = '';
    body.appendChild(el('div', 'dt-note', `This transfer link can’t be read: ${err?.message || err}. Nothing was changed.`));
    const actions = el('div', 'dt-actions');
    actions.appendChild(button('OK', cancel));
    body.appendChild(actions);
  }
}
