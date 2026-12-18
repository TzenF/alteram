import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { savedEvent } from '../../testing';
import { SaveButton } from './save-button';

describe('SaveButton', () => {
  function render() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(SaveButton);
    fixture.componentRef.setInput('kind', 'events');
    fixture.componentRef.setInput('id', 'e1');
    fixture.componentRef.setInput('title', 'TikTok fined');
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/saved').flush({ events: [], articles: [] });
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    return { fixture, http, button };
  }

  it('saves the item, then removes it', () => {
    const { fixture, http, button } = render();
    expect(button.textContent?.trim()).toBe('Read later');
    expect(button.getAttribute('aria-label')).toBe('Read later: TikTok fined');
    button.click();
    http.expectOne('/api/saved/events/e1').flush(null);
    http.expectOne('/api/saved').flush({ events: [savedEvent()], articles: [] });
    fixture.detectChanges();
    expect(button.textContent?.trim()).toBe('Saved');
    button.click();
    expect(http.expectOne('/api/saved/events/e1').request.method).toBe('DELETE');
  });

  it('says so when saving failed', () => {
    const { fixture, http, button } = render();
    button.click();
    http.expectOne('/api/saved/events/e1').flush(null, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(button.textContent?.trim()).toBe('Not saved, try again');
  });
});
