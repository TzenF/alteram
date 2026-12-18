import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** One part of a whole. */
export interface ShareBlock {
  name: string;
  /** The figure shown: "20 %", "42". */
  figure: string;
  /** Its share of the whole, from 0 to 1. */
  share: number;
  /** Whether it belongs to the parts the title is about. */
  main: boolean;
}

/** A whole cut between its parts: one block each, as wide as its share. */
@Component({
  selector: 'app-share-blocks',
  templateUrl: './share-blocks.html',
  styleUrl: './share-blocks.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShareBlocks {
  readonly blocks = input.required<ShareBlock[]>();
}
