// Shared Playwright loader for every tool in this folder.
// Uses the project's own devDependency (npm install) and Playwright's bundled
// Chromium (npx playwright install chromium). Override with env vars:
//   BROWSER_CHANNEL=msedge   use an installed Edge/Chrome channel instead
//   BROWSER_PATH=/path/to/chrome   use a specific browser executable
//   HEADED=1                 show the browser window
const { chromium } = require('playwright');
function launchOptions(extra) {
  const opts = { headless: !process.env.HEADED, ...(extra || {}) };
  if (process.env.BROWSER_CHANNEL) opts.channel = process.env.BROWSER_CHANNEL;
  if (process.env.BROWSER_PATH) opts.executablePath = process.env.BROWSER_PATH;
  return opts;
}
module.exports = { chromium, launchOptions };
