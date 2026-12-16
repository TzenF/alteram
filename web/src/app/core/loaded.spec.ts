import { firstValueFrom, of, throwError } from 'rxjs';
import { loaded, valueOr } from './loaded';

describe('loaded', () => {
  it('turns a value into a ready state', async () => {
    expect(await firstValueFrom(loaded(of(3)))).toEqual({ state: 'ready', value: 3 });
  });

  it('turns a failure into an error state', async () => {
    expect(await firstValueFrom(loaded(throwError(() => new Error('down'))))).toEqual({
      state: 'error',
    });
  });

  it('gives the value of a ready state, or the fallback', () => {
    expect(valueOr({ state: 'ready', value: [1] }, [])).toEqual([1]);
    expect(valueOr({ state: 'error' }, [])).toEqual([]);
  });
});
