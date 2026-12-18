import { Pipe, PipeTransform } from '@angular/core';

/** Keeps French punctuation on the line of its word, with no-break spaces: "film ?", "« Non »". */
@Pipe({ name: 'headline' })
export class HeadlinePipe implements PipeTransform {
  /** Returns the title with no-break spaces around French punctuation. */
  transform(title: string): string {
    return title.replace(/ (?=[:;?!»])/g, '\u00a0').replace(/« /g, '«\u00a0');
  }
}
