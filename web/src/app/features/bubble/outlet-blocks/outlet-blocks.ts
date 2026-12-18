import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { percent } from '../../../core/format';
import { Concentration } from '../bubble-summary';

/** The reading cut between outlets: one block each, as wide as its share. */
@Component({
  selector: 'app-outlet-blocks',
  templateUrl: './outlet-blocks.html',
  styleUrl: './outlet-blocks.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OutletBlocks {
  readonly concentration = input.required<Concentration>();

  /** Every block: the named outlets, then the others together. */
  protected readonly blocks = computed(() => {
    const { outlets, counted, others } = this.concentration();
    const blocks = outlets.map((o, i) => ({ ...o, main: i < counted }));
    return others ? [...blocks, { ...others, main: false }] : blocks;
  });

  protected readonly percent = percent;
}
