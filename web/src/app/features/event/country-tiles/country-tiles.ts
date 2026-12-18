import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Place } from '../../../core/country-coverage';

/** One block per country: how many of its outlets covered the event, and which ones. */
@Component({
  selector: 'app-country-tiles',
  templateUrl: './country-tiles.html',
  styleUrl: './country-tiles.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountryTiles {
  readonly places = input.required<Place[]>();
}
