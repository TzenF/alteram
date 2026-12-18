import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FeedHealth } from '../../../core/api/models';
import { DEMO } from '../../../core/demo';
import { CATEGORIES, feedHealth } from '../../../testing';
import { FeedRow } from './feed-row';

describe('FeedRow', () => {
  let http: HttpTestingController;

  function render(feed: FeedHealth) {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FeedRow);
    fixture.componentRef.setInput('feed', feed);
    fixture.componentRef.setInput('category', 'world');
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    fixture.detectChanges();
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    const page = fixture.nativeElement as HTMLElement;
    const get = (testid: string) => page.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
    const click = (testid: string) => {
      get(testid)!.click();
      fixture.detectChanges();
    };
    return { fixture, page, get, click, changed };
  }

  it('deactivates an active feed and reactivates an inactive one', () => {
    const { click, changed } = render(feedHealth({ id: 'f1' }));
    click('toggle-active');
    const request = http.expectOne('/api/feeds/f1');
    expect(request.request.body).toEqual({ active: false });
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(changed).toHaveBeenCalledOnce();
    TestBed.resetTestingModule();

    const inactive = render(feedHealth({ id: 'f1', active: false }));
    expect(inactive.get('inactive')).toBeTruthy();
    expect(inactive.get('toggle-active')?.textContent).toContain('Reactivate');
    inactive.click('toggle-active');
    expect(http.expectOne('/api/feeds/f1').request.body).toEqual({ active: true });
  });

  it('cannot be changed in the online demo', () => {
    TestBed.overrideProvider(DEMO, { useValue: { takenAt: new Date() } });
    const { get } = render(feedHealth());
    expect(get('edit-categories')).toBeNull();
    expect(get('toggle-active')).toBeNull();
  });

  it('edits the categories, and names the ones other than the listed one', () => {
    const { page, get, click, changed } = render(
      feedHealth({ id: 'f1', categories: ['world', 'music'] }),
    );
    expect(get('other-categories')?.textContent).toBe('Also in Music');
    click('edit-categories');
    page.querySelectorAll<HTMLInputElement>('[data-testid="category-checkbox"]')[1].click();
    click('save-categories');
    const request = http.expectOne('/api/feeds/f1');
    expect(request.request.body).toEqual({ categories: ['world', 'tech', 'music'] });
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(changed).toHaveBeenCalledOnce();
  });

  it('sends nothing when the edit is cancelled', () => {
    const { get, click } = render(feedHealth());
    click('edit-categories');
    click('cancel-edit');
    expect(get('save-categories')).toBeNull();
    http.verify();
  });

  it('says when a change was not saved, and that a feed is failing', () => {
    const { fixture, get, click, changed } = render(feedHealth({ last_error: 'ReadTimeout: ' }));
    expect(get('source-error')).toBeTruthy();
    click('toggle-active');
    http.expectOne('/api/feeds/f1').flush('down', { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();
    expect(get('save-error')?.textContent).toContain('Not saved');
    expect(changed).not.toHaveBeenCalled();
  });
});
