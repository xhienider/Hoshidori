/**
 * "How to Use" - the button next to What's New (and Help menu item, #how-to-use): a pop-up guide for
 * new players, in the order they'd use the site. Text is the site owner's outline, written up for
 * players - edit it here. Reuses the What's New pop-up's look (.whats-new-* classes).
 * Internal links (#boards, #compare, #builder/<tab>, ...) close the pop-up; the menu's router opens them.
 */
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

const GUIDE_HTML = `
  <section class="whats-new-entry">
    <div class="whats-new-title">1. Build your team</div>
    <ol class="howto-steps">
      <li><b>Pick a team.</b> In the <a href="#builder/unit">Team Builder</a>, choose a leader and five
      members, and set each card's level and Bloom as they are in the game. To change the order,
      drag a member onto another slot (on a phone, press and hold first) or use the arrows.</li>
      <li><b>Optional: enter your cards once.</b> On the <a href="#my-cards">Card Roster</a> (Roster menu), tick
      the cards you own and their level and Bloom. The card picker can then show only your cards
      (<b>Cards I own</b>), and picking one fills in its level and Bloom for you.</li>
      <li><b>Match the boards with the game.</b> Press <b>Board</b> on each card and unlock the same
      nodes you have in-game: Red for the leader, Blue for the members.</li>
      <li><b>Just starting? Use Manual for the Holomem Board Bonus.</b> In the <b>Unit</b> tab, set
      Overall Power's Green Bonus and Score Bonus's Holomem Board Bonus to <b>Manual</b>. For Green,
      press <b>Calculate Green Bonus</b> and enter the Holomem Board Bonus from the game's Unit Score
      details; for Yellow, type in the % the game shows for your song.</li>
      <li><b>Save it as a preset.</b> Press <b>Presets</b> → <b>Save current team</b>, so you can load
      it again any time.</li>
    </ol>
  </section>

  <section class="whats-new-entry">
    <div class="whats-new-title">2. See what your team can do</div>
    <p class="howto-text">Pick a song in the <b>song bar</b> (and its difficulty), then look through the
    tabs under your team. Change a card or a board and every tab updates.</p>
    <ul class="whats-new-items">
      <li><a href="#builder/unit"><b>Unit</b></a> — your Unit Score, Overall Power and Score Bonus for that song.</li>
      <li><a href="#builder/coverage"><b>Skill Coverage</b></a> — second by second, which skills are on, where
      there are gaps, and how your special skills line up with the song.</li>
      <li><a href="#builder/events"><b>Events</b></a> — how good the team is at earning event points.</li>
      <li><a href="#builder/challenge"><b>Challenge Live</b></a> — which Stages the team can clear, and with which song.</li>
      <li><a href="#builder/ranking"><b>Song Ranking</b></a> — which song, on which difficulty, gives your leader
      the highest score for song rankings.</li>
    </ul>
  </section>

  <section class="whats-new-entry">
    <div class="whats-new-title">3. Make more teams and compare them</div>
    <p class="howto-text">Build and save more teams, then open <a href="#compare"><b>Compare</b></a>: put your
    current team or any preset on each side and see the difference on every tab. Switch presets quickly
    from the <b>Presets ▾</b> button in the bar that appears when you scroll down.</p>
  </section>

  <section class="whats-new-entry">
    <div class="whats-new-title">4. For regular players: Holomem Boards</div>
    <p class="howto-text">In <a href="#boards"><b>Holomem Boards</b></a> (Roster menu) you can enter every
    holomem's boards exactly as they are in the game. It takes a while, but then:</p>
    <ul class="whats-new-items">
      <li>Green and Yellow are calculated for you — switch Manual to <b>Holomem Boards</b> in the Unit tab.</li>
      <li><b>Sync Red/Blue from Holomem Boards</b> (above the tabs) copies the boards into your team, so
      teams are quicker to set up and compare.</li>
      <li>You also see the materials you've spent and what you still need.</li>
    </ul>
  </section>

  <section class="whats-new-entry">
    <div class="whats-new-title">5. Look things up</div>
    <p class="howto-text">The <b>Library</b> menu has reference tools: <a href="#cards">Cards</a>,
    <a href="#songs">Songs</a>, the <a href="#cost-calc">Level Cost Calc</a> and the
    <a href="#faq">Player FAQ</a> with answers to most questions.</p>
    <p class="howto-text">Everything you enter is saved in your browser. To move it to another device, use
    <a href="#backup">Backup &amp; Transfer</a> in the Help menu.</p>
  </section>
`;

export function openHowToUse() {
  if (document.querySelector('.howto-overlay')) return;
  const overlay = el('div', 'picker-overlay whats-new-overlay howto-overlay');
  const box = el('div', 'picker-box whats-new-box');
  const header = el('div', 'picker-search');
  header.appendChild(el('div', 'board-editor-title', 'How to Use Hoshidori'));
  header.appendChild(el('div', 'board-editor-subtitle', 'A quick tour, in the order most players use the site.'));
  const body = el('div', 'whats-new-body');
  body.innerHTML = GUIDE_HTML;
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
  body.addEventListener('click', (e) => {
    if (e.target.closest('a[href^="#"]')) close();
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
}
