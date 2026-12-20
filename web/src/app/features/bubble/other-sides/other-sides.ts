import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { AlteramApi } from '../../../core/api/alteram-api';
import { OtherSide } from '../../../core/api/models';
import { HeadlinePipe } from '../../../core/headline.pipe';

/** Stories the reader opened, each facing the headline of an outlet they never open, at the same size. */
@Component({
  selector: 'app-other-sides',
  imports: [HeadlinePipe],
  templateUrl: './other-sides.html',
  styleUrl: './other-sides.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OtherSides {
  private readonly api = inject(AlteramApi);

  readonly sides = input.required<OtherSide[]>();

  /** Returns the link that logs a reading, then opens the article. */
  protected openUrl(id: string): string {
    return this.api.openArticleUrl(id);
  }
}
