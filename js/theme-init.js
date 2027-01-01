// Run before paint; storage may be disabled in private browsing.
try {
  if (localStorage.getItem('yuli-theme') === 'dark') document.documentElement.dataset.theme = 'dark';
} catch { /* Default to the light theme. */ }
