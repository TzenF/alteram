import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Bubble,
  Category,
  EventDetail,
  EventFilters,
  EventSummary,
  FeedCheck,
  FeedCreate,
  FeedHealth,
  FeedUpdate,
  Me,
  Recommendations,
  SavedItems,
  SavedKind,
  Welcome,
} from './models';

/** Client for the Alteram API: the only place where the front calls HTTP. */
@Injectable({ providedIn: 'root' })
export class AlteramApi {
  protected readonly http = inject(HttpClient);

  /** Tells who is signed in: null if nobody is. */
  me(): Observable<Me | null> {
    return this.http.get<Me | null>('/api/auth/me');
  }

  /** Creates an account and signs it in. */
  signUp(name: string, password: string): Observable<Me> {
    return this.http.post<Me>('/api/auth/sign-up', { name, password });
  }

  /** Signs in to an account. */
  signIn(name: string, password: string): Observable<Me> {
    return this.http.post<Me>('/api/auth/sign-in', { name, password });
  }

  /** Signs out. */
  signOut(): Observable<void> {
    return this.http.post<void>('/api/auth/sign-out', null);
  }

  /** Loads what visitors see before signing in. */
  welcome(): Observable<Welcome> {
    return this.http.get<Welcome>('/api/welcome');
  }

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

  /** Tries a feed address once and says what it returned. */
  checkFeed(url: string): Observable<FeedCheck> {
    return this.http.post<FeedCheck>('/api/feeds/check', { url });
  }

  /** Adds a feed to an outlet, created if new. */
  addFeed(feed: FeedCreate): Observable<{ id: string }> {
    return this.http.post<{ id: string }>('/api/feeds', feed);
  }

  /** Changes a feed: active state, language or categories. */
  updateFeed(id: string, changes: FeedUpdate): Observable<void> {
    return this.http.patch<void>(`/api/feeds/${encodeURIComponent(id)}`, changes);
  }

  /** Loads the reader's bubble over the last `days`. */
  bubble(days: number): Observable<Bubble> {
    return this.http.get<Bubble>('/api/bubble', { params: { days } });
  }

  /** Suggests what to open to leave one's bubble. */
  recommendations(): Observable<Recommendations> {
    return this.http.get<Recommendations>('/api/recommendations');
  }

  /** Stops suggesting a topic. */
  declineTopic(slug: string): Observable<void> {
    return this.http.put<void>(`/api/recommendations/declined/${encodeURIComponent(slug)}`, null);
  }

  /** Suggests a topic again. */
  acceptTopic(slug: string): Observable<void> {
    return this.http.delete<void>(`/api/recommendations/declined/${encodeURIComponent(slug)}`);
  }

  /** Lists what the reader keeps for later, and what they read of it in the last 30 days. */
  saved(): Observable<SavedItems> {
    return this.http.get<SavedItems>('/api/saved');
  }

  /** Keeps an event or an article for later. */
  save(kind: SavedKind, id: string): Observable<void> {
    return this.http.put<void>(`/api/saved/${kind}/${encodeURIComponent(id)}`, null);
  }

  /** Marks a kept item as read. */
  markSavedRead(kind: SavedKind, id: string): Observable<void> {
    return this.http.patch<void>(`/api/saved/${kind}/${encodeURIComponent(id)}`, { read: true });
  }

  /** Removes a kept item. */
  removeSaved(kind: SavedKind, id: string): Observable<void> {
    return this.http.delete<void>(`/api/saved/${kind}/${encodeURIComponent(id)}`);
  }

  /** Returns the link that logs a reading, then opens the original article. */
  openArticleUrl(articleId: string): string {
    return `/api/articles/${encodeURIComponent(articleId)}/open`;
  }
}
