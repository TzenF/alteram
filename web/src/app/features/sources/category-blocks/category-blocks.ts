import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CategoryCount } from '../sources-summary';

/** One block per category with its number of outlets, linking to their list. */
@Component({
  selector: 'app-category-blocks',
  imports: [RouterLink],
  templateUrl: './category-blocks.html',
  styleUrl: './category-blocks.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryBlocks {
  readonly categories = input.required<CategoryCount[]>();

  /** The category whose outlets are listed. */
  readonly current = input.required<string>();
}
