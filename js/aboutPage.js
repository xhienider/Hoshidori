/**
 * About and Credits pages (Help menu; #about, #credits). Plain content pages in the same shell as
 * the FAQ: a full page below the site menu with a "Back to Builder" button. Text is the site
 * owner's (xhienider), edited lightly - change it here.
 */
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function openContentPage(className, title, subtitle, bodyHtml) {
  const overlay = el('div', `compare-page-overlay content-page ${className}`);
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  const close = () => {
    overlay.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
  };
  document.addEventListener('keydown', onKey);

  const header = el('div', 'compare-page-header');
  const titleWrap = el('div');
  titleWrap.appendChild(el('div', 'board-editor-title', title));
  if (subtitle) titleWrap.appendChild(el('div', 'board-editor-subtitle', subtitle));
  header.appendChild(titleWrap);
  const closeBtn = el('button', 'compare-page-close', '✕ Back to Builder');
  closeBtn.type = 'button';
  closeBtn.onclick = close;
  header.appendChild(closeBtn);
  overlay.appendChild(header);

  const body = el('div', 'content-body');
  body.innerHTML = bodyHtml; // site-authored text below
  overlay.appendChild(body);
  return overlay;
}

const HOLODORI_BEST = '<a href="https://holodori.best" target="_blank" rel="noopener noreferrer">holodori.best</a>';

export function openAboutPage() {
  return openContentPage(
    'about-page',
    'About Hoshidori',
    'Who made this site, and what it’s for.',
    `
    <p class="content-lead">Hi, I’m <b>xhienider</b>.</p>
    <p>Hoshidori has been a passion project of mine since the start of Holodori, built to help fellow
    Hoshiyomis. It has grown up a lot since then, and I feel it’s now mature enough to let more
    players try it out.</p>

    <h2>What it’s for</h2>
    <p>Hoshidori is for casual players who want an easy place to:</p>
    <ul>
      <li><b>Tweak their teams</b> — try cards, levels, Blooms and boards and see what changes.</li>
      <li><b>Improve skill coverage on a song</b> — see where skills overlap, where there are gaps,
      and how your special skills line up with the song.</li>
      <li><b>Plan for event points</b> — your event bonus, points per live and how far your Live
      Boosts will take you.</li>
      <li><b>Look things up</b> — a reference point for game knowledge: cards, songs, boards and the
      <a href="#faq">Player FAQ</a>.</li>
    </ul>

    <h2>What it isn’t</h2>
    <p>Hoshidori is not an optimisation tool. ${HOLODORI_BEST} is doing a stellar job at that, and this
    site wants to complement it rather than compete. I’ve always believed that more tools help.</p>

    <p class="content-signoff">I hope everyone will continue to support the game, and I wish you all your
    beloved oshi on your first pulls. <b>Otsudori!</b></p>

    <p class="content-note">Hoshidori is an unofficial, fan-made site. It isn’t affiliated with
    hololive or the Holodori developers. See the <a href="#credits">Credits</a> for the people who made
    it possible.</p>
    `
  );
}

export function openCreditsPage() {
  return openContentPage(
    'credits-page',
    'Credits',
    'Thank you to everyone who made Hoshidori possible.',
    `
    <ul class="credits-list">
      <li>
        <div class="credits-name">The ${HOLODORI_BEST} team</div>
        <div class="credits-why">For providing the essential tools that let this site exist at all.</div>
      </li>
      <li>
        <div class="credits-name">Fellow Hoshiyomis</div>
        <div class="credits-why">For helping me improve this site into what it is now.</div>
      </li>
      <li>
        <div class="credits-name">hololive and the Holodori developers</div>
        <div class="credits-why">Of course, for making this awesome game.</div>
      </li>
    </ul>
    <p class="content-note">Made by <b>xhienider</b>. <a href="#about">About Hoshidori</a></p>
    `
  );
}
