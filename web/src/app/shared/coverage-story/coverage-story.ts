import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventSummary } from '../../core/api/models';
import { Categories } from '../../core/categories';
import { coverage } from '../../core/coverage';
import { HeadlinePipe } from '../../core/headline.pipe';
import { SaveButton } from '../save-button/save-button';

/** A smaller story: its title under a bar cut at its true coverage. */
@Component({
  selector: 'app-coverage-story',
  imports: [RouterLink, HeadlinePipe, SaveButton],
  templateUrl: './coverage-story.html',
  styleUrl: './coverage-story.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoverageStory {
  private readonly categories = inject(Categories);

  readonly event = input.required<EventSummary>();

  protected readonly coverage = computed(() => coverage(this.event()));

  /** The main category's label, or null when only front pages listed the story. */
  protected readonly category = computed(() => {
    const slug = this.event().main_category;
    return slug ? this.categories.label(slug) : null;
  });
}
