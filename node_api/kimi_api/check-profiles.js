import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const profiles = ['Default', 'Profile 1', 'Profile 2', 'Profile 3', 'Profile 4', 'Profile 5', 'Profile 14'];
const basePath = path.join(process.env.HOME, 'Library/Application Support/Google/Chrome');

async function checkProfile(profileName) {
  const profilePath = path.join(basePath, profileName);
  if (!fs.existsSync(profilePath)) return null;

  try {
    const browser = await chromium.launchPersistentContext(profilePath, { headless: true, args: ['--no-sandbox'] });
    const page = browser.pages()[0] || await browser.newPage();
    await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 15000 });
    await page.waitForTimeout(3000);

    const kimiAuth = await browser.cookies('https://www.kimi.com')
      .then(cookies => cookies.find(c => c.name === 'kimi-auth'));

    let testApi = false;
    if (kimiAuth) {
      testApi = await page.evaluate(async () => {
        try {
          const r = await fetch('https://www.kimi.com/api/user?t=' + Date.now());
          return r.ok;
        } catch { return false; }
      });
    }

    await browser.close();
    return { profile: profileName, hasAuth: !!kimiAuth, apiValid: testApi };
  } catch (e) {
    return { profile: profileName, hasAuth: false, error: e.message };
  }
}

const results = await Promise.all(profiles.map(p => checkProfile(p)));
console.log('Results:');
for (const r of results) {
  if (r.error) console.log(`${r.profile}: Error - ${r.error}`);
  else console.log(`${r.profile}: kimi-auth=${r.hasAuth}, api=${r.apiValid}`);
}

const valid = results.find(r => r.apiValid);
if (valid) {
  console.log(`\n✅ Valid profile found: ${valid.profile}`);
} else {
  console.log('\n❌ No profile with valid kimi-auth found');
  console.log('You need to login to Kimi in one of these profiles');
}