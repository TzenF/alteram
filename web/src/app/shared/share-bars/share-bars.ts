import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Share } from '../../core/api/models';
import { percent } from '../../core/format';

/** Compares, value by value, the share of what the reader read with the share of what was available. */
@Component({
  selector: 'app-share-bars',
  templateUrl: './share-bars.html',
  styleUrl: './share-bars.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShareBars {
  /** The values to compare, already sorted. */
  readonly shares = input.required<Share[]>();

  /** Turns a value's key into a readable label. */
  readonly label = input<(key: string) => string>((key) => key);

  /** The largest share, so that the longest bar fills the width. */
  protected readonly scale = computed(() =>
    Math.max(0.01, ...this.shares().flatMap((s) => [s.read_share, s.available_share])),
  );

  protected readonly percent = percent;

  /** Returns a bar's width as a percentage of the row. */
  protected width(share: number): number {
    return (share / this.scale()) * 100;
  }
}
