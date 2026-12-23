import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  IsActiveMatchOptions,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';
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
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');

  constructor() {
    // The link followed is gone with its page: without this, keyboards and screen readers are left nowhere.
    // Filters only change the query: the reader stays on the one they picked.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        map((event) => event.urlAfterRedirects.split(/[?#]/)[0]),
        distinctUntilChanged(),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.content().nativeElement.focus({ preventScroll: true }));
  }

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
