import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { FeedHealth } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { DEMO } from '../../core/demo';
import { Session } from '../../core/session';
import { countryName, languageName, mediaTypeName } from '../../core/format';
import { LOADING, Loaded, loaded, valueOr } from '../../core/loaded';
import { ShareBlocks } from '../../shared/share-blocks/share-blocks';
import { CategoryBlocks } from './category-blocks/category-blocks';
import { FailingFeeds } from './failing-feeds/failing-feeds';
import { FeedForm } from './feed-form/feed-form';
import { FeedRow } from './feed-row/feed-row';
import { categoryCounts, countOutlets, countrySpread, outletsIn } from './sources-summary';

/** The outlets followed: by category and country, the state of their feeds; add, edit, deactivate. */
@Component({
  selector: 'app-sources-page',
  imports: [CategoryBlocks, FailingFeeds, FeedForm, FeedRow, ShareBlocks],
  templateUrl: './sources.page.html',
  styleUrl: './sources.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourcesPage {
  private readonly api = inject(AlteramApi);
  protected readonly categories = inject(Categories);

  private readonly session = inject(Session);
  protected readonly demo = inject(DEMO);

  /** The list is shared by every reader: only the owner can change it. */
  protected readonly isOwner = computed(() => this.session.me()?.is_owner ?? false);

  /** The category to list, from the `category` query parameter; the first one by default. */
  readonly category = input<string | null>(null);

  /** Bumped after every change, to reload the feeds. */
  private readonly version = signal(0);

  protected readonly sources = toSignal(
    toObservable(this.version).pipe(switchMap(() => loaded(this.api.sources()))),
    { initialValue: LOADING as Loaded<FeedHealth[]> },
  );

  /** Every feed, inactive ones included. */
  protected readonly feeds = computed(() => valueOr(this.sources(), []));

  protected readonly active = computed(() => this.feeds().filter((f) => f.active));
  protected readonly failing = computed(() => this.active().filter((f) => f.last_error));
  protected readonly outletCount = computed(() => countOutlets(this.active()));
  protected readonly spread = computed(() => countrySpread(this.active()));

  /** The categories with their number of outlets. */
  protected readonly counts = computed(() => categoryCounts(this.feeds(), this.categories.all()));

  /** The category listed. */
  protected readonly current = computed(
    () => this.counts().find((c) => c.slug === this.category()) ?? this.counts().at(0) ?? null,
  );

  /** The outlets of the category listed, with their feeds in it. */
  protected readonly outlets = computed(() => {
    const current = this.current();
    return current ? outletsIn(this.feeds(), current.slug) : [];
  });

  /** The title of the list: "22 outlets in tech". */
  protected readonly listTitle = computed(() => {
    const current = this.current();
    if (!current) {
      return '';
    }
    const { outlets, slug } = current;
    const one = outlets === 1;
    return slug === 'general'
      ? `${outlets} ${one ? 'front page' : 'front pages'}`
      : `${outlets} ${one ? 'outlet' : 'outlets'} in ${this.categories.inSentence(slug)}`;
  });

  /** How many countries the outlets are in. */
  protected readonly countryCount = computed(
    () => new Set(this.active().map((f) => f.country)).size,
  );

  /** Reloads the feeds (after one was added or changed). */
  protected reload(): void {
    this.version.update((v) => v + 1);
  }

  /** Describes an outlet from one of its feeds: "UK, in English, newspaper". */
  protected describe(feed: FeedHealth): string {
    const language = languageName(feed.language);
    return `${countryName(feed.country)}, in ${language}, ${mediaTypeName(feed.media_type)}`;
  }
}
