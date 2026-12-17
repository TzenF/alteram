import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { AlteramApi } from '../../core/api/alteram-api';
import { FeedHealth } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { languageName, timeAgo } from '../../core/format';
import { LOADING, Loaded, loaded, valueOr } from '../../core/loaded';
import { CategoryPicker } from '../../shared/category-picker/category-picker';
import { FeedForm } from './feed-form/feed-form';

/** Feed health and management: each outlet's feeds, their categories, fetch state; add, edit, deactivate. */
@Component({
  selector: 'app-sources-page',
  imports: [FeedForm, CategoryPicker],
  templateUrl: './sources.page.html',
  styleUrl: './sources.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourcesPage {
  private readonly api = inject(AlteramApi);
  protected readonly categories = inject(Categories);

  /** Bumped after every change, to reload the list. */
  private readonly version = signal(0);

  protected readonly sources = toSignal(
    toObservable(this.version).pipe(switchMap(() => loaded(this.api.sources()))),
    { initialValue: LOADING as Loaded<FeedHealth[]> },
  );

  /** The feed whose categories are being edited, and the categories picked so far. */
  protected readonly editing = signal<string | null>(null);
  protected readonly draft = signal<string[]>([]);

  /** A feed whose change failed, to say so on its row. */
  protected readonly failed = signal<string | null>(null);

  /** Failing feeds first, then by outlet. */
  protected readonly sorted = computed(() =>
    [...valueOr(this.sources(), [])].sort(
      (a, b) => Number(!!b.last_error) - Number(!!a.last_error) || a.name.localeCompare(b.name),
    ),
  );

  /** How many feeds are failing. */
  protected readonly failing = computed(() => this.sorted().filter((s) => s.last_error).length);

  /** How many outlets the feeds belong to. */
  protected readonly outlets = computed(() => new Set(this.sorted().map((s) => s.name)).size);

  protected readonly languageName = languageName;

  /** Reloads the list (after a feed was added or changed). */
  protected reload(): void {
    this.version.update((v) => v + 1);
  }

  /** Deactivates an active feed, or reactivates an inactive one. */
  protected toggleActive(feed: FeedHealth): void {
    this.save(feed.id, { active: !feed.active });
  }

  /** Opens the category editor on a feed's row. */
  protected edit(feed: FeedHealth): void {
    this.editing.set(feed.id);
    this.draft.set(feed.categories);
  }

  /** Saves the categories picked for the feed being edited. */
  protected saveCategories(feed: FeedHealth): void {
    this.save(feed.id, { categories: this.draft() });
  }

  /** Sends a change, then reloads; a failure is shown on the row. */
  private save(id: string, changes: { active?: boolean; categories?: string[] }): void {
    this.failed.set(null);
    this.api.updateFeed(id, changes).subscribe({
      next: () => {
        this.editing.set(null);
        this.reload();
      },
      error: () => this.failed.set(id),
    });
  }

  /** Returns when a feed was last fetched, in words. */
  protected lastFetch(feed: FeedHealth): string {
    return feed.last_fetched_at ? timeAgo(feed.last_fetched_at) : 'never';
  }

  /** Returns a feed's address without the scheme, to tell an outlet's feeds apart. */
  protected feedPath(feed: FeedHealth): string {
    return feed.url.replace(/^https?:\/\/(www\.)?/, '');
  }

  /** Returns a feed's categories as labels. */
  protected categoryLabels(feed: FeedHealth): string {
    return feed.categories.map((c) => this.categories.label(c)).join(', ');
  }
}
