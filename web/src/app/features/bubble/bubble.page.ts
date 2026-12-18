import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { startWith, switchMap } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { Bubble } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { countryName, languageName, mediaTypeName } from '../../core/format';
import { LOADING, Loaded, loaded } from '../../core/loaded';
import { CoverageStory } from '../../shared/coverage-story/coverage-story';
import { CoverageTile } from '../../shared/coverage-tile/coverage-tile';
import { ShareBars } from '../../shared/share-bars/share-bars';
import { concentration, topicGap } from './bubble-summary';
import { OutletBlocks } from './outlet-blocks/outlet-blocks';
import { OutletCut } from './outlet-cut/outlet-cut';
import { TopicBlocks } from './topic-blocks/topic-blocks';

/** Under this many readings, the page says so and draws no conclusion on topics. */
export const FEW_READINGS = 20;

/** The reader's bubble: how diverse their reading is, what they read compared with what exists, what they missed. */
@Component({
  selector: 'app-bubble-page',
  imports: [
    RouterLink,
    CoverageTile,
    CoverageStory,
    ShareBars,
    OutletBlocks,
    OutletCut,
    TopicBlocks,
  ],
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

  /** The bubble once loaded, or null. */
  protected readonly data = computed(() => {
    const bubble = this.bubble();
    return bubble.state === 'ready' ? bubble.value : null;
  });

  /** How many outlets are followed. */
  protected readonly followed = computed(() => {
    const bubble = this.data();
    return bubble ? bubble.opened.length + bubble.not_opened.length : 0;
  });

  /** Whether there are too few readings for the figures to mean much. */
  protected readonly few = computed(() => (this.data()?.reading_count ?? 0) < FEW_READINGS);

  /** Which outlets make up the reading. */
  protected readonly concentration = computed(() => {
    const bubble = this.data();
    return bubble ? concentration(bubble) : null;
  });

  /** The topics read too much and too little; null while there are few readings. */
  protected readonly gap = computed(() => {
    const bubble = this.data();
    return bubble && !this.few() ? topicGap(bubble.categories) : null;
  });

  /** Labels for each dimension's values. */
  protected readonly categoryLabel = (slug: string): string =>
    slug === 'none' ? 'No category' : this.categories.label(slug);
  protected readonly languageLabel = languageName;
  protected readonly mediaTypeLabel = mediaTypeName;
  protected readonly countryLabel = countryName;

  /** Returns the diversity on a 0 to 100 scale. */
  protected score(diversity: number): number {
    return Math.round(diversity * 100);
  }

  /** Returns a category as it reads inside a sentence: "tech", "world news", "film & TV". */
  protected topic(slug: string): string {
    const label = this.categories.label(slug);
    return slug === 'world' ? 'world news' : label.charAt(0).toLowerCase() + label.slice(1);
  }
}
