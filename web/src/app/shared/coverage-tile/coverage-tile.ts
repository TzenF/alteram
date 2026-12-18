import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventSummary } from '../../core/api/models';
import { coverage } from '../../core/coverage';
import { HeadlinePipe } from '../../core/headline.pipe';
import { SaveButton } from '../save-button/save-button';

/** A story as a block cut at its true coverage: solid for who ran it, pale for who had nothing. */
@Component({
  selector: 'app-coverage-tile',
  imports: [RouterLink, HeadlinePipe, SaveButton],
  templateUrl: './coverage-tile.html',
  styleUrl: './coverage-tile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.large]': 'large()' },
})
export class CoverageTile {
  readonly event = input.required<EventSummary>();

  /** Whether the story opens a page, in giant type. */
  readonly large = input(false);

  protected readonly coverage = computed(() => coverage(this.event()));
}
