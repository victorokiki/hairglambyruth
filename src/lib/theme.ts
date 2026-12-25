// White and dark mode. A visitor's choice is saved in their browser; until they choose, the site
// follows their device.

const STORAGE_KEY = 'theme';
const BAR_COLORS = { light: '#ffffff', dark: '#0e0d0c' };

function applyTheme(theme: 'light' | 'dark') {
  document.documentElement.dataset.theme = theme;
  // The colour of the browser's own bar on phones.
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', BAR_COLORS[theme]);
  });
}

export function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Private browsing can block saving. The switch still works until the page is left.
  }
}

// Runs before the page shows, so it never flashes the wrong theme.
export const themeScript = `(function(){var t;try{t=localStorage.getItem('${STORAGE_KEY}')}catch(e){}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute('content',t==='dark'?'${BAR_COLORS.dark}':'${BAR_COLORS.light}')})})()`;
