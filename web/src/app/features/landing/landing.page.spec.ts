import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { DEMO } from '../../core/demo';
import { Session } from '../../core/session';
import { closeOutlet, welcome } from '../../testing';
import { LandingPage } from './landing.page';

describe('LandingPage', () => {
  function render(demo = false) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DEMO, useValue: demo ? { takenAt: new Date() } : null },
      ],
    });
    const fixture = TestBed.createComponent(LandingPage);
    fixture.detectChanges();
    const request = TestBed.inject(HttpTestingController).expectOne('/api/welcome');
    const page = fixture.nativeElement as HTMLElement;
    const all = (testid: string) =>
      Array.from(page.querySelectorAll<HTMLElement>(`[data-testid="${testid}"]`));
    const text = (testid: string) => all(testid)[0]?.textContent?.replace(/\s+/g, ' ').trim();
    return { fixture, request, page, all, text };
  }

  it('answers its questions with the story of the moment', () => {
    const { fixture, request, page, all, text } = render();
    request.flush(welcome());
    fixture.detectChanges();
    expect(text('story')).toBe('EU fines TikTok');
    expect(text('covered')).toContain('2 of the 4 outlets');
    expect(text('missing')).toBe('Le MondeThe Independent (feed failing)');
    expect(text('size')).toContain('9 countries and published 3,942 articles');
    expect(page.textContent).toContain('Two languages, one story');
    expect(page.querySelector('[data-category="economy"]')).toBeTruthy();
    expect(all('sign-up').map((a) => a.getAttribute('href'))).toEqual(['/sign-up', '/sign-up']);
  });

  it('does not name as absent an outlet that ran a close story', () => {
    const { fixture, request, page, text } = render();
    const story = welcome().story!;
    request.flush(welcome({ story: { ...story, missing: [...story.missing, closeOutlet()] } }));
    fixture.detectChanges();
    expect(text('missing')).toBe('Le MondeThe Independent (feed failing)');
    expect(page.textContent).toContain('1 ran a close story.');
  });

  it('still says what Alteram does without a story, or when the API does not answer', () => {
    const empty = render();
    empty.request.flush(welcome({ story: null }));
    empty.fixture.detectChanges();
    expect(empty.all('story')).toEqual([]);
    expect(empty.page.textContent).toContain('Alteram counts the outlets that ran it');
    TestBed.resetTestingModule();
    const broken = render();
    broken.request.flush(null, { status: 502, statusText: 'Bad Gateway' });
    broken.fixture.detectChanges();
    expect(broken.text('error')).toContain('Is the API running?');
    expect(broken.all('sign-up').length).toBe(2);
  });

  it('says that an AI assistant wrote the code', () => {
    const { text } = render();
    expect(text('built')).toContain('directed by one person and written with Claude Code');
  });

  it('opens the online demo instead of proposing an account', () => {
    const { all } = render(true);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect(all('sign-up')).toEqual([]);
    all('open-demo')[0].click();
    expect(TestBed.inject(Session).me()).toEqual({ name: 'Sample reader', is_owner: false });
    expect(navigate).toHaveBeenCalledWith('/', { onSameUrlNavigation: 'reload' });
  });
});
