import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { percent } from '../../../core/format';
import { TopicGap } from '../bubble-summary';

/** Two blocks side by side: the topic read too much, and the topic read too little. */
@Component({
  selector: 'app-topic-blocks',
  templateUrl: './topic-blocks.html',
  styleUrl: './topic-blocks.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopicBlocks {
  readonly gap = input.required<TopicGap>();

  /** Turns a category into a readable label. */
  readonly label = input.required<(key: string) => string>();

  protected readonly percent = percent;
}
