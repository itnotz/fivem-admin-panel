Country flags used by the player profile's Account & Connections card.

Sourced from flag-icons (https://github.com/lipis/flag-icons), MIT licensed,
4x3 aspect. Vendored rather than loaded from a CDN so the Content-Security
Policy can stay `img-src 'self'` and the panel keeps working on networks that
block CDN domains.

Served on demand as static files, so only the flags actually displayed are
ever fetched. Refresh with:

  npm i --no-save flag-icons
  cp node_modules/flag-icons/flags/4x3/*.svg client/public/flags/
