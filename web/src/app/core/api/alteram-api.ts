import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EventDetail, EventSummary, SourceHealth } from './models';

/** Client for the Alteram API: the only place where the front calls HTTP. */
@Injectable({ providedIn: 'root' })
export class AlteramApi {
  private readonly http = inject(HttpClient);

  /** Lists the events active in the last `hours`, most covered first. */
  events(hours = 48): Observable<EventSummary[]> {
    return this.http.get<EventSummary[]>('/api/events', { params: { hours } });
  }

  /** Loads one event with its coverage by source and the sources that did not cover it. */
  event(id: string): Observable<EventDetail> {
    return this.http.get<EventDetail>(`/api/events/${encodeURIComponent(id)}`);
  }

  /** Lists every source with its fetch state. */
  sources(): Observable<SourceHealth[]> {
    return this.http.get<SourceHealth[]>('/api/sources');
  }

  /** Returns the link that logs a reading, then opens the original article. */
  openArticleUrl(articleId: string): string {
    return `/api/articles/${encodeURIComponent(articleId)}/open`;
  }
}
