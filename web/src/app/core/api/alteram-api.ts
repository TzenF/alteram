import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Bubble, Category, EventDetail, EventFilters, EventSummary, FeedHealth } from './models';

/** Client for the Alteram API: the only place where the front calls HTTP. */
@Injectable({ providedIn: 'root' })
export class AlteramApi {
  private readonly http = inject(HttpClient);

  /** Lists the events active in the last `hours` that match the filters, most covered first. */
  events(filters: EventFilters = {}, hours = 48): Observable<EventSummary[]> {
    const params: Record<string, string | number> = { hours };
    for (const [name, value] of Object.entries(filters)) {
      if (value) {
        params[name] = value;
      }
    }
    return this.http.get<EventSummary[]>('/api/events', { params });
  }

  /** Lists the categories in display order. */
  categories(): Observable<Category[]> {
    return this.http.get<Category[]>('/api/categories');
  }

  /** Loads one event with its coverage by source and the sources that did not cover it. */
  event(id: string): Observable<EventDetail> {
    return this.http.get<EventDetail>(`/api/events/${encodeURIComponent(id)}`);
  }

  /** Lists every feed with its outlet, categories and fetch state. */
  sources(): Observable<FeedHealth[]> {
    return this.http.get<FeedHealth[]>('/api/sources');
  }

  /** Loads the reader's bubble over the last `days`. */
  bubble(days: number): Observable<Bubble> {
    return this.http.get<Bubble>('/api/bubble', { params: { days } });
  }

  /** Returns the link that logs a reading, then opens the original article. */
  openArticleUrl(articleId: string): string {
    return `/api/articles/${encodeURIComponent(articleId)}/open`;
  }
}
