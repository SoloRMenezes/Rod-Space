(() => {
  'use strict';
  const root = document.documentElement;
  const storageKey = 'rodspace.arcade.theme';
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let preference = 'system';
  try { preference = localStorage.getItem(storageKey) || localStorage.getItem('td_theme_v3') || 'system'; } catch {}
  const resolve = value => value === 'system' ? (media.matches ? 'dark' : 'light') : value;
  function setTheme(value, persist = true) {
    preference = ['light', 'dark', 'system'].includes(value) ? value : 'system';
    const theme = resolve(preference);
    root.dataset.partyTheme = theme;
    root.classList.toggle('rod-light', theme === 'light');
    root.style.colorScheme = theme;
    if (document.body) document.body.dataset.theme = theme;
    const button = document.getElementById('party-theme-toggle');
    if (button) {
      const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      button.setAttribute('aria-label', label);
      button.title = label;
      button.innerHTML = theme === 'dark'
        ? '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>'
        : '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z"/></svg>';
    }
    if (persist) { try { localStorage.setItem(storageKey, preference); } catch {} }
  }
  function renumberDecks() {
    document.querySelectorAll('.category-grid,.theme-grid').forEach(grid => {
      let number = 0;
      [...grid.children].forEach(deck => {
        if (deck.hasAttribute('data-mature-deck') && !matureDecksVisible()) return;
        const label = deck.querySelector('.deck-number');
        if (label) label.textContent = String(++number).padStart(2, '0');
      });
    });
  }
  function matureDecksVisible() { return root.dataset.matureDecks === 'visible'; }
  window.PartyPreferences = { setTheme, matureDecksVisible };
  setTheme(preference, false);
  media.addEventListener('change', () => { if (preference === 'system') setTheme('system', false); });
  window.addEventListener('storage', event => {
    if (event.key === storageKey) setTheme(event.newValue || 'system', false);
  });
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.createElement('button');
    button.id = 'party-theme-toggle';
    button.type = 'button';
    button.addEventListener('click', () => setTheme(resolve(preference) === 'dark' ? 'light' : 'dark'));
    document.body.append(button);
    const back = document.createElement('button');
    back.id = 'party-return';
    back.type = 'button';
    back.textContent = 'R';
    let returnTimer;
    function resetReturn() {
      back.setAttribute('aria-pressed', 'false');
      back.setAttribute('aria-label', 'Click twice within 3 seconds to return to Rod Space');
      back.title = 'Click twice within 3 seconds to return to Rod Space';
    }
    resetReturn();
    back.addEventListener('keydown', event => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    });
    back.addEventListener('click', () => {
      if (back.getAttribute('aria-pressed') === 'true') {
        clearTimeout(returnTimer);
        location.assign(new URL('./', location.href).href);
        return;
      }
      back.setAttribute('aria-pressed', 'true');
      back.setAttribute('aria-label', 'Click again to return to Rod Space');
      back.title = 'Click again to return to Rod Space';
      returnTimer = setTimeout(resetReturn, 3000);
    });
    window.addEventListener('pagehide', () => { clearTimeout(returnTimer); resetReturn(); });
    document.body.append(back);
    setTheme(preference, false);
    renumberDecks();
    let taps = 0;
    let previousTap = 0;
    document.querySelectorAll('[data-deck-unlock]').forEach(title => {
      title.addEventListener('click', () => {
        const now = performance.now();
        taps = now - previousTap < 700 ? taps + 1 : 1;
        previousTap = now;
        if (taps === 5) {
          root.dataset.matureDecks = 'visible';
          taps = 0;
          renumberDecks();
        }
      });
    });
  });
})();
