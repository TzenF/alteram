import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CATEGORIES, feedHealth } from '../../testing';
import { SourcesPage } from './sources.page';

describe('SourcesPage', () => {
  it('lists failing feeds first, with their error', () => {
    TestBed.configureTestingModule({
      imports: [SourcesPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SourcesPage);
    fixture.detectChanges();
    http
      .expectOne('/api/sources')
      .flush([
        feedHealth({ id: 's1', name: 'BBC News' }),
        feedHealth({ id: 's2', name: 'The Independent', last_error: 'HTTPStatusError: 429' }),
      ]);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const rows = Array.from(page.querySelectorAll('[data-testid="source-row"] th'));
    expect(rows[0].textContent).toContain('The Independent');
    expect(page.querySelector('[data-testid="source-error"]')?.textContent).toContain('429');
    expect(page.querySelector('[data-testid="summary"]')?.textContent).toContain(
      '1 feed is failing',
    );
  });

  it('deactivates a feed and edits its categories, then reloads the list', () => {
    TestBed.configureTestingModule({
      imports: [SourcesPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SourcesPage);
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    http.expectOne('/api/sources').flush([feedHealth({ id: 'f1', categories: ['world'] })]);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    page.querySelector<HTMLButtonElement>('[data-testid="toggle-active"]')!.click();
    const toggle = http.expectOne('/api/feeds/f1');
    expect(toggle.request.body).toEqual({ active: false });
    toggle.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    http.expectOne('/api/sources').flush([feedHealth({ id: 'f1', active: false })]);
    fixture.detectChanges();
    expect(page.querySelector('[data-testid="toggle-active"]')?.textContent).toContain(
      'Reactivate',
    );

    page.querySelector<HTMLButtonElement>('[data-testid="edit-categories"]')!.click();
    fixture.detectChanges();
    page.querySelectorAll<HTMLInputElement>('tbody [data-testid="category-checkbox"]')[1].click();
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>('[data-testid="save-categories"]')!.click();
    const edit = http.expectOne('/api/feeds/f1');
    expect(edit.request.body).toEqual({ categories: ['world', 'tech'] });
    edit.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    http.expectOne('/api/sources').flush([feedHealth({ id: 'f1', categories: ['world', 'tech'] })]);
    fixture.detectChanges();
    expect(page.querySelector('[data-testid="source-categories"]')?.textContent?.trim()).toBe(
      'World, Tech',
    );
  });
});
