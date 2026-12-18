import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Categories } from '../../core/categories';

/** The topics always shown; the others wait behind "More". */
const MAIN = ['world', 'politics', 'economy', 'tech', 'science', 'film_tv', 'arts', 'sport'];

/** A row of category links that filters the event list; "All" clears the filter. */
@Component({
  selector: 'app-category-nav',
  imports: [RouterLink],
  templateUrl: './category-nav.html',
  styleUrl: './category-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryNav {
  protected readonly categories = inject(Categories);

  /** The selected category's slug, or null for all events. */
  readonly selected = input<string | null>(null);

  /** Whether every topic is shown. */
  protected readonly open = signal(false);

  /** The topics to show: the main ones and the selected one, or all of them. */
  protected readonly topics = computed(() =>
    this.categories
      .topics()
      .filter((c) => this.open() || MAIN.includes(c.slug) || c.slug === this.selected()),
  );

  /** Whether some topics are still hidden. */
  protected readonly hasMore = computed(
    () => this.topics().length < this.categories.topics().length,
  );
}
