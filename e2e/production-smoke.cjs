const { chromium } = require('playwright');

(async () => {
  const baseURL = process.env.BASE_URL || 'https://animerank.vercel.app';
  const readinessDeadline = Date.now() + 8 * 60 * 1000;
  let ready = false;
  while (Date.now() < readinessDeadline) {
    try {
      const response = await fetch(`${baseURL}/api/votes?season=2026-fall`, { headers: { Accept: 'application/json' } });
      const type = response.headers.get('content-type') || '';
      if (response.ok && type.includes('application/json')) {
        const payload = await response.json();
        if (Array.isArray(payload.votes)) { ready = true; break; }
      }
    } catch (_) {}
    await new Promise(resolve => setTimeout(resolve, 10000));
  }
  if (!ready) throw new Error('O deploy de produção não publicou a API de votos em até 8 minutos.');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  try {
    await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByText('Explore os animes').waitFor({ timeout: 60000 });
    await page.locator('.anime-card').first().waitFor({ timeout: 60000 });
    const firstCard = page.locator('.anime-card').first();
    const title = await firstCard.locator('h3').innerText();
    const voteButton = firstCard.getByRole('button', { name: /Votar/ });
    const season = await voteButton.getAttribute('data-season');
    const animeId = await voteButton.getAttribute('data-anime-id');
    if (!season || !animeId) throw new Error('A UI não expôs os dados de temporada/anime para validar o voto.');
    await voteButton.click();
    await page.getByRole('status').waitFor({ timeout: 30000 });
    await page.getByRole('tab', { name: /Ranking/ }).click();
    await page.getByText('Ranking da comunidade').waitFor();
    const rankedVote = page.locator('.anime-card').filter({ has: page.locator('h3', { hasText: title }) }).first();
    await rankedVote.locator('.vote-pill').waitFor({ timeout: 30000 });
    const duplicate = await page.evaluate(async ({ season, animeId, title }) => {
      const response = await fetch('/api/votes', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ season, animeId, title, image: '' }),
      });
      return { status: response.status, body: await response.json().catch(() => ({})) };
    }, { season, animeId, title });
    if (duplicate.status !== 409) throw new Error('Segundo voto não foi bloqueado: HTTP ' + duplicate.status);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.anime-card').first().waitFor({ timeout: 60000 });
    const sent = page.getByRole('button', { name: 'Voto enviado' }).first();
    await sent.waitFor({ timeout: 30000 });
    if (!(await sent.isDisabled())) throw new Error('O botão de voto permaneceu habilitado após o primeiro voto.');
    await page.getByRole('tab', { name: /Ranking/ }).click();
    await page.getByText('Ranking da comunidade').waitFor();
    if (failures.length) throw new Error('Browser errors: ' + failures.join('; '));
    await page.screenshot({ path: 'animerank-mobile.png', fullPage: true });
    console.log(JSON.stringify({
      status: 'PASS',
      baseURL,
      viewport: '390x844',
      catalogCards: await page.locator('.anime-card').count(),
      votedAnime: title,
      rankingLoaded: true,
      duplicateVoteBlocked: duplicate.status === 409,
      screenshot: 'animerank-mobile.png'
    }));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
