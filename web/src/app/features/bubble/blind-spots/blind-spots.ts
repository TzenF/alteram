import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Observable } from 'rxjs';
import { AlteramApi } from '../../../core/api/alteram-api';
import { BlindSpot, Recommendations } from '../../../core/api/models';
import { Categories } from '../../../core/categories';
import { DEMO } from '../../../core/demo';
import { CoverageStory } from '../../../shared/coverage-story/coverage-story';
import { blindSpotTitle, progress } from '../subjects';

/** Below this share, the part already read is too thin for its text: it becomes a band. */
const MIN_PART = 0.3;

/** What the reader hardly reads, with stories to start; or how many readings it takes to tell. */
@Component({
  selector: 'app-blind-spots',
  imports: [CoverageStory],
  templateUrl: './blind-spots.html',
  styleUrl: './blind-spots.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlindSpots {
  private readonly api = inject(AlteramApi);
  private readonly categories = inject(Categories);

  /** The online demo has no server to remember a topic declined. */
  protected readonly readOnly = inject(DEMO) !== null;

  readonly recommendations = input.required<Recommendations>();

  /** A topic was declined, or accepted again: the recommendations are no longer up to date. */
  readonly changed = output<void>();

  protected readonly failed = signal(false);

  /** How far the next answer is. */
  protected readonly progress = computed(() => {
    const state = progress(this.recommendations(), this.topic);
    return { ...state, low: state.share < MIN_PART };
  });

  /** Names a category inside a sentence. */
  protected readonly topic = (slug: string): string => this.categories.inSentence(slug);

  /** Says what the figure of a blind spot counts. */
  protected title(spot: BlindSpot): string {
    return blindSpotTitle(spot, this.recommendations().main_countries, this.topic);
  }

  /** Rounds a number of readings: an article on two topics counts for half in each. */
  protected round(readings: number): number {
    return Math.round(readings);
  }

  /** Stops suggesting a topic. */
  protected decline(slug: string): void {
    this.send(this.api.declineTopic(slug));
  }

  /** Suggests a topic again. */
  protected accept(slug: string): void {
    this.send(this.api.acceptTopic(slug));
  }

  /** Sends a change, then asks for up-to-date recommendations. */
  private send(change: Observable<void>): void {
    this.failed.set(false);
    change.subscribe({
      next: () => this.changed.emit(),
      error: () => this.failed.set(true),
    });
  }
}
