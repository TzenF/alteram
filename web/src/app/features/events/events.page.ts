import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AlteramApi } from '../../core/api/alteram-api';
import { startWith, switchMap } from 'rxjs';
import { EventSummary, FeedHealth } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { languageList } from '../../core/format';
import { LOADING, Loaded, loaded, valueOr } from '../../core/loaded';
import { CategoryNav } from '../../shared/category-nav/category-nav';
import { EventFilters } from '../../shared/event-filters/event-filters';
import { CoverageStrip } from '../../shared/coverage-strip/coverage-strip';

/** Front page: the events of the last 48 hours, the most covered first, optionally in one category. */
@Component({
  selector: 'app-events-page',
  imports: [RouterLink, CoverageStrip, CategoryNav, EventFilters],
  templateUrl: './events.page.html',
  styleUrl: './events.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsPage {
  private readonly api = inject(AlteramApi);
  private readonly categories = inject(Categories);

  /** The filters, from the query parameters of the same names. */
  readonly category = input<string | null>(null);
  readonly country = input<string | null>(null);
  readonly language = input<string | null>(null);
  readonly media_type = input<string | null>(null);

  /** Every filter together, so that the list reloads once when one changes. */
  private readonly filters = computed(() => ({
    category: this.category() ?? null,
    country: this.country() ?? null,
    language: this.language() ?? null,
    media_type: this.media_type() ?? null,
  }));

  /** Whether an outlet filter (country, language, media type) is set. */
  protected readonly outletFiltered = computed(
    () => !!(this.country() || this.language() || this.media_type()),
  );

  /** The events, reloaded whenever a filter changes. */
  private readonly events = toSignal(
    toObservable(this.filters).pipe(
      switchMap((filters) =>
        loaded(this.api.events(filters)).pipe(startWith(LOADING as Loaded<EventSummary[]>)),
      ),
    ),
    { initialValue: LOADING as Loaded<EventSummary[]> },
  );
  private readonly feeds = toSignal(loaded(this.api.sources()), {
    initialValue: LOADING as Loaded<FeedHealth[]>,
  });

  /** Loading, error or ready, for the whole page. */
  protected readonly state = computed(() => this.events().state);

  /** Every event, most covered first (empty until loaded). */
  private readonly list = computed(() => valueOr(this.events(), []));

  /** The most covered event, set like a front page. */
  protected readonly lead = computed(() => this.list()[0] ?? null);

  /** The other events. */
  protected readonly rest = computed(() => this.list().slice(1));

  /** Every feed (empty until loaded), for the filter menus. */
  protected readonly feedList = computed(() => valueOr(this.feeds(), []));

  private readonly activeFeeds = computed(() => this.feedList().filter((f) => f.active));

  /** How many outlets are followed. */
  protected readonly outlets = computed(() => new Set(this.activeFeeds().map((f) => f.name)).size);

  /** How many feeds are followed. */
  protected readonly feedCount = computed(() => this.activeFeeds().length);

  /** How many feeds failed at their last fetch. */
  protected readonly failing = computed(
    () => this.activeFeeds().filter((f) => f.last_error).length,
  );

  /** The selected category's label, for the empty notice. */
  protected readonly categoryLabel = computed(() => {
    const category = this.category();
    return category ? this.categories.label(category) : null;
  });

  /** Today's date, as a newspaper would print it. */
  protected readonly today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  protected readonly languageList = languageList;

  /** Returns how many outlets expected to cover an event did not. */
  protected missing(event: EventSummary): number {
    return Math.max(event.expected_count - event.source_count, 0);
  }
}
