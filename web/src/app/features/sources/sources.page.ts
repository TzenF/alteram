import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AlteramApi } from '../../core/api/alteram-api';
import { SourceHealth } from '../../core/api/models';
import { languageName, timeAgo } from '../../core/format';
import { LOADING, Loaded, loaded, valueOr } from '../../core/loaded';

/** Source health: when each feed was last fetched, what it brought, and which ones fail. */
@Component({
  selector: 'app-sources-page',
  templateUrl: './sources.page.html',
  styleUrl: './sources.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourcesPage {
  private readonly api = inject(AlteramApi);

  protected readonly sources = toSignal(loaded(this.api.sources()), {
    initialValue: LOADING as Loaded<SourceHealth[]>,
  });

  /** Sources with a failing feed first, then by name. */
  protected readonly sorted = computed(() =>
    [...valueOr(this.sources(), [])].sort(
      (a, b) => Number(!!b.last_error) - Number(!!a.last_error) || a.name.localeCompare(b.name),
    ),
  );

  /** How many feeds are failing. */
  protected readonly failing = computed(() => this.sorted().filter((s) => s.last_error).length);

  protected readonly languageName = languageName;

  /** Returns when a source was last fetched, in words. */
  protected lastFetch(source: SourceHealth): string {
    return source.last_fetched_at ? timeAgo(source.last_fetched_at) : 'never';
  }
}
