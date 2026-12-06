import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  calendarDay,
  calendarDialog,
  choose,
  expectDateTime,
  type Field,
  field,
  fill,
  openApp,
  setDateTime,
  setNight,
  snapshot,
} from './helpers';

test.describe('page shell', () => {
  test('title, language and headings', async ({ page }) => {
    await openApp(page);
    await expect(page).toHaveTitle('Kiedy trymować? – prototyp');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kiedy trymować?');
    await expect(page.locator('.lead')).toHaveText(
      'Podaj pracę, warunki i termin, na który ma być gotowa. Kalkulator podpowie, jak ją opatulić, i z każdą zapisaną pracą uczy się Twojej pracowni.',
    );
    const h2 = page.getByRole('heading', { level: 2 });
    await expect(h2).toHaveText([
      '1Praca',
      '2Warunki',
      '3Termin',
      'Ile to potrwa w każdym wariancie',
      '4Sprawdź wagą',
      '5Moje prace i kalibracja',
      'Moje opatulenia',
    ]);
  });

  test('decorative icons on the headings and the result leave accessible names alone', async ({
    page,
  }) => {
    await openApp(page);
    // the names as computed before the icons were added
    const names = [
      '1 Praca',
      '2 Warunki',
      '3 Termin',
      'Ile to potrwa w każdym wariancie',
      '4 Sprawdź wagą',
      '5 Moje prace i kalibracja',
      'Moje opatulenia',
    ];
    const h2 = page.getByRole('heading', { level: 2 });
    await expect(h2).toHaveCount(names.length);
    for (const [i, name] of names.entries()) {
      await expect(h2.nth(i)).toHaveAccessibleName(name);
      await expect(h2.nth(i).locator('svg')).toHaveCount(1);
    }
    await expect(page.locator('#result .rec .k svg')).toHaveCount(1);
    await expect(page.locator('#result .bar svg')).toHaveCount(5);
    const summary = page.locator('details > summary');
    await expect(summary.locator('svg')).toHaveCount(1);
    await expect(summary).toHaveAccessibleName('Jak to liczy – krok po kroku');
    // each cover pill shows its cover's icon next to the check / cross and keeps its name
    const pills = page.locator('#covers .pill');
    await expect(pills).toHaveCount(5);
    await expect(pills.locator('.cover-ico')).toHaveCount(5);
    const boxes = page.locator('#covers').getByRole('checkbox');
    const covers = ['Odkryta', 'Worek częściowo', 'Mokra przechowalnia', 'Cały worek', 'Pudełko'];
    for (const [i, name] of covers.entries()) {
      await expect(boxes.nth(i)).toHaveAccessibleName(name);
    }
    // every inline icon on the page is hidden from assistive technology
    const visibleToAt = page.locator('svg:not([aria-hidden="true"][focusable="false"])');
    await expect(visibleToAt).toHaveCount(0);
  });

  test('unit suffixes next to numeric inputs', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('.unit span')).toHaveText([
      'g',
      'mm',
      'mm',
      '°C',
      '%',
      '°C',
      '%',
      '°C',
      '%',
      'g',
      // "Moje opatulenia": a custom cover's speed
      '%',
    ]);
  });

  test('explainer is collapsed and expands into numbered steps with the current numbers', async ({
    page,
  }) => {
    await openApp(page);
    const summary = page.getByText('Jak to liczy – krok po kroku');
    const steps = explainerSteps(page);
    await expect(steps.first()).toBeHidden();
    await summary.click();
    await expect(steps.first()).toBeVisible();
    await expect(page.locator('#explain-steps')).toHaveAttribute('role', 'list');
    await expect(steps.locator('h3')).toHaveText([
      'Dane pracy',
      'Odsłonięta powierzchnia',
      'Spowolnienie',
      'Cel i okno',
      'Siła schnięcia powietrza',
      'Tempo schnięcia w każdym wariancie',
      'Czas do celu',
      'Wybór planu',
      'Wynik',
    ]);
    await expect(steps.nth(0)).toContainText('Masa 500 g, ścianka 6 mm, dno 9 mm.');
    await expect(steps.nth(0)).toContainText(
      'Masa ceramiczna: Kamionka gładka – gęstość 1,9 g/cm³ (wspólna dla wszystkich mas), spowolnienie × 1, bazowa utrata 6% masy.',
    );
    // each step leads with its formula from the model code
    await expect(steps.locator('.desc code').first()).toHaveText('m = max(m_min, m_wpisana)');
    await expect(steps.nth(1).locator('.desc code')).toHaveText(
      'A = m ÷ ρ ÷ (s ÷ 10) × f_kształt ÷ 10 000',
    );
    await expect(steps.nth(4).locator('.desc code')).toHaveText([
      'e_s(T) = 6,112 × exp(17,62 × T ÷ (243,12 + T))',
      'VPD = max(VPD_min, e_s(T) × (1 − clamp(RH, RH_min, RH_max) ÷ 100))',
    ]);
    await expect(steps.nth(4).locator('.symbols')).toHaveText(
      'T – temperatura w °C, RH – wilgotność względna w %, ograniczona do 1–99%; VPD_min = 0,05 hPa',
    );
    // step 6: each cover's calibration first, then the formula and the rate that use it
    await expect(steps.nth(5).locator('.desc code')).toHaveText(
      'r = 1 ÷ M × f_okrycie × f_ruch × k × A × VPD ÷ S',
    );
    await expect(steps.nth(5).locator('.rows li .cover-line').first()).toHaveText(
      'Odkryta: kalibracja ÷ 1, okrycie × 1, ruch powietrza × 1,6',
    );
    await expect(steps.nth(5).locator('.rows li').first()).toHaveText(
      'Odkryta: kalibracja ÷ 1, okrycie × 1, ruch powietrza × 1,6' +
        '1 ÷ 1 × 1 × 1,6 × 5,1 × 0,0702 × 11,66 ÷ 1,28 = 5,24 g/h',
    );
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8])
      await expect(steps.nth(i).locator('.desc code').first()).toBeVisible();
    await expect(steps.nth(1)).toContainText('500 g ÷ 1,9 g/cm³ ÷ 0,6 cm = 439 cm²');
    await expect(steps.nth(3)).toContainText('6% (masa) + 0 (mokrość) + 0 (cel) = 6% masy');
    await expect(steps.nth(4)).toContainText('W pracowni przy toczeniu: 20 °C, 50%');
    await expect(steps.nth(5).locator('.rows li')).toHaveCount(5);
    await expect(steps.nth(7)).toContainText('Do terminu jest 2 d 1 h.');
    await expect(page.locator('.explainer')).toContainText('czujniki BLE');
  });

  test('step 7 matches the bars and step 9 the recommendation', async ({ page }) => {
    await openApp(page);
    await page.locator('.explainer summary').click();
    const bars = await page.locator('#result .bar .t').allTextContents();
    const times = await explainerSteps(page).nth(6).locator('.rows li').allTextContents();
    expect(times.map((t) => t.replace(/^.*: /, ''))).toEqual(bars.map((b) => b.replace('+', '')));
    const result = explainerSteps(page).nth(8).locator('p:not(.desc)');
    await expect(result).toHaveText([
      (await page.locator('#result .rec .sub').textContent())!,
      (await page.locator('#result .rec .win').textContent())!,
    ]);
  });

  test('step 8 names the branch taken', async ({ page }) => {
    await openApp(page);
    await page.locator('.explainer summary').click();
    const plan = explainerSteps(page).nth(7);
    await setDateTime(page, 'Chcę trymować', '2026-03-04T11:00');
    await expect(plan).toContainText('termin jest za wcześnie');
    await setDateTime(page, 'Chcę trymować', '2026-03-01T10:00');
    await expect(plan).toHaveText(/Termin trymowania musi być po toczeniu\./);
    await expect(explainerSteps(page)).toHaveCount(8);
    await setDateTime(page, 'Chcę trymować', '2026-03-12T10:00');
    await expect(plan).toContainText('Mokra przechowalnia: w grze');
  });

  test('editing the piece and the conditions updates the steps while the section stays open', async ({
    page,
  }) => {
    await openApp(page);
    await page.locator('.explainer summary').click();
    const steps = explainerSteps(page);
    const rate = await steps.nth(5).locator('.rows li').first().textContent();
    await fill(page, 'Masa po toczeniu', '1000');
    await expect(steps.nth(1)).toContainText('1000 g ÷ 1,9 g/cm³ ÷ 0,6 cm = 877 cm²');
    await expect(steps.nth(3)).toContainText('= 6% masy, czyli 60 g wody');
    await fill(page, 'Temperatura w pracowni', '25');
    await expect(steps.nth(4)).toContainText('W pracowni przy toczeniu: 25 °C, 50%');
    await expect(steps.nth(5).locator('.rows li').first()).not.toHaveText(rate!);
    await expect(page.locator('.explainer details')).toHaveAttribute('open', '');
  });

  test('the steps follow the language switch and the open section stays open', async ({ page }) => {
    await openApp(page);
    await page.locator('.explainer summary').click();
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByText('How it calculates – step by step')).toBeVisible();
    await expect(page.locator('.explainer details')).toHaveAttribute('open', '');
    await expect(explainerSteps(page).locator('h3').first()).toBeVisible();
    await expect(explainerSteps(page).locator('h3').first()).toHaveText('Your piece');
    await expect(explainerSteps(page).nth(1)).toContainText('500 g ÷ 1.9 g/cm³ ÷ 0.6 cm = 439 cm²');
    await page.getByRole('button', { name: 'Polski' }).click();
    await expect(page.locator('.explainer details')).toHaveAttribute('open', '');
    await expect(explainerSteps(page).locator('h3').first()).toHaveText('Dane pracy');
    // a closed section stays closed
    await page.locator('.explainer summary').click();
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByText('How it calculates – step by step')).toBeVisible();
    await expect(page.locator('.explainer details')).not.toHaveAttribute('open', '');
  });

  test('the language switch keeps the scroll position', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await openApp(page);
    await page.locator('.explainer summary').click();
    const english = page.getByRole('button', { name: 'English' });
    await english.focus();
    await page.evaluate(() => window.scrollTo(0, 600));
    const before = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('Enter');
    await expect(page.getByText('How it calculates – step by step')).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expect(page.getByRole('button', { name: 'English' })).toBeFocused();
  });

  test('the language switch keeps a scroll position far down the open section', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await openApp(page);
    await page.locator('.explainer summary').click();
    // the last step, below where the page would end with the section closed
    await explainerSteps(page).last().scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    // a click by script, without scrolling to the header first
    await page.getByRole('button', { name: 'English' }).evaluate((b: HTMLElement) => b.click());
    await expect(page.getByText('How it calculates – step by step')).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });

  test('every number in the steps explains itself on hover, focus and tap', async ({ page }) => {
    await openApp(page);
    await page.locator('.explainer summary').click();
    const tip = page.locator('#explain-tip');
    const numbers = page.locator('#explain-steps .num-tip');
    await expect(tip).toBeHidden();
    // every number is focusable and described by its own label, which the bubble shows
    const all = await numbers.evaluateAll((els) =>
      els.map((el) => ({
        tabindex: el.getAttribute('tabindex'),
        label: el.dataset.tip,
        description: document.getElementById(el.getAttribute('aria-describedby') ?? '')
          ?.textContent,
      })),
    );
    expect(all.length).toBeGreaterThan(50);
    for (const n of all) {
      expect(n.tabindex).toBe('0');
      expect(n.label).toBeTruthy();
      expect(n.description).toBe(n.label);
    }
    await expect(tip).toHaveAttribute('aria-hidden', 'true');
    // the description does not depend on which number had focus before
    await numbers.first().focus();
    await numbers.first().blur();
    const sideArea = explainerSteps(page).nth(1).locator('.formula .num-tip').nth(3);
    await expect(sideArea).toHaveAccessibleDescription('powierzchnia jednej strony arkusza gliny');
    // the density in step 2, by mouse; the bubble stays while the pointer is on it
    const density = explainerSteps(page).nth(1).locator('.formula .num-tip').nth(1);
    await expect(density).toHaveText('1,9');
    await density.hover();
    await expect(tip).toBeVisible();
    await expect(tip).toHaveText('gęstość masy ceramicznej');
    await tip.hover();
    await expect(tip).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(tip).toBeHidden();
    // a hovered bubble closes with Escape
    await density.hover();
    await expect(tip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await page.mouse.move(0, 0);
    // by keyboard, closed with Escape
    await density.focus();
    await expect(tip).toHaveText('gęstość masy ceramicznej');
    await expect(density).toHaveAccessibleDescription('gęstość masy ceramicznej');
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await page.keyboard.press('Tab');
    await expect(tip).toBeVisible();
    // the next number, the wall in centimetres
    await expect(tip).toHaveText('grubość ścianki w centymetrach');
    // by tap (a click), in English too
    await page.getByRole('button', { name: 'English' }).click();
    await explainerSteps(page).nth(1).locator('.formula .num-tip').nth(1).click();
    await expect(tip).toHaveText("clay's density");
  });

  test('no number in the steps is left without an explanation', async ({ page }) => {
    await openApp(page);
    await setNight(page, true);
    await page.locator('.explainer summary').click();
    const bare = (): Promise<string[]> =>
      page.evaluate(() => {
        const out: string[] = [];
        const walker = document.createTreeWalker(
          document.getElementById('explain-steps')!,
          NodeFilter.SHOW_TEXT,
        );
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const el = n.parentElement!;
          // the formulas in code too; only the hidden link hints are skipped
          if (el.closest('.num-tip, .vh')) continue;
          if (/\d/.test(n.textContent ?? '')) out.push(n.textContent!);
        }
        return out;
      });
    expect(await bare()).toEqual([]);
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByText('How it calculates – step by step')).toBeVisible();
    expect(await bare()).toEqual([]);
  });

  test('phone: a tapped number explains itself inside the card, without a horizontal scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openApp(page);
    await page.locator('.explainer summary').click();
    const card = (await page.locator('.explainer').boundingBox())!;
    const tip = page.locator('#explain-tip');
    for (const target of [
      explainerSteps(page).nth(1).locator('.formula .num-tip').first(),
      explainerSteps(page).nth(5).locator('.rows .num-tip').last(),
    ]) {
      await target.click();
      await expect(tip).toBeVisible();
      const box = (await tip.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(card.x);
      expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    }
  });

  test('technical terms link to Wikipedia in the page language, in a new tab', async ({ page }) => {
    await openApp(page);
    await page.locator('.explainer summary').click();
    const links = page.locator('#explain-steps a');
    const all = async (): Promise<string[][]> =>
      links.evaluateAll((els) =>
        els.map((a) => [
          a.getAttribute('href')!,
          a.getAttribute('target')!,
          a.getAttribute('rel')!,
          a.textContent!,
        ]),
      );
    const pl = await all();
    expect(pl.map(([href]) => href)).toEqual([
      'https://en.wikipedia.org/wiki/Vapour-pressure_deficit',
      'https://pl.wikipedia.org/wiki/Ci%C5%9Bnienie_pary_nasyconej',
      'https://en.wikipedia.org/wiki/Vapour_pressure_of_water',
      'https://pl.wikipedia.org/wiki/Wilgotno%C5%9B%C4%87_wzgl%C4%99dna',
      'https://pl.wikipedia.org/wiki/Metoda_Eulera',
      // the default deadline needs a two-phase plan, whose switch time is bisected
      'https://pl.wikipedia.org/wiki/Metoda_r%C3%B3wnego_podzia%C5%82u',
    ]);
    for (const [, target, rel, label] of pl) {
      expect(target).toBe('_blank');
      expect(rel).toBe('noopener noreferrer');
      expect(label).toContain('(otwiera się w nowej karcie)');
    }
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByText('How it calculates – step by step')).toBeVisible();
    expect((await all()).map(([href]) => href)).toEqual([
      'https://en.wikipedia.org/wiki/Vapour-pressure_deficit',
      'https://en.wikipedia.org/wiki/Vapour_pressure_of_water',
      'https://en.wikipedia.org/wiki/Vapour_pressure_of_water',
      'https://en.wikipedia.org/wiki/Relative_humidity',
      'https://en.wikipedia.org/wiki/Euler_method',
      'https://en.wikipedia.org/wiki/Bisection_method',
    ]);
  });
});

