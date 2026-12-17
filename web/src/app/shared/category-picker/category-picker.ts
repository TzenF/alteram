import { ChangeDetectionStrategy, Component, inject, model } from '@angular/core';
import { Categories } from '../../core/categories';

/** Checkboxes to pick one or more categories, front pages included. */
@Component({
  selector: 'app-category-picker',
  templateUrl: './category-picker.html',
  styleUrl: './category-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryPicker {
  protected readonly categories = inject(Categories);

  /** The picked slugs, in display order. */
  readonly picked = model<string[]>([]);

  /** Adds or removes one category, keeping the display order. */
  protected toggle(slug: string, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    const next = new Set(this.picked());
    if (on) {
      next.add(slug);
    } else {
      next.delete(slug);
    }
    this.picked.set(
      this.categories
        .all()
        .map((c) => c.slug)
        .filter((s) => next.has(s)),
    );
  }
}
