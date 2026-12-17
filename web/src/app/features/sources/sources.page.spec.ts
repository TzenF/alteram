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
});
