import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AlteramApi } from '../../core/api/alteram-api';
import { EventSummary, SourceHealth } from '../../core/api/models';
import { languageList } from '../../core/format';
import { LOADING, Loaded, loaded, valueOr } from '../../core/loaded';
import { CoverageStrip } from '../../shared/coverage-strip/coverage-strip';

/** Front page: the events of the last 48 hours, the most covered first. */
@Component({
  selector: 'app-events-page',
  imports: [RouterLink, CoverageStrip],
  templateUrl: './events.page.html',
  styleUrl: './events.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsPage {
  private readonly api = inject(AlteramApi);

  private readonly events = toSignal(loaded(this.api.events()), {
    initialValue: LOADING as Loaded<EventSummary[]>,
  });
  private readonly sources = toSignal(loaded(this.api.sources()), {
    initialValue: LOADING as Loaded<SourceHealth[]>,
  });

  /** Loading, error or ready, for the whole page. */
  protected readonly state = computed(() => this.events().state);

  /** Every event, most covered first (empty until loaded). */
  private readonly list = computed(() => valueOr(this.events(), []));

  /** The most covered event, set like a front page. */
  protected readonly lead = computed(() => this.list()[0] ?? null);

  /** The other events. */
  protected readonly rest = computed(() => this.list().slice(1));

  /** How many active sources are followed: the length of every coverage strip. */
  protected readonly followed = computed(
    () => valueOr(this.sources(), []).filter((s) => s.active).length,
  );

  /** How many active sources answered at their last fetch. */
  protected readonly answering = computed(
    () => valueOr(this.sources(), []).filter((s) => s.active && !s.last_error).length,
  );

  /** Today's date, as a newspaper would print it. */
  protected readonly today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  protected readonly languageList = languageList;

  /** Returns the number of followed sources that did not cover an event. */
  protected missing(event: EventSummary): number {
    return Math.max(this.followed() - event.source_count, 0);
  }
}
