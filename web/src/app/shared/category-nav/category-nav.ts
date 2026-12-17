import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Categories } from '../../core/categories';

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
}
