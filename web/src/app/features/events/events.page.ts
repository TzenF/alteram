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
import { CoverageStrip } from '../../shared/coverage-strip/coverage-strip';

/** Front page: the events of the last 48 hours, the most covered first, optionally in one category. */
@Component({
  selector: 'app-events-page',
  imports: [RouterLink, CoverageStrip, CategoryNav],
  templateUrl: './events.page.html',
  styleUrl: './events.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsPage {
  private readonly api = inject(AlteramApi);
  private readonly categories = inject(Categories);

  /** The selected category, from the `category` query parameter. */
  readonly category = input<string | null>(null);

  /** The events, reloaded whenever the category changes. */
  private readonly events = toSignal(
    toObservable(this.category).pipe(
      switchMap((category) =>
        loaded(this.api.events(category ?? null)).pipe(
          startWith(LOADING as Loaded<EventSummary[]>),
        ),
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

  private readonly activeFeeds = computed(() => valueOr(this.feeds(), []).filter((f) => f.active));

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