const explainerSteps = (page: Page): Locator => page.locator('#explain-steps > li');

test.describe('inputs and defaults', () => {
  test('every field starts with the documented default', async ({ page }) => {
    await openApp(page);
    await expect(field(page, 'Nazwa (opcjonalnie)')).toHaveValue('');
    await expect(field(page, 'Nazwa (opcjonalnie)')).toHaveAttribute(
      'placeholder',
      'np. kubki z czwartku',
    );
    await expect(field(page, 'Masa po toczeniu')).toHaveValue('500');
    await expect(field(page, 'Kształt')).toHaveValue('cyl');
    await expect(field(page, 'Grubość ścianki')).toHaveValue('6');
    await expect(field(page, 'Grubość dna')).toHaveValue('9');
    await expect(field(page, 'Masa ceramiczna')).toHaveValue('stone');
    await expect(field(page, 'Podłoże')).toHaveValue('wood');
    await expect(field(page, 'Mokrość po toczeniu')).toHaveValue('normal');
    await expect(field(page, 'Na co ma być gotowa')).toHaveValue('trim');
    await expect(field(page, 'Temperatura w pracowni')).toHaveValue('20');
    await expect(field(page, 'Wilgotność powietrza')).toHaveValue('50');
    await expect(field(page, 'Ruch powietrza przy półce')).toHaveValue('light');
    await expect(
      page.getByLabel('W nocy jest chłodniej (np. ogrzewanie wyłączone)'),
    ).not.toBeChecked();
    await expect(field(page, 'Temperatura nocą (22–7)')).toHaveValue('15');
    await expect(field(page, 'Wilgotność nocą')).toHaveValue('60');
    await expect(field(page, 'Mokra przechowalnia: temp.')).toHaveValue('15');
    await expect(field(page, 'Mokra przechowalnia: wilg.')).toHaveValue('88');
    // thrown = now (seconds dropped), trim = thrown + 2 days at 10:00
    await expectDateTime(page, 'Wytoczona', '2026-03-04T09:00');
    await expectDateTime(page, 'Chcę trymować', '2026-03-06T10:00');
    await expect(field(page, 'Masa teraz')).toHaveValue('');
    await expect(field(page, 'Masa teraz')).toHaveAttribute('placeholder', 'np. 470');
    await expect(field(page, 'Przez ten czas była')).toHaveValue('open');
  });

  test('seconds of the current time are dropped from the thrown date', async ({ page }) => {
    await openApp(page, { now: '2026-03-04T09:17:42+01:00' });
    await expectDateTime(page, 'Wytoczona', '2026-03-04T09:17');
    await expectDateTime(page, 'Chcę trymować', '2026-03-06T10:00');
  });

  test('numeric fields are text inputs with a decimal keypad', async ({ page }) => {
    await openApp(page);
    // type=text so a typed decimal comma reaches the parser; limits are clamped in code, not by min/max
    for (const l of [
      'Masa po toczeniu',
      'Grubość ścianki',
      'Grubość dna',
      'Temperatura w pracowni',
      'Wilgotność powietrza',
      'Temperatura nocą (22–7)',
      'Wilgotność nocą',
      'Mokra przechowalnia: temp.',
      'Mokra przechowalnia: wilg.',
      'Masa teraz',
    ] as const) {
      await expect(field(page, l)).toHaveAttribute('type', 'text');
      await expect(field(page, l)).toHaveAttribute('inputmode', 'decimal');
      await expect(field(page, l)).toHaveAttribute('autocomplete', 'off');
    }
  });

  test('date-time pickers: a day button with a calendar and a 24 h text field, no native date inputs', async ({
    page,
  }) => {
    await openApp(page);
    await expect(
      page.locator(
        // the only select is "Ile czasu możesz jeszcze zostać przy pracy?", which is not a date
        '#body-3 input[type="datetime-local"], #body-3 input[type="time"], #body-3 input[type="date"], #body-3 .dates select',
      ),
    ).toHaveCount(0);
    for (const [legend, id, day] of [
      ['Wytoczona', 'thrown', 'dziś · śr 4.03'],
      ['Chcę trymować', 'when', 'pt 6.03'],
    ] as const) {
      await expect(page.getByRole('group', { name: legend })).toBeVisible();
      const button = page.getByRole('button', { name: `${legend} Dzień ${day}`, exact: true });
      await expect(button).toHaveAttribute('id', `${id}-day-btn`);
      await expect(button).toHaveAttribute('aria-haspopup', 'dialog');
      const time = page.getByRole('textbox', { name: `${legend} Godzina` });
      await expect(time).toHaveAttribute('id', `${id}-time`);
      await expect(time).toHaveAttribute('type', 'text');
      await expect(time).toHaveAttribute('inputmode', 'numeric');
      await expect(time).toHaveAttribute('autocomplete', 'off');
      await expect(time).toHaveAttribute('placeholder', 'gg:mm');
    }
    expect(await page.locator('main > section').nth(2).innerText()).not.toMatch(/\b(AM|PM)\b/i);
  });

  const options: Record<string, [string, string][]> = {
    Kształt: [
      ['cyl', 'Kubek / cylinder'],
      ['bowl', 'Miska'],
      ['plate', 'Talerz / płaska'],
      ['vase', 'Wąski wazon'],
      ['closed', 'Forma zamknięta'],
    ],
    'Masa ceramiczna': [
      ['grog', 'Z szamotem'],
      ['stone', 'Kamionka gładka'],
      ['porc', 'Porcelana'],
      ['earth', 'Czerwona / fajans'],
    ],
    Podłoże: [
      ['plastic', 'Bat plastikowy'],
      ['wood', 'Deska / sklejka'],
      ['plaster', 'Bat gipsowy'],
    ],
    'Mokrość po toczeniu': [
      ['dry', 'Toczona „na sucho”'],
      ['normal', 'Normalnie'],
      ['wet', 'Bardzo mokra, dużo szlikru'],
    ],
    'Na co ma być gotowa': [
      ['soft', 'Doklejanie uch / miękka'],
      ['trim', 'Trymowanie'],
      ['hard', 'Rzeźbienie / twarda'],
    ],
    'Ruch powietrza przy półce': [
      ['still', 'Cisza, zamknięty kąt'],
      ['light', 'Lekki ruch (ludzie, wentylacja)'],
      ['draft', 'Przeciąg, wentylator, kaloryfer obok'],
    ],
    'Przez ten czas była': [
      ['open', 'Odkryta'],
      ['partial', 'Worek częściowo'],
      ['damp', 'Mokra przechowalnia'],
      ['full', 'Cały worek'],
      ['box', 'Pudełko'],
    ],
  };
  for (const [label, opts] of Object.entries(options)) {
    test(`select "${label}" offers the expected options`, async ({ page }) => {
      await openApp(page);
      const sel = field(page, label as Parameters<typeof field>[1]);
      const actual = await sel
        .locator('option')
        .evaluateAll((os) =>
          os.map((o) => [(o as HTMLOptionElement).value, (o.textContent ?? '').trim()]),
        );
      expect(actual).toEqual(opts);
    });
  }
});

