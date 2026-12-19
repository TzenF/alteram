import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DEMO } from './core/demo';
import { Session } from './core/session';

/** The shell: masthead, navigation and the current page. */
@Component({
  selector: 'app-root',
  imports: [DatePipe, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  /** The online demo, or null in the real application. */
  protected readonly demo = inject(DEMO);

  protected readonly session = inject(Session);

  /** "Events" stays active whatever category is picked: the path must match, the query is ignored. */
  protected readonly eventsActive: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
}
