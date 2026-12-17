import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { startWith, switchMap } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { Bubble } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { languageName, mediaTypeName, percent } from '../../core/format';
import { LOADING, Loaded, loaded } from '../../core/loaded';
import { CoverageStrip } from '../../shared/coverage-strip/coverage-strip';
import { ShareBars } from '../../shared/share-bars/share-bars';

/** Under this many readings, the page warns that its figures do not mean much yet. */
export const FEW_READINGS = 20;

/** The reader's bubble: how diverse their reading is, what they read compared with what exists, what they missed. */
@Component({
  selector: 'app-bubble-page',
  imports: [RouterLink, CoverageStrip, ShareBars],
  templateUrl: './bubble.page.html',
  styleUrl: './bubble.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BubblePage {
  private readonly api = inject(AlteramApi);
  private readonly categories = inject(Categories);

  /** The period in days, from the `days` query parameter: 7 or 30. */
  readonly days = input<string | null>(null);

  /** The period actually shown. */
  protected readonly period = computed(() => (this.days() === '30' ? 30 : 7));

  /** The bubble, reloaded whenever the period changes. */
  protected readonly bubble = toSignal(
    toObservable(this.period).pipe(
      switchMap((days) => loaded(this.api.bubble(days)).pipe(startWith(LOADING as Loaded<Bubble>))),
    ),
    { initialValue: LOADING as Loaded<Bubble> },
  );

  protected readonly fewReadings = FEW_READINGS;
  protected readonly percent = percent;

  /** Labels for each dimension's values. */
  protected readonly categoryLabel = (slug: string): string =>
    slug === 'none' ? 'No category' : this.categories.label(slug);
  protected readonly languageLabel = languageName;
  protected readonly mediaTypeLabel = mediaTypeName;
  protected readonly countryLabel = (code: string): string => code;

  /** Returns the diversity on a 0 to 100 scale. */
  protected score(diversity: number): number {
    return Math.round(diversity * 100);
  }
}