test.describe('decimal comma', () => {
  // Typed key by key, as a user would: some browsers silently drop the comma in type=number inputs.
  const cases: {
    label: Field;
    comma: string;
    dot: string;
    setup?: (page: Page) => Promise<void>;
  }[] = [
    { label: 'Masa po toczeniu', comma: '500,5', dot: '500.5' },
    { label: 'Grubość ścianki', comma: '6,5', dot: '6.5' },
    { label: 'Grubość dna', comma: '9,5', dot: '9.5' },
    { label: 'Temperatura w pracowni', comma: '20,5', dot: '20.5' },
    { label: 'Temperatura w pracowni', comma: '-2,5', dot: '-2.5' },
    { label: 'Wilgotność powietrza', comma: '50,5', dot: '50.5' },
    {
      label: 'Temperatura nocą (22–7)',
      comma: '12,5',
      dot: '12.5',
      setup: (p) => setNight(p, true),
    },
    { label: 'Wilgotność nocą', comma: '60,5', dot: '60.5', setup: (p) => setNight(p, true) },
    {
      label: 'Mokra przechowalnia: temp.',
      comma: '14,5',
      dot: '14.5',
      setup: (p) => setDateTime(p, 'Chcę trymować', '2026-03-09T10:00'),
    },
    {
      label: 'Mokra przechowalnia: wilg.',
      comma: '88,5',
      dot: '88.5',
      setup: (p) => setDateTime(p, 'Chcę trymować', '2026-03-09T10:00'),
    },
    { label: 'Masa teraz', comma: '470,5', dot: '470.5' },
  ];
  for (const { label, comma, dot, setup } of cases) {
    test(`"${comma}" typed into "${label}" gives the same result as "${dot}"`, async ({ page }) => {
      const result = async (): Promise<unknown> => [
        await snapshot(page),
        await page.locator('#wout').innerText(),
      ];
      await openApp(page);
      await setup?.(page);
      const input = field(page, label);
      await input.fill('');
      await input.pressSequentially(comma);
      await expect(input).toHaveValue(comma);
      const withComma = await result();
      await fill(page, label, dot);
      const withDot = await result();
      expect(withComma).toEqual(withDot);
      // guard: the field matters here, so a dropped comma would have been caught
      await fill(page, label, comma.replace(',', ''));
      expect(await result()).not.toEqual(withDot);
    });
  }
});

