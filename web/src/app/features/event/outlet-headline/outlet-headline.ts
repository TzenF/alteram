import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AlteramApi } from '../../../core/api/alteram-api';
import { SourceCoverage } from '../../../core/api/models';
import { countryName, formatDelay } from '../../../core/format';
import { HeadlinePipe } from '../../../core/headline.pipe';
import { SaveButton } from '../../../shared/save-button/save-button';

/** What one outlet published on an event: its first headline, then its other articles on demand. */
@Component({
  selector: 'app-outlet-headline',
  imports: [HeadlinePipe, SaveButton],
  templateUrl: './outlet-headline.html',
  styleUrl: './outlet-headline.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.large]': 'large()' },
})
export class OutletHeadline {
  private readonly api = inject(AlteramApi);

  readonly source = input.required<SourceCoverage>();

  /** Whether the headline is one of those set large. */
  readonly large = input(false);

  protected readonly first = computed(() => this.source().articles[0]);
  protected readonly others = computed(() => this.source().articles.slice(1));

  /** The outlet, its country and how long after the first one it published. */
  protected readonly byline = computed(() => {
    const { name, country, delay_minutes } = this.source();
    return `${name}, ${countryName(country)}, ${formatDelay(delay_minutes)}`;
  });

  /** Returns the link that logs a reading, then opens the article. */
  protected openUrl(articleId: string): string {
    return this.api.openArticleUrl(articleId);
  }
}
