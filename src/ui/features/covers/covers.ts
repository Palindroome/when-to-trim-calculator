// Section 3 cover filter: the covering methods the planner may use, and how long the user can stay to change them.
import type { CoverId } from '../../../domain/covers';
import type { Formatter, Messages } from '../../../i18n';
import type { AppContext } from '../../context';
import { byId, esc } from '../../dom';
import { readStayHours, STAY_STOPS } from '../../form';
import { coverIcon, icon } from '../../icons';
import { type CatalogCover, coverLabel } from '../../render';
import * as customCovers from '../custom-covers/custom-covers';

/**
 * Check (ticked) and cross (unticked) icons of a cover pill, drawn as a badge on the cover's icon;
 * CSS shows the one matching the checkbox.
 */
const PILL_ICONS = icon('pillOn', 'ico on') + icon('pillOff', 'ico off');

const pills = (m: Messages, covers: readonly CatalogCover[]): string =>
  covers
    .map(
      (c) =>
        `<label class="pill"><input type="checkbox" data-cover="${c.id}" checked><span class="face"><span class="mark">${coverIcon(c, 'cover-ico')}${PILL_ICONS}</span>${esc(coverLabel(m, c))}</span></label>`,
    )
    .join('\n        ');

/** A stop of the stay slider in words; half hours in minutes, which `duration` would round. */
function stayText(m: Messages, fmt: Formatter, hours: number | undefined): string {
  if (hours === undefined) return m.covers.stayNone;
  if (hours === 0) return m.covers.stayNow;
  return hours % 1 ? m.format.minutes(hours * 60) : fmt.duration(hours);
}

const LAST_STOP = STAY_STOPS.length - 1;

/**
 * Legend under the slider: short names of the whole-hour stops and the ends, placed at their stops
 * (`--p`: the stop's share of the track). Half hours stay unnamed so the labels fit at 320 px.
 * Hidden from screen readers, which hear the stop from aria-valuetext.
 */
const scale = (m: Messages): string =>
  STAY_STOPS.map((h, i) => {
    if (h !== undefined && h % 1) return '';
    const text =
      h === undefined
        ? m.covers.stayScaleNone
        : h === 0
          ? m.covers.stayScaleNow
          : m.format.hours(h);
    return `<span data-stop="${i}" style="--p:${i / LAST_STOP}">${text}</span>`;
  }).join('');

export function markup(m: Messages, covers: readonly CatalogCover[]): string {
  return `<div class="stay"><label for="stay">${m.covers.stayLabel}</label>
      <span class="stay-value" id="stay-value" aria-hidden="true"></span>
      <input type="range" id="stay" min="0" max="${LAST_STOP}" step="1" value="${LAST_STOP}" list="stay-stops" aria-describedby="stay-hint">
      <div class="stay-scale" aria-hidden="true">${scale(m)}</div>
      <datalist id="stay-stops">${STAY_STOPS.map((_, i) => `<option value="${i}"></option>`).join('')}</datalist>
      <p class="muted" id="stay-hint">${m.covers.stayHint}</p></div>
    <fieldset class="covers" id="covers">
      <legend>${m.covers.filterTitle}</legend>
      ${customCovers.jumpMarkup}
      <div class="opts">
        ${pills(m, covers)}
      </div>
      <p class="muted" id="covers-hint">${m.covers.filterHint}</p>
      <p class="muted hide" id="covers-last" aria-live="polite">${m.covers.filterLastOne}</p>
    </fieldset>`;
}

const boxes = (root: HTMLElement): NodeListOf<HTMLInputElement> =>
  root.querySelectorAll<HTMLInputElement>('input[data-cover]');

/** The last ticked cover cannot be unticked: disable it and show why. */
function sync(root: HTMLElement): void {
  const ticked = [...boxes(root)].filter((b) => b.checked);
  boxes(root).forEach((b) => {
    b.disabled = ticked.length === 1 && b.checked;
  });
  byId('covers-last').classList.toggle('hide', ticked.length !== 1);
}

/** Ticks exactly the `allowed` covers (after a language switch). */
export function restore(root: HTMLElement, allowed: readonly CoverId[]): void {
  boxes(root).forEach((b) => {
    b.checked = allowed.includes(b.dataset.cover as CoverId);
  });
}

/**
 * Rebuilds the pills after the catalog changed: unticked covers stay unticked, a new cover is
 * ticked, and if nothing ticked is left (the only ticked cover was removed) every cover is ticked.
 */
export function refresh(root: HTMLElement, m: Messages, covers: readonly CatalogCover[]): void {
  const unticked = [...boxes(root)].filter((b) => !b.checked).map((b) => b.dataset.cover);
  root.querySelector('#covers .opts')!.innerHTML = pills(m, covers);
  const left = covers.map((c) => c.id).filter((id) => !unticked.includes(id));
  if (left.length) restore(root, left);
  sync(root);
}

export function mount(root: HTMLElement, ctx: AppContext): void {
  sync(root);
  byId('covers').addEventListener('input', () => {
    sync(root);
    ctx.compute();
  });
  const stay = byId<HTMLInputElement>('stay');
  // the value label and aria-valuetext name the stop; also after a restored value
  const showStay = (): void => {
    const text = stayText(ctx.view.m, ctx.view.fmt, readStayHours());
    byId('stay-value').textContent = text;
    stay.setAttribute('aria-valuetext', text);
  };
  showStay();
  stay.addEventListener('input', () => {
    showStay();
    ctx.compute();
  });
}
