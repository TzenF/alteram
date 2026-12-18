import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, of, switchMap } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { EventSummary, SavedKind } from '../../core/api/models';
import { HeadlinePipe } from '../../core/headline.pipe';
import { LOADING, Loaded, loaded, valueOr } from '../../core/loaded';
import { Saved } from '../../core/saved';
import { CoverageTile } from '../../shared/coverage-tile/coverage-tile';
import { ArticleTile } from './article-tile/article-tile';
import { counted } from './saved-summary';

/** Under this many items to read, the page suggests as many stories (and one to open the page when it is empty). */
const FEW = 4;

/** What the reader kept for later: the stories and articles to read, then those read recently. */
@Component({
  selector: 'app-saved-page',
  imports: [RouterLink, HeadlinePipe, CoverageTile, ArticleTile],
  templateUrl: './saved.page.html',
  styleUrl: './saved.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SavedPage {
  private readonly api = inject(AlteramApi);
  private readonly saved = inject(Saved);

  protected readonly state = this.saved.state;

  /** The stories still to read, the last saved first. */
  protected readonly events = computed(() => this.saved.items().events.filter((e) => !e.read_at));

  /** The articles still to read, the last saved first. */
  protected readonly articles = computed(() =>
    this.saved.items().articles.filter((a) => !a.read_at),
  );

  /** What was read in the last 30 days, stories and articles together, the last read first. */
  protected readonly read = computed(() => {
    const { events, articles } = this.saved.items();
    return [
      ...events.map((e) => ({ kind: 'events' as const, ...e })),
      ...articles.map((a) => ({ kind: 'articles' as const, ...a })),
    ]
      .filter((item) => item.read_at)
      .sort((a, b) => b.read_at!.localeCompare(a.read_at!));
  });

  protected readonly title = computed(() => counted(this.events().length, this.articles().length));

  /** How many items are left to read. */
  private readonly left = computed(() => this.events().length + this.articles().length);

  /** Whether nothing is left to read: the suggestions then open the page. */
  protected readonly nothing = computed(() => this.left() === 0);

  /** Whether so little is left to read that the page suggests something. */
  private readonly few = computed(() => this.state() === 'ready' && this.left() < FEW);

  private readonly recent = toSignal(
    toObservable(this.few).pipe(
      switchMap((few) => (few ? loaded(this.api.events()) : of(LOADING as Loaded<EventSummary[]>))),
    ),
    { initialValue: LOADING as Loaded<EventSummary[]> },
  );

  /** The most covered stories of the moment that are not kept, when little is left to read. */
  protected readonly suggestions = computed(() => {
    const kept = new Set(this.saved.items().events.map((e) => e.id));
    return valueOr(this.recent(), [])
      .filter((e) => !kept.has(e.id))
      .slice(0, this.nothing() ? FEW + 1 : FEW);
  });

  /** Whether the last change failed. */
  protected readonly failed = signal(false);

  /** Returns the link that logs a reading, then opens the article. */
  protected openUrl(articleId: string): string {
    return this.api.openArticleUrl(articleId);
  }

  /** Marks an item as read. */
  protected markRead(kind: SavedKind, id: string): void {
    this.run(this.saved.markRead(kind, id));
  }

  /** Puts an item back with those to read. */
  protected putBack(kind: SavedKind, id: string): void {
    this.run(this.saved.save(kind, id));
  }

  /** Forgets an item. */
  protected remove(kind: SavedKind, id: string): void {
    this.run(this.saved.remove(kind, id));
  }

  /** Runs a change and remembers whether it failed. */
  private run(change: Observable<unknown>): void {
    change.subscribe({
      next: () => this.failed.set(false),
      error: () => this.failed.set(true),
    });
  }
}
