import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { SavedKind } from '../../core/api/models';
import { Saved } from '../../core/saved';

/** Keeps an event or an article for later, or forgets it when it is already kept. */
@Component({
  selector: 'app-save-button',
  templateUrl: './save-button.html',
  styleUrl: './save-button.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaveButton {
  private readonly items = inject(Saved);

  readonly kind = input.required<SavedKind>();
  readonly id = input.required<string>();

  /** The title of the item, to tell the buttons of a page apart without seeing them. */
  readonly title = input.required<string>();

  protected readonly saved = computed(() => this.items.isToRead(this.kind(), this.id()));

  /** Whether the last click failed; forgotten when the item changes. */
  protected readonly failed = linkedSignal({ source: this.id, computation: () => false });

  protected readonly label = computed(() => {
    if (this.failed()) {
      return 'Not saved, try again';
    }
    return this.saved() ? 'Saved' : 'Read later';
  });

  /** What the button does, in full. */
  protected readonly description = computed(
    () => `${this.label()}: ${this.title()}${this.saved() ? ' (remove)' : ''}`,
  );

  /** Saves the item, or removes it if it is saved. */
  protected toggle(): void {
    const change = this.saved()
      ? this.items.remove(this.kind(), this.id())
      : this.items.save(this.kind(), this.id());
    change.subscribe({
      next: () => this.failed.set(false),
      error: () => this.failed.set(true),
    });
  }
}
