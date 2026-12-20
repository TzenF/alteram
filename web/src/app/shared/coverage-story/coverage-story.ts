import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlteramApi } from '../../core/api/alteram-api';
import { EventSummary, SuggestedArticle } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { coverage } from '../../core/coverage';
import { HeadlinePipe } from '../../core/headline.pipe';
import { SaveButton } from '../save-button/save-button';

/** A smaller story: its title under a bar cut at its true coverage, or the headline of one of its outlets. */
@Component({
  selector: 'app-coverage-story',
  imports: [NgTemplateOutlet, RouterLink, HeadlinePipe, SaveButton],
  templateUrl: './coverage-story.html',
  styleUrl: './coverage-story.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoverageStory {
  private readonly categories = inject(Categories);

  private readonly api = inject(AlteramApi);

  readonly event = input.required<EventSummary>();

  /** When given, this article is shown, opened and saved rather than the story itself. */
  readonly article = input<SuggestedArticle | null>(null);

  /** The link that logs a reading, then opens the article. */
  protected readonly articleUrl = computed(() => {
    const article = this.article();
    return article && this.api.openArticleUrl(article.id);
  });

  protected readonly coverage = computed(() => coverage(this.event()));

  /** The main category's label, or null when only front pages listed the story. */
  protected readonly category = computed(() => {
    const slug = this.event().main_category;
    return slug ? this.categories.label(slug) : null;
  });
}
