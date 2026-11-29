// "We've moved" notice - OLD SITE ONLY (branch `old`, GitHub Pages).
//
// Hoshidori moved to https://hoshidori.gg on 29 Nov 2026. This old address is
// frozen (no new features). This module adds:
//   - a banner at the top of every page: "Hoshidori has moved to hoshidori.gg"
//     with "Move my data to hoshidori.gg" and "How to move" buttons;
//   - a "How to move" pop-up with step-by-step instructions, opened
//     automatically once per browser (remembered under MOVED_SEEN_KEY - on
//     purpose NOT a hoshidori_* key, so it isn't copied to the new site).
// The copy itself reuses js/dataTransfer.js (the same #import= link as
// Tools -> Backup & Transfer -> "Copy my data to hoshidori.gg").
// Never shown on hoshidori.gg itself (isNewSite()), in case this file is ever
// copied to `main` by mistake.

import { NEW_SITE_ORIGIN, MAX_LINK_LENGTH, isNewSite, readAllData, summarizeData, buildBackup, encodeBackup, openDataTransfer } from './dataTransfer.js';

const MOVED_SEEN_KEY = 'hd_moved_notice_seen';
const IMPORT_PREFIX = '#import='; // same as HASH_PREFIX in js/dataTransfer.js

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** The old site's page can be wider than a phone screen (its top buttons overflow), which makes
 *  the browser's layout wider than what's on screen. Keep the notice within the visible screen. */
function fitToScreen(node) {
  const vv = window.visualViewport;
  if (vv && window.innerWidth > vv.width + 1) {
    node.style.width = `${Math.round(vv.width)}px`;
    node.style.right = 'auto';
  }
}

function hasSavedData() {
  try {
    return summarizeData(readAllData(localStorage)).length > 0;
  } catch {
    return false;
  }
}

/** Opens hoshidori.gg in a new tab with this browser's data ready to save there.
 *  Returns a short message for the player. With nothing saved, just opens the site. */
async function moveToNewSite() {
  if (!hasSavedData()) {
    const win = window.open(`${NEW_SITE_ORIGIN}/`, '_blank');
    if (win) win.opener = null;
    return win ? 'Opened hoshidori.gg in a new tab. Nothing was saved in this browser, so there was nothing to copy.' : `Your browser blocked the new tab — go to ${NEW_SITE_ORIGIN.replace('https://', '')} yourself.`;
  }
  const url = `${NEW_SITE_ORIGIN}/${IMPORT_PREFIX}${await encodeBackup(buildBackup(localStorage, new Date(), location.host))}`;
  if (url.length > MAX_LINK_LENGTH) {
    return 'Too much data for a link. Use "Backup & Transfer" below: Download backup here, then "Restore from file" on hoshidori.gg.';
  }
  // Not 'noopener' in the features string: that makes window.open return null even on success.
  const win = window.open(url, '_blank');
  if (win) win.opener = null;
  return win
    ? 'Opened hoshidori.gg in a new tab — check the list there and press "Save to this browser".'
    : 'Your browser blocked the new tab. Use "Backup & Transfer" below and its "Copy transfer link" instead.';
}

function moveButton(statusEl, label = 'Move my data to hoshidori.gg') {
  const btn = el('button', 'moved-btn moved-primary', label);
  btn.type = 'button';
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      statusEl.textContent = await moveToNewSite();
    } catch (err) {
      statusEl.textContent = `Could not build the link: ${err?.message || err}`;
    } finally {
      btn.disabled = false;
    }
  };
  return btn;
}

