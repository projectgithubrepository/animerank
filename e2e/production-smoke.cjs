const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  try {
    await page.goto('https://animerank.vercel.app', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByText('Explore os animes').waitFor({ timeout: 60000 });
    await page.locator('.anime-card').first().waitFor({ timeout: 60000 });
    const firstCard = page.locator('.anime-card').first();
    const title = await firstCard.locator('h3').innerText();
    const voteButton = firstCard.getByRole('button', { name: /Votar/ });
    await voteButton.click();
    await page.getByRole('status').waitFor({ timeout: 30000 });
    await page.getByRole('tab', { name: /Ranking/ }).click();
    await page.getByText('Ranking da comunidade').waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.anime-card').first().waitFor({ timeout: 60000 });
    const alreadyVoted = page.getByRole('button', { name: 'Voto enviado' }).first();
    await alreadyVoted.waitFor({ timeout: 30000 });
    if (failures.length) throw new Error('Browser errors: ' + failures.join('; '));
    console.log(JSON.stringify({ status: 'PASS', viewport: '390x844', votedAnime: title, duplicateVoteBlocked: true, rankingLoaded: true }));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
