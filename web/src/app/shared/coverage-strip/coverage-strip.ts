import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** One square per followed source: filled when it covered the event, hollow otherwise. */
@Component({
  selector: 'app-coverage-strip',
  templateUrl: './coverage-strip.html',
  styleUrl: './coverage-strip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'label()', '[class.large]': "size() === 'large'" },
})
export class CoverageStrip {
  readonly covered = input.required<number>();
  readonly total = input.required<number>();
  readonly size = input<'small' | 'large'>('small');

  /** The squares to draw, covered ones first; never fewer than the covered count. */
  protected readonly squares = computed(() => {
    const total = Math.max(this.total(), this.covered());
    return Array.from({ length: total }, (_, i) => i < this.covered());
  });

  /** The strip in words, for screen readers. */
  protected readonly label = computed(
    () =>
      `${this.covered()} of ${Math.max(this.total(), this.covered())} followed sources covered it`,
  );
}
