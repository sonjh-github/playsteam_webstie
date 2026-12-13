// Old GET-form submissions may contain credentials. Never keep them in the address bar.
if (location.search || location.hash) history.replaceState(null, '', location.pathname);
// Cross-site Pages previews cannot share the production HttpOnly session.
if (location.hostname === 'sonjh-github.github.io') location.replace('https://playsteam.org/admin');
