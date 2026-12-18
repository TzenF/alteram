import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AlteramApi } from './api/alteram-api';
import { Category } from './api/models';
import { LOADING, Loaded, loaded, valueOr } from './loaded';

/** The categories, loaded once and shared by every page. */
@Injectable({ providedIn: 'root' })
export class Categories {
  private readonly api = inject(AlteramApi);

  private readonly request = toSignal(loaded(this.api.categories()), {
    initialValue: LOADING as Loaded<Category[]>,
  });

  /** Every category in display order (empty until loaded). */
  readonly all = computed(() => valueOr(this.request(), []));

  /** The categories an event can have: front pages are a kind of feed, not a topic. */
  readonly topics = computed(() => this.all().filter((c) => c.slug !== 'general'));

  /** Returns a category's label, or its slug until the list is loaded. */
  label(slug: string): string {
    return this.all().find((c) => c.slug === slug)?.label ?? slug;
  }

  /** Returns a category as it reads inside a sentence: "tech", "world news", "film & TV". */
  inSentence(slug: string): string {
    const label = this.label(slug);
    return slug === 'world' ? 'world news' : label.charAt(0).toLowerCase() + label.slice(1);
  }
}
