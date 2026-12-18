import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlteramApi } from '../../../core/api/alteram-api';
import { SavedArticle } from '../../../core/api/models';
import { coverage } from '../../../core/coverage';
import { NOW } from '../../../core/demo';
import { countryName, timeAgo } from '../../../core/format';
import { HeadlinePipe } from '../../../core/headline.pipe';

/** A saved article, under a band cut at the coverage of its story, with the outlets that also ran it. */
@Component({
  selector: 'app-article-tile',
  imports: [RouterLink, HeadlinePipe],
  templateUrl: './article-tile.html',
  styleUrl: './article-tile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleTile {
  private readonly api = inject(AlteramApi);
  private readonly now = inject(NOW);

  readonly article = input.required<SavedArticle>();

  protected readonly share = computed(() => coverage(this.article()).share);

  /** How many other outlets ran the story. */
  protected readonly others = computed(() => this.article().source_count - 1);

  /** Who published it, where and when. */
  protected readonly byline = computed(() => {
    const { source_name, country, published_at } = this.article();
    return `${source_name}, ${countryName(country)}, ${timeAgo(published_at, this.now())}`;
  });

  /** The link that logs a reading, then opens the article. */
  protected readonly openUrl = computed(() => this.api.openArticleUrl(this.article().id));
}
