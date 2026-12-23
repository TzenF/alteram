import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, startWith, switchMap } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { Bubble, Recommendations } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { DEMO } from '../../core/demo';
import { countryName, languageName, mediaTypeName } from '../../core/format';
import { LOADING, Loaded, loaded } from '../../core/loaded';
import { CoverageStory } from '../../shared/coverage-story/coverage-story';
import { CoverageTile } from '../../shared/coverage-tile/coverage-tile';
import { ShareBlocks } from '../../shared/share-blocks/share-blocks';
import { ShareBars } from '../../shared/share-bars/share-bars';
import { BlindSpots } from './blind-spots/blind-spots';
import { OTHER_COUNTRIES, concentration, mainCountries, topicGap } from './bubble-summary';
import { OtherSides } from './other-sides/other-sides';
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
    ShareBlocks,
    OutletCut,
    TopicBlocks,
    OtherSides,
    BlindSpots,
  ],
  templateUrl: './bubble.page.html',
  styleUrl: './bubble.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BubblePage {
  private readonly api = inject(AlteramApi);
  protected readonly categories = inject(Categories);

  /** In the online demo, the readings are made up. */
  protected readonly sample = inject(DEMO) !== null;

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

  /** Asks for the recommendations again, after a topic was declined or accepted. */
  protected readonly refresh = new Subject<void>();

  /** What to open to leave the bubble; it has its own period, and its failure leaves the rest of the page. */
  protected readonly recommendations = toSignal(
    this.refresh.pipe(
      startWith(undefined),
      switchMap(() => loaded(this.api.recommendations())),
    ),
    { initialValue: LOADING as Loaded<Recommendations> },
  );

  /** The big stories missed, without those suggested just above. */
  protected readonly missed = computed(() => {
    const request = this.recommendations();
    const spots = request.state === 'ready' ? request.value.blind_spots : [];
    const suggested = new Set(spots.flatMap((spot) => spot.stories.map((s) => s.event.id)));
    return (this.data()?.missed ?? []).filter((event) => !suggested.has(event.id));
  });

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
  protected readonly countryLabel = (code: string): string =>
    code === OTHER_COUNTRIES ? 'Other countries' : countryName(code);

  /** The countries to compare, the smallest together. */
  protected readonly mainCountries = mainCountries;

  /** How many outlets the reading amounts to, and why; null without readings. */
  protected readonly variety = computed(() => {
    const bubble = this.data();
    if (!bubble?.equal_outlets) {
      return null;
    }
    const count = Math.round(bubble.equal_outlets);
    const opened = bubble.opened.length;
    if (opened < 2) {
      return { count, reason: 'Everything you read comes from the same outlet.' };
    }
    const reason =
      count < opened
        ? `You opened ${opened}, some far more than others: that is as varied as reading ${count === 1 ? 'a single one' : `${count} equally`}.`
        : `You opened ${opened} and read them about equally.`;
    return { count, reason };
  });
}
