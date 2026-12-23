import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { startWith, switchMap } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { EventDetail, SourceCoverage } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { countryCoverage } from '../../core/country-coverage';
import { absences, absentName, coverage, whoWasFirst } from '../../core/coverage';
import { DEMO } from '../../core/demo';
import { HeadlinePipe } from '../../core/headline.pipe';
import { LOADING, Loaded, loaded } from '../../core/loaded';
import { SaveButton } from '../../shared/save-button/save-button';
import { CountryTiles } from './country-tiles/country-tiles';
import { OutletHeadline } from './outlet-headline/outlet-headline';

/** One event: who ran it and with which headlines, who had nothing, and the coverage by country. */
@Component({
  selector: 'app-event-page',
  imports: [RouterLink, HeadlinePipe, OutletHeadline, CountryTiles, SaveButton],
  templateUrl: './event.page.html',
  styleUrl: './event.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventPage {
  private readonly api = inject(AlteramApi);
  private readonly tab = inject(Title);
  protected readonly categories = inject(Categories);
  protected readonly demo = inject(DEMO);

  /** The event id, from the route. */
  readonly id = input.required<string>();

  /** The event, reloaded whenever the id changes. */
  protected readonly event = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) => loaded(this.api.event(id)).pipe(startWith(LOADING as Loaded<EventDetail>))),
    ),
    { initialValue: LOADING as Loaded<EventDetail> },
  );

  /** The event once loaded, or null. */
  protected readonly detail = computed(() => {
    const event = this.event();
    return event.state === 'ready' ? event.value : null;
  });

  /** The outlets whose headlines differ the most, in the order the API picked them. */
  protected readonly contrasting = computed(() => {
    const event = this.detail();
    return (event?.headlines ?? [])
      .map((id) => event?.sources.find((s) => s.articles[0].id === id))
      .filter((s): s is SourceCoverage => !!s);
  });

  /** The other outlets that ran it, in the order they published. */
  protected readonly others = computed(() =>
    (this.detail()?.sources ?? []).filter((s) => !this.contrasting().includes(s)),
  );

  /** The coverage by country, or null when there is a single one. */
  protected readonly countries = computed(() => {
    const event = this.detail();
    return event ? countryCoverage(event) : null;
  });

  constructor() {
    // The route can only say "Event": tabs, history and bookmarks need the headline.
    effect(() => {
      const event = this.detail();
      if (event) {
        this.tab.setTitle(`${event.title} – Alteram`);
      }
    });
  }

  protected readonly coverage = coverage;
  protected readonly absences = absences;
  protected readonly whoWasFirst = whoWasFirst;
  protected readonly absentName = absentName;
}
