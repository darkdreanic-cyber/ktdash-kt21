// For `--before` of pages.mjs and targets.mjs, on settings.html and app/index.html#<edition>/settings only: a page without the offline worker, so that
// it does not count saved pictures while the tool looks. What it then leaves out is not checked: README.md, "Settings counts pictures".
// Deleted and not set to undefined: the site asks `'serviceWorker' in navigator`, and would then break on both builds alike, which looks like two equal pages.
delete Navigator.prototype.serviceWorker;
