import { expect, type Page, test } from '@playwright/test';
import { openApp, STAY_STOPS, STORAGE_KEY, setDateTime, setStay, staySlider } from './helpers';

const DEFAULT_PLAN = 'Zostaw odkrytą na 4 h (do śr 4.03 12:30), potem zawiń całą w worek.';

const big = (page: Page) => page.locator('.rec .big');
const limited = (page: Page) => page.locator('.rec .limited');
const alts = (page: Page) => page.locator('#result .alt li');
const stayValue = (page: Page) => page.locator('#stay-value');

/** The slider names its stop to screen readers and in the value label next to it. */
async function expectStop(page: Page, stop: string): Promise<void> {
  await expect(staySlider(page)).toHaveAttribute('aria-valuetext', stop);
  await expect(stayValue(page)).toHaveText(stop);
}

test.describe('how long can you stay', () => {
  test('a slider that defaults to no limit, and the result is unchanged', async ({ page }) => {
    await openApp(page);
    await expect(staySlider(page)).toHaveAttribute('type', 'range');
    await expect(staySlider(page)).toHaveValue(String(STAY_STOPS.length - 1));
    await expectStop(page, 'Bez ograniczeń');
    await expect(page.locator('#stay-stops option')).toHaveCount(STAY_STOPS.length);
    await expect(big(page)).toHaveText(DEFAULT_PLAN);
    await expect(limited(page)).toHaveCount(0);
  });

  test('the keyboard walks every stop and each step recalculates', async ({ page }) => {
    await openApp(page);
    await staySlider(page).focus();
    await page.keyboard.press('Home');
    await expectStop(page, 'Muszę wyjść od razu');
    await expect(limited(page)).toBeVisible();
    for (const stop of STAY_STOPS.slice(1)) {
      await page.keyboard.press('ArrowRight');
      await expectStop(page, stop);
    }
    await expect(big(page)).toHaveText(DEFAULT_PLAN);
    await page.keyboard.press('ArrowLeft');
    await expectStop(page, '4 h');
    await page.keyboard.press('End');
    await expectStop(page, 'Bez ograniczeń');
  });

  test('a comfortable touch target at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openApp(page);
    await setStay(page, 'Muszę wyjść od razu');
    const box = await staySlider(page).boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThan(200);
    // the longest stop's label fits beside the page edge
    const label = await stayValue(page).boundingBox();
    expect((label?.x ?? 0) + (label?.width ?? 0)).toBeLessThanOrEqual(320);
  });

  test('a legend under the slider names the key stops, hidden from screen readers', async ({
    page,
  }) => {
    const scale = page.locator('.stay-scale');
    await openApp(page);
    await expect(scale).toHaveAttribute('aria-hidden', 'true');
    await expect(scale.locator('span')).toHaveText(['Teraz', '1 h', '2 h', '3 h', '4 h', '∞']);
    await page.locator('[data-lang="en"]').click();
    await expect(scale.locator('span')).toHaveText(['Now', '1 h', '2 h', '3 h', '4 h', '∞']);
  });

  for (const width of [320, 375, 1280]) {
    test(`at ${width} px each legend label sits on its stop, inside the slider, without overlaps`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await openApp(page);
      const slider = staySlider(page);
      await slider.scrollIntoViewIfNeeded();
      const track = (await slider.boundingBox())!;
      const labels = page.locator('.stay-scale span');
      let prevRight = -Infinity;
      for (let i = 0; i < (await labels.count()); i++) {
        const label = labels.nth(i);
        const box = (await label.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(track.x);
        expect(box.x + box.width).toBeLessThanOrEqual(track.x + track.width);
        expect(box.x).toBeGreaterThan(prevRight);
        prevRight = box.x + box.width;
        // a tap on the label's position moves the thumb to the stop it names
        await page.mouse.click(box.x + box.width / 2, track.y + track.height / 2);
        await expect(slider).toHaveValue((await label.getAttribute('data-stop'))!);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    });
  }

  test('"Muszę wyjść od razu": single covers only, the nearest plan with its gap, and it can be saved', async ({
    page,
  }) => {
    await openApp(page);
    await setStay(page, 'Muszę wyjść od razu');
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

  test('"1 h" and "90 min": the cover changes before the user leaves', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Chcę trymować', '2026-03-05T05:00');
    await expect(big(page)).not.toContainText('(do śr 4.03 10:00)');
    await setStay(page, '1 h');
    await expect(big(page)).toHaveText(/^Zostaw odkrytą na 1 h \(do śr 4\.03 10:00\), potem /);
    await expect(limited(page)).toHaveCount(0);
    await setStay(page, '90 min');
    // the half hour more lets the switch move past the hour, still before 10:30
    await expect(big(page)).toHaveText(/^Zostaw odkrytą na 1 h \(do śr 4\.03 10:15\), potem /);
    // at the default deadline nothing switching within the hour is on time
    await setStay(page, '1 h');
    await setDateTime(page, 'Chcę trymować', '2026-03-06T10:00');
    await expect(limited(page)).toBeVisible();
  });

  test('"Jak to liczę?" explains a limited plan and a switch set by the limit', async ({
    page,
  }) => {
    const planStep = page.locator('[data-explain="plan"]');
    await openApp(page);
    // no limit: the switch is found by bisection, as before
    await expect(planStep).toContainText('Moment zmiany szukam przez');
    await setStay(page, 'Muszę wyjść od razu');
    await expect(planStep).toContainText(
      'Okrycie można zmienić najpóźniej śr 4.03 09:00, a przy tym żaden plan nie trafia w termin z dokładnością ±12%. Wybieram najbliższy: 1 d wobec 2 d 1 h.',
    );
    await expect(planStep).not.toContainText('mieści się w');
    // a capped two-phase plan within the tolerance: the switch is at the limit, not bisected
    await setStay(page, '1 h');
    await setDateTime(page, 'Chcę trymować', '2026-03-05T05:00');
    await expect(planStep).toContainText('Zmiana wypada przy Twoim wyjściu (śr 4.03 10:00)');
    await expect(planStep).not.toContainText('Moment zmiany szukam');
  });

  test('counts from now when the piece was thrown earlier', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Wytoczona', '2026-03-04T07:00');
    await setDateTime(page, 'Chcę trymować', '2026-03-04T23:30');
    await setStay(page, 'Muszę wyjść od razu');
    // thrown two hours ago, leaving now: uncovered until now, then covered
    await expect(big(page)).toHaveText(/^Zostaw odkrytą na 2 h \(do śr 4\.03 09:00\), potem /);
  });

  test('a language switch keeps the stop', async ({ page }) => {
    await openApp(page);
    await setStay(page, 'Muszę wyjść od razu');
    await page.locator('[data-lang="en"]').click();
    const en = page.getByRole('slider', {
      name: 'How much longer can you stay with the piece?',
      exact: true,
    });
    await expect(en).toHaveValue('0');
    await expect(en).toHaveAttribute('aria-valuetext', 'I have to leave now');
    await expect(stayValue(page)).toHaveText('I have to leave now');
    await expect(limited(page)).toContainText('before your time');
    await page.locator('[data-lang="pl"]').click();
    await expect(staySlider(page)).toHaveValue('0');
    await expectStop(page, 'Muszę wyjść od razu');
    await expect(big(page)).toHaveText(/ od razu\.$/);
  });
});
