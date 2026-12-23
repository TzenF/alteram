import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { AlteramApi } from '../../core/api/alteram-api';
import { Welcome } from '../../core/api/models';
import { absences, absentName, coverage } from '../../core/coverage';
import { DEMO } from '../../core/demo';
import { HeadlinePipe } from '../../core/headline.pipe';
import { LOADING, Loaded, loaded } from '../../core/loaded';
import { Session } from '../../core/session';

/** What visitors see: three questions, answered by the story of the moment, then how Alteram works. */
@Component({
  selector: 'app-landing-page',
  imports: [DecimalPipe, HeadlinePipe, NgTemplateOutlet, RouterLink],
  templateUrl: './landing.page.html',
  styleUrl: './landing.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly demo = inject(DEMO);

  protected readonly welcome = toSignal(loaded(inject(AlteramApi).welcome()), {
    initialValue: LOADING as Loaded<Welcome>,
  });

  /** The story of the moment with its coverage, or null when there is none. */
  protected readonly story = computed(() => {
    const welcome = this.welcome();
    const story = welcome.state === 'ready' ? welcome.value.story : null;
    if (!story) {
      return null;
    }
    const { silent, close } = absences(story.missing);
    return { ...story, ...coverage(story), names: silent.map(absentName), close: close.length };
  });

  /** Whether the two headlines shown are in two languages. */
  protected readonly twoLanguages = computed(
    () => new Set(this.story()?.headlines.map((h) => h.language)).size > 1,
  );

  /** Enters the online demo: the same address now shows the events. */
  protected openDemo(): void {
    this.session.enterDemo();
    void this.router.navigateByUrl('/', { onSameUrlNavigation: 'reload' });
  }
}
