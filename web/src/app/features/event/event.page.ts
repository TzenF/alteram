import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { startWith, switchMap } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { EventDetail } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { formatDelay, languageList, languageName } from '../../core/format';
import { LOADING, Loaded, loaded } from '../../core/loaded';
import { CoverageStrip } from '../../shared/coverage-strip/coverage-strip';

/** One event: who covered it, in which order, and which followed sources did not. */
@Component({
  selector: 'app-event-page',
  imports: [RouterLink, CoverageStrip],
  templateUrl: './event.page.html',
  styleUrl: './event.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventPage {
  private readonly api = inject(AlteramApi);
  protected readonly categories = inject(Categories);

  /** The event id, from the route. */
  readonly id = input.required<string>();

  /** The event, reloaded whenever the id changes. */
  protected readonly event = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) => loaded(this.api.event(id)).pipe(startWith(LOADING as Loaded<EventDetail>))),
    ),
    { initialValue: LOADING as Loaded<EventDetail> },
  );

  /** How many outlets were expected to cover it: those that did plus those that did not. */
  protected readonly followed = computed(() => {
    const event = this.event();
    return event.state === 'ready'
      ? event.value.sources.length + event.value.missing_sources.length
      : 0;
  });

  protected readonly formatDelay = formatDelay;
  protected readonly languageList = languageList;
  protected readonly languageName = languageName;

  /** Returns the link that logs a reading, then opens the article. */
  protected openUrl(articleId: string): string {
    return this.api.openArticleUrl(articleId);
  }
}