test.describe('number steppers', () => {
  const NUMBER_FIELDS = [
    'Masa po toczeniu',
    'Grubość ścianki',
    'Grubość dna',
    'Temperatura w pracowni',
    'Wilgotność powietrza',
    'Temperatura nocą (22–7)',
    'Wilgotność nocą',
    'Mokra przechowalnia: temp.',
    'Mokra przechowalnia: wilg.',
    'Masa teraz',
  ] as const;
  const up = (page: Page, label: string): Locator =>
    page.getByRole('button', { name: `Zwiększ: ${label}`, exact: true });
  const down = (page: Page, label: string): Locator =>
    page.getByRole('button', { name: `Zmniejsz: ${label}`, exact: true });

  test('every numeric field has an up and a down button outside the tab order', async ({
    page,
  }) => {
    await openApp(page);
    await setNight(page, true);
    for (const label of NUMBER_FIELDS) {
      const input = field(page, label);
      const id = await input.getAttribute('id');
      await expect(input).toHaveAttribute('type', 'text');
      await expect(input).toHaveAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown');
      for (const button of [up(page, label), down(page, label)]) {
        await expect(button).toHaveAttribute('type', 'button');
        await expect(button).toHaveAttribute('tabindex', '-1');
        await expect(button).toHaveAttribute('aria-controls', id!);
        const box = (await button.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(24);
        expect(box.height).toBeGreaterThanOrEqual(24);
      }
    }
  });

  test('clicking "Zwiększ: Masa po toczeniu" steps 500 to 510 and recalculates', async ({
    page,
  }) => {
    await openApp(page);
    const before = await snapshot(page);
    await up(page, 'Masa po toczeniu').click();
    await expect(field(page, 'Masa po toczeniu')).toHaveValue('510');
    await expect.poll(() => snapshot(page)).not.toEqual(before);
    await down(page, 'Masa po toczeniu').click();
    await expect(field(page, 'Masa po toczeniu')).toHaveValue('500');
    await expect.poll(() => snapshot(page)).toEqual(before);
  });

  test('arrow keys step the focused field; Shift and Page Up/Down take ten steps', async ({
    page,
  }) => {
    await openApp(page);
    const wall = field(page, 'Grubość ścianki');
    await wall.focus();
    await page.keyboard.press('ArrowDown');
    await expect(wall).toHaveValue('5,5');
    await page.keyboard.press('Shift+ArrowUp');
    await expect(wall).toHaveValue('10,5');
    await page.keyboard.press('PageDown');
    await expect(wall).toHaveValue('5,5');
    await page.keyboard.press('PageUp');
    await expect(wall).toHaveValue('10,5');
    await page.keyboard.press('ArrowUp');
    await expect(wall).toHaveValue('11');
    // other keys still edit the text as usual
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Home');
    await page.keyboard.type('1');
    await expect(wall).toHaveValue('111');
    await expect(wall).toBeFocused();
  });

  test('the mouse wheel does not change a value', async ({ page }) => {
    await openApp(page);
    const temp = field(page, 'Temperatura w pracowni');
    await temp.focus();
    await temp.hover();
    await page.mouse.wheel(0, -200);
    await page.mouse.wheel(0, 200);
    await expect(temp).toHaveValue('20');
  });

  test('humidity stays within 0–100 and the wall never steps to 0', async ({ page }) => {
    await openApp(page);
    await fill(page, 'Wilgotność powietrza', '99');
    await up(page, 'Wilgotność powietrza').click();
    await up(page, 'Wilgotność powietrza').click();
    await expect(field(page, 'Wilgotność powietrza')).toHaveValue('100');
    await fill(page, 'Wilgotność powietrza', '5');
    await field(page, 'Wilgotność powietrza').press('PageDown');
    await expect(field(page, 'Wilgotność powietrza')).toHaveValue('0');
    await fill(page, 'Grubość ścianki', '0,5');
    await down(page, 'Grubość ścianki').click();
    await expect(field(page, 'Grubość ścianki')).toHaveValue('0,5');
  });

  test('empty fields step from their fallback: the base from the wall', async ({ page }) => {
    await openApp(page);
    await fill(page, 'Masa po toczeniu', '');
    await up(page, 'Masa po toczeniu').click();
    await expect(field(page, 'Masa po toczeniu')).toHaveValue('510');
    await fill(page, 'Grubość ścianki', '7');
    await fill(page, 'Grubość dna', '');
    await up(page, 'Grubość dna').click();
    await expect(field(page, 'Grubość dna')).toHaveValue('7,5');
  });

  test('stepping the empty "Masa teraz" starts from the thrown mass and updates "Sprawdź wagą"', async ({
    page,
  }) => {
    await openApp(page);
    await expect(page.locator('#wout')).toBeEmpty();
    await down(page, 'Masa teraz').click();
    await expect(field(page, 'Masa teraz')).toHaveValue('499');
    await expect(page.locator('#wout .state')).toBeVisible();
    const before = await page.locator('#wout').innerText();
    await field(page, 'Masa teraz').press('Shift+ArrowDown');
    await expect(field(page, 'Masa teraz')).toHaveValue('489');
    await expect(page.locator('#wout')).not.toHaveText(before);
  });

  test('in English the buttons are labelled in English and write a decimal point', async ({
    page,
  }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: /^Zwiększ|^Zmniejsz/ })).toHaveCount(0);
    for (const label of ['Mass after throwing', 'Night humidity', 'Mass now']) {
      await expect(
        page.getByRole('button', { name: `Increase ${label}`, exact: true, includeHidden: true }),
      ).toHaveCount(1);
      await expect(
        page.getByRole('button', { name: `Decrease ${label}`, exact: true, includeHidden: true }),
      ).toHaveCount(1);
    }
    await page.getByRole('button', { name: 'Increase Wall thickness', exact: true }).click();
    await expect(page.getByLabel('Wall thickness', { exact: true })).toHaveValue('6.5');
  });
});

