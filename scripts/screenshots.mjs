// Screenshots via puppeteer installed in ~/workspace/phase1-web-foundations/tools
import puppeteer from '/home/hatch/workspace/phase1-web-foundations/tools/node_modules/puppeteer/lib/puppeteer/puppeteer.js';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:4187';
const OUT = new URL('../evidence/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function shot(name, path, { width = 1440, height = 1000, login = null, waitText = null } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, isMobile: width < 600, hasTouch: width < 600 });
  if (login) {
    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.type('#auth-email', login.email);
    await page.type('#auth-password', login.password);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);
    await new Promise((r) => setTimeout(r, 1200));
  }
  await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle2', timeout: 60000 });
  if (waitText) await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 30000 }, waitText).catch(() => {});
  await new Promise((r) => setTimeout(r, 1600));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.screenshot({ path: `${OUT}${name}.png` });
  console.log(`${name}: ${path} @${width}px overflow=${overflow}px title="${await page.title()}"`);
  await page.close();
}

await shot('home-desktop', '/', { waitText: 'Chase the sunset' });
await shot('home-mobile', '/', { width: 390, height: 844, waitText: 'Chase the sunset' });
await shot('packages-desktop', '/packages', { waitText: 'Find your next journey' });
await shot('packages-mobile', '/packages', { width: 390, height: 844, waitText: 'Find your next journey' });
await shot('detail-desktop', '/packages/hunza-highlights-expedition', { waitText: 'Book this tour' });
await shot('destination-desktop', '/destinations/santorini', { waitText: 'Santorini' });
await shot('dashboard-desktop', '/dashboard', { login: { email: 'demo@solara.demo', password: 'Demo@123' }, waitText: 'Booking history' });
await shot('admin-desktop', '/admin', { login: { email: 'admin@solara.demo', password: 'Admin@123' }, waitText: 'control room' });
await shot('admin-mobile', '/admin', { width: 390, height: 844, login: { email: 'admin@solara.demo', password: 'Admin@123' }, waitText: 'control room' });

await browser.close();
console.log('done');
