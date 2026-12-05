import { expect, type Page, test } from '@playwright/test';
import { choose, field, openApp, STORAGE_KEY, setDateTime } from './helpers';

const STAY = 'Ile czasu możesz jeszcze zostać przy pracy?';
const DEFAULT_PLAN = 'Zostaw odkrytą na 4 h (do śr 4.03 12:30), potem zawiń całą w worek.';

const big = (page: Page) => page.locator('.rec .big');
const limited = (page: Page) => page.locator('.rec .limited');
const alts = (page: Page) => page.locator('#result .alt li');

test.describe('how long can you stay', () => {
  test('defaults to no limit, and the result is unchanged', async ({ page }) => {
    await openApp(page);
    await expect(field(page, STAY)).toHaveValue('');
    await expect(field(page, STAY).locator('option:checked')).toHaveText('Bez ograniczeń');
    await expect(field(page, STAY).locator('option')).toHaveText([
      'Bez ograniczeń',
      'Muszę wyjść od razu',
      '30 min',
      '1 h',
      '2 h',
      '3 h',
    ]);
    await expect(big(page)).toHaveText(DEFAULT_PLAN);
    await expect(limited(page)).toHaveCount(0);
  });

  test('"Muszę wyjść od razu": single covers only, the nearest plan with its gap, and it can be saved', async ({
    page,
  }) => {
    await openApp(page);
    await choose(page, STAY, '0');
    await expect(page.locator('.rec .k')).toHaveText('Rekomendacja');
    await expect(big(page)).toHaveText(/ od razu\.$/);
    await expect(big(page)).not.toContainText('potem');
    for (const t of await alts(page).allInnerTexts()) expect(t).not.toContain('potem');
    await expect(page.locator('.rec .sub')).toContainText('Gotowa ok.');
    await expect(page.locator('.rec .win')).toContainText('Okno:');
    await expect(limited(page)).toHaveText(
      /^Bliżej terminu się nie da, bo okrycie trzeba ustawić przed wyjściem: będzie gotowa ok\. .+ przed Twoim terminem\. Sprawdzaj ją wcześniej\.$/,
    );
    const label = await big(page).innerText();
    await page.getByRole('button', { name: 'Zapisz tę pracę z planem' }).click();
    const data = JSON.parse(
      (await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)) ?? 'null',
    );
    expect(data.pieces[0].label).toBe(label);
    expect(data.pieces[0].plan).toHaveLength(1);
  });

  test('"1 h": the cover changes within the hour', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Chcę trymować', '2026-03-05T05:00');
    await expect(big(page)).not.toContainText('(do śr 4.03 10:00)');
    await choose(page, STAY, '1');
    await expect(big(page)).toHaveText(/^Zostaw odkrytą na 1 h \(do śr 4\.03 10:00\), potem /);
    await expect(limited(page)).toHaveCount(0);
    // at the default deadline nothing switching within the hour is on time
    await setDateTime(page, 'Chcę trymować', '2026-03-06T10:00');
    await expect(limited(page)).toBeVisible();
  });

  test('counts from now when the piece was thrown earlier', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Wytoczona', '2026-03-04T07:00');
    await setDateTime(page, 'Chcę trymować', '2026-03-04T23:30');
    await choose(page, STAY, '0');
    // thrown two hours ago, leaving now: uncovered until now, then covered
    await expect(big(page)).toHaveText(/^Zostaw odkrytą na 2 h \(do śr 4\.03 09:00\), potem /);
  });

  test('a language switch keeps the choice', async ({ page }) => {
    await openApp(page);
    await choose(page, STAY, '0');
    await page.locator('[data-lang="en"]').click();
    const en = page.getByLabel('How much longer can you stay with the piece?', { exact: true });
    await expect(en).toHaveValue('0');
    await expect(en.locator('option:checked')).toHaveText('I have to leave now');
    await expect(limited(page)).toContainText('before your time');
    await page.locator('[data-lang="pl"]').click();
    await expect(field(page, STAY)).toHaveValue('0');
    await expect(big(page)).toHaveText(/ od razu\.$/);
  });
});
