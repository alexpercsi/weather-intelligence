// Applies the dark class before first paint so dark-mode users never see a white flash.
// Loaded as a plain external script (not inline) so the Content-Security-Policy needs no hash.
// Reads the same localStorage key as src/store/preferences.ts (PREFERENCES_STORAGE_KEY).
(function () {
  try {
    var mode = 'system';
    var raw = window.localStorage.getItem('wi:prefs');
    if (raw) {
      var parsed = JSON.parse(raw);
      var stored = parsed && parsed.state && parsed.state.themeMode;
      if (stored === 'light' || stored === 'dark' || stored === 'system') mode = stored;
    }
    var dark =
      mode === 'dark' ||
      (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    if (dark) root.classList.add('dark');
    else root.classList.remove('dark');
    root.style.colorScheme = dark ? 'dark' : 'light';
  } catch {
    // Storage unavailable or corrupted: fall back to the light defaults; React fixes it up later.
  }
})();
