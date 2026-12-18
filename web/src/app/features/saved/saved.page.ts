import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { SavedArticle, SavedKind } from '../../core/api/models';
import { countryName, timeAgo } from '../../core/format';
import { HeadlinePipe } from '../../core/headline.pipe';
import { Saved } from '../../core/saved';
import { CoverageTile } from '../../shared/coverage-tile/coverage-tile';
import { counted } from './saved-summary';

/** What the reader kept for later: the stories and articles to read, then those read recently. */
@Component({
  selector: 'app-saved-page',
  imports: [RouterLink, HeadlinePipe, CoverageTile],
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

  /** Whether the last change failed. */
  protected readonly failed = signal(false);

  /** Returns who published an article, where and when. */
  protected byline(article: SavedArticle): string {
    const { source_name, country, published_at } = article;
    return `${source_name}, ${countryName(country)}, ${timeAgo(published_at)}`;
  }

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
