import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Share } from '../../core/api/models';
import { percent, signedPoints } from '../../core/format';

/** Compares, value by value, the share of the reading with the share of what was published, widest gap first. */
@Component({
  selector: 'app-share-bars',
  templateUrl: './share-bars.html',
  styleUrl: './share-bars.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShareBars {
  /** The values to compare. */
  readonly shares = input.required<Share[]>();

  /** Turns a value's key into a readable label. */
  readonly label = input<(key: string) => string>((key) => key);

  /** Whether the values are categories, each drawn in its colour. */
  readonly coloured = input(false);

  /** The values from the most over-read to the most under-read. */
  protected readonly rows = computed(() =>
    this.shares()
      .map((s) => ({ ...s, gap: s.read_share - s.available_share }))
      .sort((a, b) => b.gap - a.gap),
  );

  /** The largest share, so that the longest bar fills the width. */
  protected readonly scale = computed(() =>
    Math.max(0.01, ...this.shares().flatMap((s) => [s.read_share, s.available_share])),
  );

  protected readonly percent = percent;
  protected readonly signedPoints = signedPoints;

  /** Returns a bar's width as a percentage of the row. */
  protected width(share: number): number {
    return (share / this.scale()) * 100;
  }
}
