import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlteramApi } from '../../core/api/alteram-api';
import { GO_TO } from '../../core/session';
import { pageAfterSignIn } from '../../core/session.guards';

/** The form to create an account or to sign in to one. */
@Component({
  selector: 'app-sign-page',
  imports: [RouterLink],
  templateUrl: './sign.page.html',
  styleUrl: './sign.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignPage {
  private readonly api = inject(AlteramApi);
  private readonly goTo = inject(GO_TO);
  private readonly origin = inject(DOCUMENT).location.origin;

  /** Whether the form creates an account (data of the route). */
  readonly creates = input(false);

  /** The page to open afterwards, from the `next` query parameter. */
  readonly next = input<string>();

  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly passwordShown = signal(false);

  protected readonly title = computed(() => (this.creates() ? 'Create an account' : 'Sign in'));

  /** Sends the name and the password, then opens the page the reader wanted. */
  protected submit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.sending()) {
      return;
    }
    // Read from the form itself: password managers do not always tell the page what they fill in.
    const fields = new FormData(event.target as HTMLFormElement);
    const name = String(fields.get('username'));
    const password = String(fields.get('password'));
    this.sending.set(true);
    this.error.set(null);
    const request = this.creates()
      ? this.api.signUp(name, password)
      : this.api.signIn(name, password);
    request.subscribe({
      next: () => this.goTo(pageAfterSignIn(this.next(), this.origin)),
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        this.error.set(explain(error.status));
      },
    });
  }
}

/** Says what went wrong and what to do about it. */
function explain(status: number): string {
  switch (status) {
    case 401:
      return 'Wrong name or password.';
    case 409:
      return 'This name is taken. Choose another one, or sign in if it is yours.';
    case 422:
      return 'Check the name (40 characters at most) and the password (at least 12).';
    case 429:
      return 'Too many wrong passwords for this name. Wait 15 minutes, then try again.';
    default:
      return 'Alteram does not answer. Is the API running?';
  }
}
