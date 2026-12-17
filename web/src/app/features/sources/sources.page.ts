import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AlteramApi } from '../../core/api/alteram-api';
import { FeedHealth } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { languageName, timeAgo } from '../../core/format';
import { LOADING, Loaded, loaded, valueOr } from '../../core/loaded';

/** Feed health: each outlet's feeds, their categories, when they were fetched and which ones fail. */
@Component({
  selector: 'app-sources-page',
  templateUrl: './sources.page.html',
  styleUrl: './sources.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourcesPage {
  private readonly api = inject(AlteramApi);
  protected readonly categories = inject(Categories);

  protected readonly sources = toSignal(loaded(this.api.sources()), {
    initialValue: LOADING as Loaded<FeedHealth[]>,
  });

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
