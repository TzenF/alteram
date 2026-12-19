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
import { FeedHealth } from '../../../core/api/models';
import { Categories } from '../../../core/categories';
import { NOW } from '../../../core/demo';
import { timeAgo } from '../../../core/format';
import { Session } from '../../../core/session';
import { CategoryPicker } from '../../../shared/category-picker/category-picker';

/** One feed of an outlet: what it brings, its other categories, and the actions to change it. */
@Component({
  selector: 'app-feed-row',
  imports: [CategoryPicker],
  templateUrl: './feed-row.html',
  styleUrl: './feed-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeedRow {
  private readonly api = inject(AlteramApi);
  private readonly categories = inject(Categories);
  private readonly now = inject(NOW);

  private readonly session = inject(Session);

  /** Only the owner can change a feed: every reader shares them. */
  protected readonly isOwner = computed(() => this.session.me()?.is_owner ?? false);

  readonly feed = input.required<FeedHealth>();

  /** The category being listed: only the feed's other ones are named. */
  readonly category = input.required<string>();

  /** Whether to show the feed's address, to tell an outlet's feeds apart. */
  readonly showAddress = input(false);

  /** Emitted once a change is saved. */
  readonly changed = output<void>();

  /** Whether the categories are being edited, and those picked so far. */
  protected readonly editing = signal(false);
  protected readonly draft = signal<string[]>([]);

  protected readonly saving = signal(false);
  protected readonly failed = signal(false);

  /** The feed's address without the scheme. */
  protected readonly address = computed(() => this.feed().url.replace(/^https?:\/\/(www\.)?/, ''));

  /** When the feed was last fetched, in words. */
  protected readonly lastFetch = computed(() => {
    const date = this.feed().last_fetched_at;
    return date ? `read ${timeAgo(date, this.now())}` : 'not read yet';
  });

  /** The feed's other categories, as labels. */
  protected readonly others = computed(() =>
    this.feed()
      .categories.filter((c) => c !== this.category())
      .map((c) => this.categories.label(c))
      .join(', '),
  );

  /** Opens the category editor. */
  protected edit(): void {
    this.draft.set(this.feed().categories);
    this.editing.set(true);
  }

  /** Deactivates an active feed, or reactivates an inactive one. */
  protected toggleActive(): void {
    this.save({ active: !this.feed().active });
  }

  /** Saves the categories picked. */
  protected saveCategories(): void {
    this.save({ categories: this.draft() });
  }

  /** Sends a change and says when it is saved; a failure is shown on the row. */
  private save(changes: { active?: boolean; categories?: string[] }): void {
    this.failed.set(false);
    this.saving.set(true);
    this.api.updateFeed(this.feed().id, changes).subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(false);
        this.changed.emit();
      },
      error: () => {
        this.saving.set(false);
        this.failed.set(true);
      },
    });
  }
}