test.describe('night mode', () => {
  test('night fields are shown only when the checkbox is ticked', async ({ page }) => {
    await openApp(page);
    const nT = field(page, 'Temperatura nocą (22–7)');
    const nRH = field(page, 'Wilgotność nocą');
    await expect(nT).toBeHidden();
    await expect(nRH).toBeHidden();
    await setNight(page, true);
    await expect(nT).toBeVisible();
    await expect(nRH).toBeVisible();
    await setNight(page, false);
    await expect(nT).toBeHidden();
  });

  test('clicking the label text toggles the checkbox', async ({ page }) => {
    await openApp(page);
    await page.getByText('W nocy jest chłodniej').click();
    await expect(page.getByLabel('W nocy jest chłodniej (np. ogrzewanie wyłączone)')).toBeChecked();
    await expect(field(page, 'Wilgotność nocą')).toBeVisible();
  });
});

test.describe('date chips', () => {
  const chips = (page: Page): Locator => page.locator('#quick').getByRole('button');

  test('chip labels and default highlight', async ({ page }) => {
    await openApp(page);
    await expect(chips(page)).toHaveText([
      'jutro',
      'za 2 dni',
      'za 3 dni',
      'za 5 dni',
      'za tydzień',
    ]);
    await expect(page.locator('#quick .chip.on')).toHaveText(['za 2 dni']);
    await expect(page.locator('#quick .chip[aria-pressed="true"]')).toHaveText(['za 2 dni']);
    await expect(page.locator('#quick .chip[aria-pressed="false"]')).toHaveCount(4);
  });

  const cases: [string, string, string][] = [
    ['jutro', '2026-03-05T10:00', '1 d 1 h'],
    ['za 2 dni', '2026-03-06T10:00', '2 d 1 h'],
    ['za 3 dni', '2026-03-07T10:00', '3 d 1 h'],
    ['za 5 dni', '2026-03-09T10:00', '5 d 1 h'],
    ['za tydzień', '2026-03-11T10:00', '7 d 1 h'],
  ];
  for (const [chip, expected, legend] of cases) {
    test(`chip "${chip}" sets the trim date to ${expected} and recalculates`, async ({ page }) => {
      await openApp(page);
      await chips(page).getByText(chip, { exact: true }).click();
      await expectDateTime(page, 'Chcę trymować', expected);
      await expect(page.locator('#quick .chip.on')).toHaveText([chip]);
      await expect(page.locator('.legend')).toContainText(`Twój termin (${legend})`);
    });
  }

  test('chips count from the thrown date, not from today', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Wytoczona', '2026-02-27T22:15');
    // changing the thrown date alone does not move the trim date
    await expectDateTime(page, 'Chcę trymować', '2026-03-06T10:00');
    await chips(page).getByText('za 3 dni', { exact: true }).click();
    await expectDateTime(page, 'Chcę trymować', '2026-03-02T10:00');
    await expect(page.locator('#when-day-text')).toHaveText('pn 2.03');
  });

  test('chip with an empty thrown date counts from now', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Wytoczona', '');
    await chips(page).getByText('jutro', { exact: true }).click();
    await expectDateTime(page, 'Chcę trymować', '2026-03-05T10:00');
    // calculation also falls back to "now" as the start
    await expect(page.locator('.legend')).toContainText('Twój termin (1 d 1 h)');
  });

  for (const [part, edit] of [
    ['time', (p: Page) => p.locator('#when-time').fill('18:00')],
    ['day', (p: Page) => setDateTime(p, 'Chcę trymować', '2026-03-07T10:00')],
    // even picking the same day again counts as a hand edit
    ['day (same day)', (p: Page) => setDateTime(p, 'Chcę trymować', '2026-03-06T10:00')],
  ] as const) {
    test(`editing the trim ${part} by hand clears the highlighted chip`, async ({ page }) => {
      await openApp(page);
      await edit(page);
      await expect(page.locator('#quick .chip.on')).toHaveCount(0);
      await expect(page.locator('#quick .chip[aria-pressed="true"]')).toHaveCount(0);
    });
  }

  test('a trim time edited by hand recalculates', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Chcę trymować', '2026-03-06T18:00');
    await expect(page.locator('.legend')).toContainText('Twój termin (2 d 9 h)');
  });

  test('editing other fields keeps the highlighted chip', async ({ page }) => {
    await openApp(page);
    await fill(page, 'Masa po toczeniu', '800');
    await page.locator('#thrown-time').fill('8:30');
    await expect(page.locator('#quick .chip.on')).toHaveText(['za 2 dni']);
  });

  test('empty trim date shows the ordering error', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Chcę trymować', '');
    const s = await snapshot(page);
    expect(s.big).toBe('Termin trymowania musi być po toczeniu.');
    expect(s.legend).toContain('Twój termin (–)');
    expect(s.save).toBe(false);
  });
});

