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

  /** The outlets named as first; without any, a delay would be counted from nothing the page names. */
  readonly firstSources = input<string[]>([]);

  protected readonly first = computed(() => this.source().articles[0]);
  protected readonly others = computed(() => this.source().articles.slice(1));

  /** The outlet, its country, and whether it was first or how long after the earliest it published. */
  protected readonly byline = computed(() => {
    const { name, country, delay_minutes } = this.source();
    const first = this.firstSources();
    const when = first.includes(name) ? 'first' : first.length ? formatDelay(delay_minutes) : '';
    return [name, countryName(country), when].filter(Boolean).join(', ');
  });

  /** Returns the link that logs a reading, then opens the article. */
  protected openUrl(articleId: string): string {
    return this.api.openArticleUrl(articleId);
  }
}
