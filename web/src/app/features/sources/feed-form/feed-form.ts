import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AlteramApi } from '../../../core/api/alteram-api';
import { FeedCheck, FeedHealth, MEDIA_TYPES, MediaType } from '../../../core/api/models';
import { languageName, mediaTypeName } from '../../../core/format';
import { feedProblem } from '../sources-summary';
import { CategoryPicker } from '../../../shared/category-picker/category-picker';

/** A form in two steps: try a feed address, then add it to an outlet, existing or new. */
@Component({
  selector: 'app-feed-form',
  imports: [CategoryPicker],
  templateUrl: './feed-form.html',
  styleUrl: './feed-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeedForm {
  private readonly api = inject(AlteramApi);

  /** The followed feeds: their outlets are offered, and picking one fills its country and media type. */
  readonly feeds = input.required<FeedHealth[]>();

  /** Emitted once a feed is added. */
  readonly added = output<void>();

  protected readonly outlet = signal('');
  protected readonly url = signal('');
  protected readonly country = signal('');
  protected readonly language = signal('en');
  protected readonly mediaType = signal<MediaType>('online');
  protected readonly categories = signal<string[]>([]);

  protected readonly check = signal<FeedCheck | null>(null);
  protected readonly checking = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly mediaTypes = MEDIA_TYPES;
  protected readonly languages = ['en', 'fr'];
  protected readonly languageName = languageName;
  protected readonly mediaTypeName = mediaTypeName;
  protected readonly feedProblem = feedProblem;

  /** The outlets already followed, by name. */
  protected readonly outlets = computed(() => [...new Set(this.feeds().map((f) => f.name))].sort());

  /** Whether the outlet typed is one already followed: its details then stay as they are. */
  protected readonly existing = computed(() =>
    this.feeds().find((f) => f.name === this.outlet().trim()),
  );

  /** Whether every required field is filled. */
  protected readonly complete = computed(
    () =>
      !!this.outlet().trim() &&
      /^https?:\/\/\S+$/.test(this.url().trim()) &&
      /^[A-Za-z]{2}$/.test(this.country().trim()) &&
      this.categories().length > 0,
  );

  /** Keeps the outlet typed, and fills country and media type when it is a known one. */
  protected setOutlet(value: string): void {
    this.outlet.set(value);
    const known = this.feeds().find((f) => f.name === value.trim());
    if (known) {
      this.country.set(known.country);
      this.setMediaType(known.media_type);
    }
  }

  /** Keeps the media type picked, if it is a known one. */
  protected setMediaType(value: string): void {
    const type = MEDIA_TYPES.find((t) => t === value);
    if (type) {
      this.mediaType.set(type);
    }
  }

  /** Keeps the address typed, and forgets the result of the previous check. */
  protected setUrl(value: string): void {
    this.url.set(value);
    this.check.set(null);
  }

  /** Reads a text field's value from its input event. */
  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  /** Tries the address once and shows what the feed returned. */
  protected tryFeed(): void {
    this.checking.set(true);
    this.api.checkFeed(this.url().trim()).subscribe({
      next: (result) => {
        this.check.set(result);
        this.checking.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.check.set({ ok: false, entries: 0, titles: [], error: this.message(error) });
        this.checking.set(false);
      },
    });
  }

  /** Adds the feed, then clears the form for the next one; an address not tried yet is tried first. */
  protected submit(event: Event): void {
    event.preventDefault();
    if (!this.check()) {
      this.tryFeed();
      return;
    }
    if (!this.complete()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const feed = {
      outlet: this.outlet().trim(),
      url: this.url().trim(),
      country: this.country().trim().toUpperCase(),
      language: this.language(),
      media_type: this.mediaType(),
      categories: this.categories(),
    };
    this.api.addFeed(feed).subscribe({
      next: () => {
        this.saving.set(false);
        this.url.set('');
        this.categories.set([]);
        this.check.set(null);
        this.added.emit();
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(this.message(error));
      },
    });
  }

  /** Returns the API's explanation of an error, or a generic one. */
  private message(error: HttpErrorResponse): string {
    const detail: unknown = error.error?.detail;
    return typeof detail === 'string' ? detail : 'The API refused this feed. Check the fields.';
  }
}
