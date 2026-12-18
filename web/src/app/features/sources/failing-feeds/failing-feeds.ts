import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FeedHealth } from '../../../core/api/models';
import { feedProblem } from '../sources-summary';

/** The feeds that could not be read, with the reason in words. */
@Component({
  selector: 'app-failing-feeds',
  imports: [RouterLink],
  templateUrl: './failing-feeds.html',
  styleUrl: './failing-feeds.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FailingFeeds {
  readonly feeds = input.required<FeedHealth[]>();

  protected readonly feedProblem = feedProblem;
}
