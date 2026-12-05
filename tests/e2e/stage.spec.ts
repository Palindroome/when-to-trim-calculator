// Wording for the chosen target stage: soft (handles), trim, hard (carving).
import { expect, type Page, test } from '@playwright/test';
import { choose, fill, openApp, setDateTime } from './helpers';

const legend = (page: Page) => page.locator('#when-legend');
const summary = (page: Page) => page.locator('main > section[data-step] .summary').nth(2);
const saveBtn = (page: Page) => page.getByRole('button', { name: 'Zapisz tę pracę z planem' });

/** Visible page text without the app name and the stage choices themselves. */
const visibleText = (page: Page) =>
  page.evaluate(() =>
    document.body.innerText.replaceAll('Kiedy trymować?', '').replaceAll('Trymowanie', ''),
  );

const STAGES = [
  {
    id: 'soft',
    when: 'Chcę doklejać ucha',
    schedule: 'Wytoczona śr 4.03 09:00 · doklejanie uch',
    empty: 'gdy będziesz doklejać ucha',
    tip: 'przed doklejaniem uch sprawdź',
    prompt: 'Doklejam teraz ucha i jest:',
    // target 5% of 500 g
    inWindow: ['475', 'jest w oknie doklejania uch. Jeśli doklejasz później'],
    tooHard: 'za twarda na doklejanie uch',
    deadline: 'Termin doklejania uch musi być po toczeniu.',
    en: 'Attach handles at',
  },
  {
    id: 'hard',
    when: 'Chcę rzeźbić',
    schedule: 'Wytoczona śr 4.03 09:00 · rzeźbienie',
    empty: 'gdy będziesz ją rzeźbić',
    tip: 'przed rzeźbieniem sprawdź',
    prompt: 'Rzeźbię teraz i jest:',
    // target 8% of 500 g
    inWindow: ['460', 'jest w oknie rzeźbienia. Jeśli rzeźbisz później'],
    tooHard: 'za twarda na rzeźbienie',
    deadline: 'Termin rzeźbienia musi być po toczeniu.',
    en: 'Carve at',
  },
] as const;

test.describe('stage wording', () => {
  for (const s of STAGES) {
    test(`${s.id}: every stage-dependent text follows the stage, none mentions trimming`, async ({
      page,
    }) => {
      await openApp(page);
      await expect(legend(page)).toHaveText('Chcę trymować');
      await choose(page, 'Na co ma być gotowa', s.id);
      await expect(legend(page)).toHaveText(s.when);
      await expect(page.getByRole('textbox', { name: `${s.when} Godzina` })).toBeVisible();
      await expect(summary(page)).toContainText(s.schedule);
      await expect(page.locator('#pieces')).toContainText(s.empty);

      // thick closed form: the base tip
      await choose(page, 'Kształt', 'closed');
      await fill(page, 'Grubość dna', '20');
      await expect(page.locator('#result .tip')).toContainText([s.tip]);

      await fill(page, 'Masa teraz', s.inWindow[0]);
      await expect(page.locator('#wout')).toContainText(s.inWindow[1]);
      await saveBtn(page).click();
      await expect(page.locator('#pieces .piece')).toContainText(s.prompt);

      // the explainer is open too, so its text is checked as well
      await page.getByText('Jak to liczy – krok po kroku').click();
      expect(await visibleText(page)).not.toMatch(/trym/i);

      await fill(page, 'Masa teraz', '300');
      await expect(page.locator('#wout')).toContainText(s.tooHard);
      await setDateTime(page, 'Chcę trymować', '2026-03-01T10:00');
      await expect(page.locator('#result .rec.err .big')).toHaveText(s.deadline);
      expect(await visibleText(page)).not.toMatch(/trym/i);

      // the legend follows a language switch
      await page.locator('[data-lang="en"]').click();
      await expect(legend(page)).toHaveText(s.en);
    });
  }

  test('each saved piece keeps the prompt of its own stage; old pieces read as trimming', async ({
    page,
  }) => {
    const piece = {
      id: 'a',
      name: 'kubki',
      start: Date.parse('2026-03-03T12:00:00+01:00'),
      mass: 500,
      lossPct: 6,
      plan: [{ w: 'open', h: null }],
      label: 'Zostaw odkrytą od razu.',
      dom: 'open',
      predH: 30,
      calUsed: 1,
      ws: 20,
      we: 40,
      fb: null,
    };
    await openApp(page, {
      storage: JSON.stringify({
        pieces: [
          { ...piece, id: 'a', stage: 'soft' },
          { ...piece, id: 'b', stage: 'hard' },
          { ...piece, id: 'c' },
        ],
      }),
    });
    const prompts = page.locator('#pieces .piece .fb .muted');
    await expect(prompts).toHaveText([
      'Doklejam teraz ucha i jest:',
      'Rzeźbię teraz i jest:',
      'Trymuję teraz i jest:',
    ]);
    // the form's stage does not reword saved pieces
    await choose(page, 'Na co ma być gotowa', 'hard');
    await expect(prompts).toHaveText([
      'Doklejam teraz ucha i jest:',
      'Rzeźbię teraz i jest:',
      'Trymuję teraz i jest:',
    ]);
  });
});
