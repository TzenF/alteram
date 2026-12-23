import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AlteramApi } from '../../core/api/alteram-api';
import { of, startWith, switchMap } from 'rxjs';
import { EventDetail, EventSummary, FeedHealth } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { absences, absentName, coverage, whoWasFirst } from '../../core/coverage';
import { HeadlinePipe } from '../../core/headline.pipe';
import { LOADING, Loaded, loaded, valueOr } from '../../core/loaded';
import { CategoryNav } from '../../shared/category-nav/category-nav';
import { EventFilters } from '../../shared/event-filters/event-filters';
import { CoverageStory } from '../../shared/coverage-story/coverage-story';
import { CoverageTile } from '../../shared/coverage-tile/coverage-tile';
import { SaveButton } from '../../shared/save-button/save-button';

/** How many stories follow the lead as large tiles. */
const TILES = 6;

/** How many absent outlets are named beside the lead. */
const NAMES = 15;

/** Front page: the events of the last 48 hours, the most covered first, optionally in one category. */
@Component({
  selector: 'app-events-page',
  imports: [
    RouterLink,
    HeadlinePipe,
    CoverageTile,
    CoverageStory,
    CategoryNav,
    EventFilters,
    SaveButton,
  ],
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

  /** How the lead was covered. */
  protected readonly leadCoverage = computed(() => {
    const lead = this.lead();
    return lead ? coverage(lead) : null;
  });

  /** The lead's detail, loaded after the list, to name the outlets that had nothing. */
  private readonly leadDetail = toSignal(
    toObservable(computed(() => this.lead()?.id ?? null)).pipe(
      switchMap((id) =>
        id
          ? loaded(this.api.event(id)).pipe(startWith(LOADING as Loaded<EventDetail>))
          : of(LOADING as Loaded<EventDetail>),
      ),
    ),
    { initialValue: LOADING as Loaded<EventDetail> },
  );

  /** Who was first on the lead, once its detail is loaded. */
  protected readonly first = computed(() => {
    const detail = this.leadDetail();
    return detail.state === 'ready' ? whoWasFirst(detail.value.first_sources) : '';
  });

  /** The outlets absent from the lead, or null until its detail is loaded. */
  protected readonly absent = computed(() => {
    const detail = this.leadDetail();
    return detail.state === 'ready' ? absences(detail.value.missing_sources) : null;
  });

  /** Every outlet that had nothing on the lead. */
  private readonly silent = computed(() => this.absent()?.silent ?? []);

  /** The absent outlets to name. */
  protected readonly named = computed(() => this.silent().slice(0, NAMES));

  /** How many absent outlets are not named. */
  protected readonly unnamed = computed(() => Math.max(this.silent().length - NAMES, 0));

  /** The next stories, as large tiles. */
  protected readonly tiles = computed(() => this.list().slice(1, 1 + TILES));

  /** The other events. */
  protected readonly rest = computed(() => this.list().slice(1 + TILES));

  /** Every feed (empty until loaded), for the filter menus. */
  protected readonly feedList = computed(() => valueOr(this.feeds(), []));

  /** The selected category's label, for the empty notice. */
  protected readonly categoryLabel = computed(() => {
    const category = this.category();
    return category ? this.categories.label(category) : null;
  });

  protected readonly absentName = absentName;
}
