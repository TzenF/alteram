import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** The followed outlets, in one block cut at the share that was opened. */
@Component({
  selector: 'app-outlet-cut',
  templateUrl: './outlet-cut.html',
  styleUrl: './outlet-cut.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OutletCut {
  /** Outlets opened in the period, the most read first. */
  readonly opened = input.required<string[]>();

  /** The other followed outlets. */
  readonly notOpened = input.required<string[]>();

  /** The share of followed outlets that were opened, from 0 to 1. */
  protected readonly share = computed(
    () => this.opened().length / Math.max(this.opened().length + this.notOpened().length, 1),
  );
}