test.describe('calendar', () => {
  test('the day button opens a Polish calendar on the chosen day; picking a day closes it and returns focus', async ({
    page,
  }) => {
    await openApp(page);
    const button = page.locator('#when-day-btn');
    await button.click();
    const dialog = calendarDialog(page, 'Chcę trymować');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName('Chcę trymować');
    // Polish month and weekday names, week from Monday; the chosen day is selected and focused
    await expect(dialog.locator('[slot="heading"]')).toContainText(/marzec 2026/i);
    await expect(dialog.locator('calendar-month th .vh').first()).toHaveText('poniedziałek');
    await expect(dialog.locator('calendar-month th .vh').last()).toHaveText('niedziela');
    await expect(calendarDay(page, 'Chcę trymować', 6)).toHaveAttribute('aria-pressed', 'true');
    await expect(calendarDay(page, 'Chcę trymować', 6)).toBeFocused();
    await expect(calendarDay(page, 'Chcę trymować', 6)).toHaveAccessibleName('6 marca');
    await expect(dialog.getByRole('button', { name: 'Następny miesiąc' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Poprzedni miesiąc' })).toBeVisible();

    await calendarDay(page, 'Chcę trymować', 9).click();
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
    await expect(page.locator('#when-day-text')).toHaveText('pn 9.03');
    await expectDateTime(page, 'Chcę trymować', '2026-03-09T10:00');
    await expect(page.locator('.legend')).toContainText('Twój termin (5 d 1 h)');
    await expect(page.locator('#quick .chip.on')).toHaveCount(0);
  });

  test('Escape and a click outside close it without changing the day', async ({ page }) => {
    await openApp(page);
    const button = page.locator('#thrown-day-btn');
    const dialog = calendarDialog(page, 'Wytoczona');
    await button.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
    await button.click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
    await expectDateTime(page, 'Wytoczona', '2026-03-04T09:00');
  });

  test('keyboard: arrows and Page Down move through days and months, Enter picks', async ({
    page,
  }) => {
    await openApp(page);
    const button = page.locator('#when-day-btn');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(calendarDay(page, 'Chcę trymować', 6)).toBeFocused();
    await page.keyboard.press('ArrowRight'); // 7 March
    await page.keyboard.press('ArrowDown'); // 14 March
    await page.keyboard.press('PageDown'); // 14 April
    await expect(calendarDialog(page, 'Chcę trymować').locator('[slot="heading"]')).toContainText(
      /kwiecień 2026/i,
    );
    // the heading updates before DOM focus moves, so wait for the day itself
    await expect(calendarDay(page, 'Chcę trymować', 14)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(calendarDialog(page, 'Chcę trymować')).toBeHidden();
    await expect(button).toBeFocused();
    await expectDateTime(page, 'Chcę trymować', '2026-04-14T10:00');
    // the paging buttons work from the keyboard too
    await page.keyboard.press('Enter');
    await expect(calendarDay(page, 'Chcę trymować', 14)).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(
      calendarDialog(page, 'Chcę trymować').getByRole('button', { name: 'Poprzedni miesiąc' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(calendarDialog(page, 'Chcę trymować').locator('[slot="heading"]')).toContainText(
      /marzec 2026/i,
    );
  });

  test('today is marked; the trim calendar marks the throwing day; no throwing day after today', async ({
    page,
  }) => {
    await openApp(page);
    await setDateTime(page, 'Wytoczona', '2026-03-02T18:30');
    await page.locator('#when-day-btn').click();
    await expect(calendarDay(page, 'Chcę trymować', 4)).toHaveAttribute('aria-current', 'date');
    await expect(calendarDay(page, 'Chcę trymować', 4)).toHaveAttribute('part', /\btoday\b/);
    await expect(calendarDay(page, 'Chcę trymować', 2)).toHaveAttribute('part', /\bthrown\b/);
    await expect(page.locator('#when-cal calendar-month button[part~="thrown"]')).toHaveCount(1);
    // the mark is visible: an inset ring in the accent colour
    expect(
      await calendarDay(page, 'Chcę trymować', 2).evaluate((el) => getComputedStyle(el).boxShadow),
    ).not.toBe('none');
    // trim days before the throwing day stay pickable, so the ordering error is still reachable
    await calendarDay(page, 'Chcę trymować', 1).click();
    expect((await snapshot(page)).big).toBe('Termin trymowania musi być po toczeniu.');

    await page.locator('#thrown-day-btn').click();
    await expect(calendarDay(page, 'Wytoczona', 5)).toBeDisabled();
    await expect(calendarDay(page, 'Wytoczona', 4)).toBeEnabled();
    await expect(page.locator('#thrown-cal calendar-month button[part~="thrown"]')).toHaveCount(0);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`${scheme}: unavailable days and paging buttons look inert; the backdrop dims the page`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await openApp(page);
      await page.locator('#thrown-day-btn').click();
      const dialog = calendarDialog(page, 'Wytoczona');
      await expect(dialog).toBeVisible();
      const look = (l: Locator) =>
        l.evaluate((el) => ({
          cursor: getComputedStyle(el).cursor,
          bg: getComputedStyle(el).backgroundColor,
        }));

      // today is the max: later days are disabled and the "next month" button is aria-disabled
      const next = dialog.getByRole('button', { name: 'Następny miesiąc' });
      await expect(next).toHaveAttribute('aria-disabled', 'true');
      for (const inert of [calendarDay(page, 'Wytoczona', 20), next]) {
        const before = await look(inert);
        expect(before.cursor).toBe('not-allowed');
        await inert.hover({ force: true });
        expect((await look(inert)).bg).toBe(before.bg);
      }
      // guard: an available day and an enabled paging button do react to hover
      for (const live of [
        calendarDay(page, 'Wytoczona', 3),
        dialog.getByRole('button', { name: 'Poprzedni miesiąc' }),
      ]) {
        const before = await look(live);
        expect(before.cursor).toBe('pointer');
        await live.hover();
        await expect.poll(async () => (await look(live)).bg).not.toBe(before.bg);
      }
      // the selected day (today) stays readable on hover: an accent background under the accent-contrast text
      const selected = calendarDay(page, 'Wytoczona', 4);
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      await selected.hover();
      const tokens = await page.evaluate(() => {
        const probe = document.createElement('div');
        document.body.append(probe);
        const resolve = (v: string): string => {
          probe.style.color = `var(${v})`;
          return getComputedStyle(probe).color;
        };
        const out = { hover: resolve('--accent-hover'), contrast: resolve('--accent-contrast') };
        probe.remove();
        return out;
      });
      await expect.poll(async () => (await look(selected)).bg).toBe(tokens.hover);
      expect(await selected.evaluate((el) => getComputedStyle(el).color)).toBe(tokens.contrast);

      // the backdrop is a scrim token that makes the page behind it darker in both schemes
      const { backdrop, page: bg } = await page.evaluate(() => ({
        backdrop: getComputedStyle(document.getElementById('thrown-cal')!, '::backdrop')
          .backgroundColor,
        page: getComputedStyle(document.body).backgroundColor,
      }));
      const luminance = (css: string, under: number[] = [0, 0, 0]): number => {
        const [r = 0, g = 0, b = 0, a = 1] = (css.match(/[\d.]+/g) ?? []).map(Number);
        const mix = [r, g, b].map((c, i) => (c * a + under[i]! * (1 - a)) / 255);
        const lin = mix.map((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
        return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
      };
      const pageRgb = (bg.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      expect(luminance(backdrop, pageRgb)).toBeLessThan(luminance(bg) * 0.75);
    });
  }
});

test.describe('thrown presets', () => {
  const presets = (page: Page): Locator => page.locator('#thrown-quick').getByRole('button');

  test('labels; none is highlighted on load', async ({ page }) => {
    await openApp(page);
    await expect(presets(page)).toHaveText([
      'teraz',
      'godzinę temu',
      'dziś rano',
      'wczoraj wieczorem',
    ]);
    await expect(page.locator('#thrown-quick .chip[aria-pressed="false"]')).toHaveCount(4);
  });

  const cases: [string, string, string][] = [
    ['teraz', '2026-03-04T09:00', '2 d 1 h'],
    ['godzinę temu', '2026-03-04T08:00', '2 d 2 h'],
    ['dziś rano', '2026-03-04T08:00', '2 d 2 h'],
    ['wczoraj wieczorem', '2026-03-03T19:00', '2 d 15 h'],
  ];
  for (const [preset, expected, legend] of cases) {
    test(`"${preset}" sets the thrown time to ${expected}, recalculates and highlights`, async ({
      page,
    }) => {
      await openApp(page, { now: '2026-03-04T09:00:42+01:00' });
      await setDateTime(page, 'Wytoczona', '2026-03-01T12:00');
      await presets(page).getByText(preset, { exact: true }).click();
      await expectDateTime(page, 'Wytoczona', expected);
      await expect(page.locator('#thrown-quick .chip[aria-pressed="true"]')).toHaveText([preset]);
      await expect(page.locator('#thrown-quick .chip.on')).toHaveText([preset]);
      // the trim date stays where it was
      await expectDateTime(page, 'Chcę trymować', '2026-03-06T10:00');
      await expect(page.locator('.legend')).toContainText(`Twój termin (${legend})`);
    });
  }

  for (const [part, edit] of [
    ['time', (p: Page) => p.locator('#thrown-time').fill('7:30')],
    ['day', (p: Page) => setDateTime(p, 'Wytoczona', '2026-03-02T08:00')],
  ] as const) {
    test(`editing the thrown ${part} by hand clears the highlight, not the trim chip`, async ({
      page,
    }) => {
      await openApp(page);
      await presets(page).getByText('dziś rano', { exact: true }).click();
      await edit(page);
      await expect(page.locator('#thrown-quick .chip.on')).toHaveCount(0);
      await expect(page.locator('#thrown-quick .chip[aria-pressed="true"]')).toHaveCount(0);
      await expect(page.locator('#quick .chip.on')).toHaveText(['za 2 dni']);
    });
  }
});

test.describe('time field', () => {
  for (const [typed, shown] of [
    ['9', '09:00'],
    ['917', '09:17'],
    ['9:17', '09:17'],
    ['9.17', '09:17'],
    ['09:17', '09:17'],
  ] as const) {
    test(`"${typed}" is read as ${shown}, written out on leaving the field`, async ({ page }) => {
      await openApp(page);
      const time = page.locator('#when-time');
      await time.fill('');
      await time.pressSequentially(typed);
      // not changed while typing
      await expect(time).toHaveValue(typed);
      // trim on 6 March at 09:00-09:17 is 2 days after throwing (4 March 09:00)
      await expect(page.locator('.legend')).toContainText('Twój termin (2 d)');
      await time.press('Tab');
      await expect(time).toHaveValue(shown);
      await expect(time).not.toHaveAttribute('aria-invalid');
    });
  }

  test('an invalid trim time is flagged and shows the ordering error', async ({ page }) => {
    await openApp(page);
    const time = page.locator('#when-time');
    await time.fill('');
    await time.pressSequentially('25:00');
    await time.press('Tab');
    await expect(time).toHaveValue('25:00');
    await expect(time).toHaveAttribute('aria-invalid', 'true');
    await expect(time).toHaveAccessibleDescription('Wpisz godzinę jako gg:mm, np. 9:30.');
    await expect(page.locator('#when-time-msg')).toBeVisible();
    const s = await snapshot(page);
    expect(s.big).toBe('Termin trymowania musi być po toczeniu.');
    expect(s.save).toBe(false);
    // fixing it clears the flag while typing
    await time.fill('10:00');
    await expect(time).not.toHaveAttribute('aria-invalid');
    await expect(page.locator('#when-time-msg')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Zapisz tę pracę z planem' })).toBeVisible();
  });

  test('an invalid thrown time is flagged and falls back to now', async ({ page }) => {
    await openApp(page);
    const before = await snapshot(page);
    await setDateTime(page, 'Wytoczona', '2026-03-03T09:00');
    const time = page.locator('#thrown-time');
    await time.fill('abc');
    await time.press('Tab');
    await expect(time).toHaveAttribute('aria-invalid', 'true');
    expect(await snapshot(page)).toEqual(before);
  });
});

test.describe('number validation', () => {
  const POSITIVE = 'Wpisz wartość większą od zera.';
  const PERCENT = 'Wilgotność musi mieścić się w zakresie 0–100%.';
  const TEMP = 'Podaj temperaturę od -200 do 200 °C.';
  const FIX = 'Popraw zaznaczone pola, żeby policzyć termin.';

  /** Only the request to fix the flagged fields: no bars, no save button, no weight check. */
  async function expectBlocked(page: Page, text = FIX): Promise<void> {
    await expect(page.locator('#result .rec.err .big')).toHaveText(text);
    await expect(page.locator('#result .bar')).toHaveCount(0);
    await expect(page.locator('#savebtn')).toHaveCount(0);
    await expect(page.locator('#wout')).toBeEmpty();
  }

  async function expectFlagged(page: Page, input: Locator, message: string): Promise<void> {
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription(message);
    const id = await input.getAttribute('id');
    await expect(page.locator(`#${id}-msg`)).toBeVisible();
  }

  async function expectClear(page: Page, input: Locator): Promise<void> {
    await expect(input).not.toHaveAttribute('aria-invalid');
    await expect(input).not.toHaveAttribute('aria-describedby');
    const id = await input.getAttribute('id');
    await expect(page.locator(`#${id}-msg`)).toBeHidden();
    await expect(page.locator('#result .bar')).toHaveCount(5);
  }

  for (const [label, bad, message, good, night] of [
    ['Masa po toczeniu', '-500', POSITIVE, '500'],
    ['Masa po toczeniu', '0', POSITIVE, '0,1'],
    ['Grubość ścianki', '-6', POSITIVE, '6'],
    ['Grubość ścianki', '0', POSITIVE, '0,1'],
    ['Grubość dna', '0', POSITIVE, '9'],
    ['Masa teraz', '-100', POSITIVE, '480'],
    ['Wilgotność powietrza', '150', PERCENT, '100'],
    ['Wilgotność powietrza', '-20', PERCENT, '0'],
    ['Wilgotność nocą', '100,1', PERCENT, '100', true],
    ['Mokra przechowalnia: wilg.', '150', PERCENT, '88'],
    ['Temperatura w pracowni', '-300', TEMP, '-200'],
    ['Temperatura w pracowni', '1000', TEMP, '200'],
    ['Temperatura nocą (22–7)', '-200,1', TEMP, '-51', true],
    ['Mokra przechowalnia: temp.', '200,1', TEMP, '51'],
  ] as const satisfies readonly (readonly [Field, string, string, string, boolean?])[]) {
    test(`${label} "${bad}" is flagged and blocks the result; "${good}" clears it`, async ({
      page,
    }) => {
      await openApp(page);
      if (night) await setNight(page, true);
      const input = field(page, label);
      await input.fill(bad);
      await expectFlagged(page, input, message);
      await expectBlocked(page);
      await input.fill(good);
      await expectClear(page, input);
      await expect(page.getByRole('button', { name: 'Zapisz tę pracę z planem' })).toBeVisible();
    });
  }

  test('text that is not a number is flagged on leaving the field, not while typing', async ({
    page,
  }) => {
    await openApp(page);
    const input = field(page, 'Grubość ścianki');
    await input.fill('');
    await input.pressSequentially('-');
    await expect(input).not.toHaveAttribute('aria-invalid');
    await expect(page.locator('#result .bar')).toHaveCount(5);
    await input.fill('abc');
    await input.press('Tab');
    await expectFlagged(page, input, 'Wpisz liczbę, np. 6,5.');
    await expectBlocked(page);
    await input.fill('6,5');
    await expectClear(page, input);
  });

  test('an invalid field empties the weight check', async ({ page }) => {
    await openApp(page);
    await fill(page, 'Masa teraz', '480');
    await expect(page.locator('#wout .state')).toHaveCount(1);
    await fill(page, 'Masa po toczeniu', '-500');
    await expectBlocked(page);
    await fill(page, 'Masa po toczeniu', '500');
    await expect(page.locator('#wout .state')).toHaveCount(1);
  });

  for (const [label, bad, message] of [
    ['Wilgotność nocą', '150', PERCENT],
    ['Temperatura nocą (22–7)', 'abc', 'Wpisz liczbę, np. 6,5.'],
  ] as const) {
    test(`a flagged night field "${bad}" stops counting while the night switch is off`, async ({
      page,
    }) => {
      await openApp(page);
      await setNight(page, true);
      const input = field(page, label);
      await input.fill(bad);
      await input.press('Tab');
      await expectFlagged(page, input, message);
      await expectBlocked(page);
      await setNight(page, false);
      await expect(page.locator('#result .bar')).toHaveCount(5);
      await expect(page.locator('#savebtn')).toHaveCount(1);
      // flagged again when shown, also after a language switch while it was hidden
      await page.getByRole('button', { name: 'English' }).click();
      await expect(page.locator('#result .bar')).toHaveCount(5);
      await page.getByRole('button', { name: 'Polski' }).click();
      await setNight(page, true);
      await expectFlagged(page, input, message);
      await expectBlocked(page);
    });
  }

  test('empty fields fall back as before and are not flagged', async ({ page }) => {
    await openApp(page);
    for (const label of ['Masa po toczeniu', 'Grubość dna', 'Temperatura w pracowni'] as const) {
      await fill(page, label, '');
      await expect(field(page, label)).not.toHaveAttribute('aria-invalid');
    }
    await expect(page.locator('#result .bar')).toHaveCount(5);
    await expect(page.locator('[aria-invalid]')).toHaveCount(0);
  });

  test('the message follows the language switch', async ({ page }) => {
    await openApp(page);
    await fill(page, 'Masa po toczeniu', '-500');
    await fill(page, 'Temperatura w pracowni', 'abc');
    await field(page, 'Temperatura w pracowni').press('Tab');
    await page.getByRole('button', { name: 'English' }).click();
    await expectFlagged(page, page.locator('#mass'), 'Enter a value greater than zero.');
    await expectFlagged(page, page.locator('#temp'), 'Enter a number, e.g. 6.5.');
    await expectBlocked(page, 'Fix the highlighted fields to calculate the date.');
    await page.locator('#temp').fill('250');
    await expectFlagged(page, page.locator('#temp'), 'Enter a temperature from -200 to 200 °C.');
  });

  test('an invalid value present on load is flagged', async ({ page }) => {
    await openApp(page);
    // unreadable text is not flagged while typing; the tab's snapshot keeps it across the reload
    await fill(page, 'Wilgotność powietrza', 'abc');
    await expect(field(page, 'Wilgotność powietrza')).not.toHaveAttribute('aria-invalid');
    await page.reload();
    const input = field(page, 'Wilgotność powietrza');
    await expect(input).toHaveValue('abc');
    await expectFlagged(page, input, 'Wpisz liczbę, np. 6,5.');
    await expectBlocked(page);
  });

  test('the steppers move a flagged value only towards the range, and clear the flag once in it', async ({
    page,
  }) => {
    await openApp(page);
    const mass = field(page, 'Masa po toczeniu');
    await fill(page, 'Masa po toczeniu', '-5');
    await expectFlagged(page, mass, POSITIVE);
    await page.getByRole('button', { name: 'Zmniejsz: Masa po toczeniu', exact: true }).click();
    await expect(mass).toHaveValue('-5');
    await expectFlagged(page, mass, POSITIVE);
    await page.getByRole('button', { name: 'Zwiększ: Masa po toczeniu', exact: true }).click();
    await expect(mass).toHaveValue('10');
    await expectClear(page, mass);
    const rh = field(page, 'Wilgotność powietrza');
    await fill(page, 'Wilgotność powietrza', '101');
    await expectFlagged(page, rh, PERCENT);
    await rh.press('ArrowDown');
    await expect(rh).toHaveValue('100');
    await expectClear(page, rh);
  });
});

test.describe('date-time keyboard use', () => {
  test('Tab goes day → time → presets in each picker, and a value can be set without a mouse', async ({
    page,
  }) => {
    await openApp(page);
    await page.locator('#thrown-day-btn').focus();
    const order: string[] = [];
    for (let i = 0; i < 12; i++) {
      order.push(
        await page.evaluate(() => {
          const e = document.activeElement as HTMLElement;
          return e.id || e.textContent!.trim();
        }),
      );
      await page.keyboard.press('Tab');
    }
    expect(order).toEqual([
      'thrown-day-btn',
      'thrown-time',
      'teraz',
      'godzinę temu',
      'dziś rano',
      'wczoraj wieczorem',
      'when-day-btn',
      'when-time',
      'jutro',
      'za 2 dni',
      'za 3 dni',
      'za 5 dni',
    ]);

    // trim: one day later in the calendar, then a typed time, then a preset with Enter
    await page.locator('#when-day-btn').focus();
    await page.keyboard.press('Enter');
    // the calendar moves focus to the chosen day once it has rendered
    await expect(calendarDay(page, 'Chcę trymować', 6)).toBeFocused();
    await page.keyboard.press('ArrowRight');
    // focus moves to the new day after an async re-render; Enter before that picks the old day
    await expect(calendarDay(page, 'Chcę trymować', 7)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#when-day-btn')).toBeFocused();
    await expectDateTime(page, 'Chcę trymować', '2026-03-07T10:00');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Control+A');
    await page.keyboard.type('1530');
    await page.keyboard.press('Tab');
    await expectDateTime(page, 'Chcę trymować', '2026-03-07T15:30');
    await expect(page.locator(':focus')).toHaveText('jutro');
    await page.keyboard.press('Enter');
    await expectDateTime(page, 'Chcę trymować', '2026-03-05T10:00');
    await expect(page.locator('#quick .chip[aria-pressed="true"]')).toHaveText(['jutro']);
    // the focused control shows a ring
    const outline = await page
      .locator(':focus')
      .evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
    expect(outline).toBeGreaterThanOrEqual(2);
  });
});

test.describe('live recalculation', () => {
  test('every input change re-renders the result', async ({ page }) => {
    await openApp(page);
    const before = await snapshot(page);
    await choose(page, 'Kształt', 'closed');
    const after = await snapshot(page);
    expect(after.big).not.toBe(before.big);
    await choose(page, 'Kształt', 'cyl');
    expect(await snapshot(page)).toEqual(before);
  });

  test('the name field does not change the result', async ({ page }) => {
    await openApp(page);
    const before = await snapshot(page);
    await fill(page, 'Nazwa (opcjonalnie)', 'miski');
    expect(await snapshot(page)).toEqual(before);
  });

  test('night conditions only matter once night mode is on', async ({ page }) => {
    await openApp(page);
    const before = await snapshot(page);
    await setNight(page, true);
    expect((await snapshot(page)).bars).not.toEqual(before.bars);
  });

  test('result card shows a recommendation label and save button for a normal case', async ({
    page,
  }) => {
    await openApp(page);
    await expect(page.locator('#result .rec .k')).toHaveText('Rekomendacja');
    await expect(page.getByRole('button', { name: 'Zapisz tę pracę z planem' })).toBeVisible();
  });

  test('error card is labelled "Uwaga"', async ({ page }) => {
    await openApp(page);
    await setDateTime(page, 'Chcę trymować', '2026-03-01T10:00');
    await expect(page.locator('#result .rec .k')).toHaveText('Uwaga');
    await expect(page.getByRole('button', { name: 'Zapisz tę pracę z planem' })).toHaveCount(0);
  });

  test('alternatives are introduced by a caption', async ({ page }) => {
    await openApp(page);
    await expect(page.getByText('Inne sposoby na ten sam termin:')).toBeVisible();
    await setDateTime(page, 'Chcę trymować', '2026-03-04T11:00');
    await expect(page.getByText('Inne sposoby na ten sam termin:')).toHaveCount(0);
  });
});
