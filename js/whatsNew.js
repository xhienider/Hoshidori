/**
 * "What's New" - the orange button at the top right of the menu and its pop-up changelog.
 *
 * Content: data/changelog.json = { version, entries: [{ id, date: 'YYYY-MM-DD', title, items: [html] }] },
 * newest first. Items are site-authored HTML (bold, links such as <a href="#boards">) inserted as-is,
 * like the FAQ's answers. To announce an update, add an entry at the TOP with a new unique id - the
 * button then shows a dot for everyone who hasn't opened the list since.
 *
 * Seen state: localStorage[SEEN_KEY] = id of the newest entry the player has seen.
 */
const SEEN_KEY = 'hoshidori_whats_new_seen';

let changelogPromise = null;
function loadChangelog() {
  if (!changelogPromise) {
    changelogPromise = fetch('data/changelog.json')
      .then((r) => {
        if (!r.ok) throw new Error(`changelog.json: HTTP ${r.status}`);
        return r.json();
      })
      .then((j) => (Array.isArray(j?.entries) ? j.entries : []));
    changelogPromise.catch(() => (changelogPromise = null));
  }
  return changelogPromise;
}

function readSeen() {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}
function markSeen(id) {
  try {
    localStorage.setItem(SEEN_KEY, id);
  } catch {
    /* the dot just comes back next visit */
  }
}

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

const dateFmt = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** Shows the dot on the button when the newest entry hasn't been seen yet. */
export async function initWhatsNew(button) {
  if (!button) return;
  try {
    const entries = await loadChangelog();
    const newest = entries[0]?.id;
    const dot = button.querySelector('.whats-new-dot');
    if (dot) dot.hidden = !newest || readSeen() === newest;
  } catch {
    /* no changelog - the button still opens and says so */
  }
}

export function openWhatsNew() {
  const overlay = el('div', 'picker-overlay whats-new-overlay');
  const box = el('div', 'picker-box whats-new-box');
  const header = el('div', 'picker-search');
  header.appendChild(el('div', 'board-editor-title', 'What’s New'));
  header.appendChild(el('div', 'board-editor-subtitle', 'The latest changes to Hoshidori, newest first.'));
  const body = el('div', 'whats-new-body');
  body.appendChild(el('div', 'empty-state', 'Loading…'));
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

  loadChangelog()
    .then((entries) => {
      if (!overlay.isConnected) return;
      body.innerHTML = '';
      if (!entries.length) {
        body.appendChild(el('div', 'empty-state', 'Nothing here yet.'));
        return;
      }
      const seen = readSeen();
      let reachedSeen = !seen; // with no record, nothing is marked "new"
      for (const entry of entries) {
        if (entry.id === seen) reachedSeen = true;
        const item = el('section', 'whats-new-entry');
        const head = el('div', 'whats-new-head');
        head.appendChild(el('span', 'whats-new-date', dateFmt(entry.date)));
        if (seen && !reachedSeen) head.appendChild(el('span', 'whats-new-badge', 'New'));
        item.appendChild(head);
        item.appendChild(el('div', 'whats-new-title', entry.title || ''));
        const ul = el('ul', 'whats-new-items');
        for (const html of entry.items || []) {
          const li = el('li');
          li.innerHTML = html; // site-authored content (data/changelog.json)
          ul.appendChild(li);
        }
        item.appendChild(ul);
        body.appendChild(item);
      }
      // Internal links (#boards, #compare, ...) close the pop-up; the menu's router opens the page.
      body.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (a) close();
      });
      markSeen(entries[0].id);
      const dot = document.querySelector('#whats-new-btn .whats-new-dot');
      if (dot) dot.hidden = true;
    })
    .catch((err) => {
      if (!overlay.isConnected) return;
      body.innerHTML = '';
      body.appendChild(el('div', 'empty-state', `Couldn’t load the list of changes (${err.message}).`));
    });
}
