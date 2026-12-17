import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { FeedHealth } from '../../core/api/models';
import { languageName, mediaTypeName } from '../../core/format';

/** One choice in a filter menu. */
interface Option {
  value: string;
  label: string;
}

/** Menus to filter the event list by the country, language or media type of an outlet; kept in the URL. */
@Component({
  selector: 'app-event-filters',
  templateUrl: './event-filters.html',
  styleUrl: './event-filters.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventFilters {
  private readonly router = inject(Router);

  /** The followed feeds: the menus offer the values they have. */
  readonly feeds = input.required<FeedHealth[]>();
  readonly country = input<string | null>(null);
  readonly language = input<string | null>(null);
  readonly mediaType = input<string | null>(null);

  protected readonly countries = computed(() =>
    this.options(
      (f) => f.country,
      (v) => v,
    ),
  );
  protected readonly languages = computed(() => this.options((f) => f.language, languageName));
  protected readonly mediaTypes = computed(() => this.options((f) => f.media_type, mediaTypeName));

  /** Whether any filter is set, to offer to clear them. */
  protected readonly active = computed(
    () => !!(this.country() || this.language() || this.mediaType()),
  );

  /** Puts a filter in the URL (or removes it when "any" is picked), keeping the other parameters. */
  protected pick(name: 'country' | 'language' | 'media_type', event: Event): void {
    const value = (event.target as HTMLSelectElement).value || null;
    void this.router.navigate([], { queryParams: { [name]: value }, queryParamsHandling: 'merge' });
  }

  /** Removes the three filters, keeping the category. */
  protected clear(): void {
    void this.router.navigate([], {
      queryParams: { country: null, language: null, media_type: null },
      queryParamsHandling: 'merge',
    });
  }

  /** Returns the distinct values the active feeds have for one field, sorted by label. */
  private options(field: (feed: FeedHealth) => string, label: (value: string) => string): Option[] {
    const values = new Set(
      this.feeds()
        .filter((f) => f.active)
        .map(field),
    );
    return [...values]
      .map((value) => ({ value, label: label(value) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }
}