/** The "How to move" pop-up. */
export function openMoveGuide() {
  if (document.querySelector('.moved-overlay')) return;
  try {
    localStorage.setItem(MOVED_SEEN_KEY, '1');
  } catch {
    /* shown again next visit - fine */
  }
  const overlay = el('div', 'picker-overlay moved-overlay');
  const box = el('div', 'picker-box moved-box');
  const header = el('div', 'picker-search');
  header.appendChild(el('div', 'board-editor-title', 'Hoshidori has moved to hoshidori.gg'));
  header.appendChild(
    el('div', 'board-editor-subtitle', 'This old address won’t get new features or updates. Here’s how to bring your presets and boards with you.')
  );
  const body = el('div', 'moved-body');
  const closeBar = el('div', 'picker-close', 'CLOSE');
  box.append(header, body, closeBar);
  overlay.appendChild(box);
  fitToScreen(overlay);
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

  const saved = hasSavedData();
  body.innerHTML = `
    <ol class="moved-steps">
      <li><b>Press “Move my data to hoshidori.gg”</b> below. hoshidori.gg opens in a new tab with your
      presets, boards and settings ready to save.</li>
      <li><b>On hoshidori.gg, check the list and press “Save to this browser”.</b> That’s it — your teams
      are there.</li>
      <li><b>Bookmark <a href="${NEW_SITE_ORIGIN}/" target="_blank" rel="noopener">hoshidori.gg</a></b> and use it
      from now on.</li>
    </ol>
    ${saved ? '' : '<p class="moved-note moved-empty">Nothing is saved in this browser yet, so you can simply go to hoshidori.gg.</p>'}
  `;
  const status = el('div', 'moved-status');
  const actions = el('div', 'moved-actions');
  actions.appendChild(moveButton(status, saved ? 'Move my data to hoshidori.gg' : 'Go to hoshidori.gg'));
  body.append(actions, status);

  const tips = el('div', 'moved-tips');
  tips.innerHTML = `
    <div class="moved-tips-title">Good to know</div>
    <ul>
      <li><b>Your data stays here too.</b> Moving makes a copy; nothing on this old site is deleted.</li>
      <li><b>Used Hoshidori on more than one device or browser?</b> Data is saved per browser, so open this
      old site on each one and move it from there as well. Extra presets are added to the ones already
      on hoshidori.gg.</li>
      <li><b>Moving again later</b> adds your presets again (exact duplicates are skipped) but
      <b>replaces</b> your boards and other settings on hoshidori.gg with this site’s copy — so move
      once, then keep working on hoshidori.gg.</li>
      <li><b>New tab blocked, or lots of data?</b> Use <b>Backup &amp; Transfer</b>: “Copy transfer link”
      and paste it into the address bar, or “Download backup” here and “Restore from file…” on hoshidori.gg
      (Help menu → Backup &amp; Transfer).</li>
    </ul>
    <div class="moved-tips-title">What’s waiting on hoshidori.gg</div>
    <p class="moved-note">A new menu on every page, the Team Builder’s tabs (Unit, Skill Coverage, Events,
    Challenge Live, Song Ranking) right under your team, a rebuilt Compare, and one Holomem Boards page
    for all your boards and materials. Press <b>What’s New</b> there for the full list.</p>
  `;
  body.appendChild(tips);
  const more = el('div', 'moved-actions');
  const bt = el('button', 'moved-btn', 'Backup & Transfer…');
  bt.type = 'button';
  bt.onclick = () => {
    close();
    openDataTransfer();
  };
  more.appendChild(bt);
  body.appendChild(more);

  document.body.appendChild(overlay);
}

/** Adds the banner (and opens the guide once per browser). Call at startup. */
export function showMovedNotice() {
  if (isNewSite() || document.querySelector('.moved-banner')) return;
  const banner = el('div', 'moved-banner');
  banner.setAttribute('role', 'region');
  banner.setAttribute('aria-label', 'Hoshidori has moved');
  const inner = el('div', 'moved-banner-inner');
  const text = el('div', 'moved-banner-text');
  text.innerHTML = `<b>Hoshidori has moved to <a href="${NEW_SITE_ORIGIN}/" target="_blank" rel="noopener">hoshidori.gg</a></b><span> — this old address won’t get new features or updates.</span>`;
  const status = el('div', 'moved-banner-status');
  const actions = el('div', 'moved-banner-actions');
  const how = el('button', 'moved-btn', 'How to move');
  how.type = 'button';
  how.onclick = openMoveGuide;
  actions.append(moveButton(status, hasSavedData() ? 'Move my data to hoshidori.gg' : 'Go to hoshidori.gg'), how);
  inner.append(text, actions);
  banner.append(inner, status);
  document.body.insertBefore(banner, document.body.firstChild);
  fitToScreen(banner);

  let seen = false;
  try {
    seen = localStorage.getItem(MOVED_SEEN_KEY) === '1';
  } catch {
    seen = false;
  }
  // Don't cover a transfer-link confirmation that's being shown on this page.
  if (!seen && !location.hash.startsWith(IMPORT_PREFIX)) openMoveGuide();
}
