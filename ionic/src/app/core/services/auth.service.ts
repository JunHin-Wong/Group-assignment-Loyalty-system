import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable} from 'rxjs';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import type {
  CustomerSession,
  EmailLoginRequest,
  MemberProfile,
  PostPhoneNumberRequest,
  RegisterMemberRequest,
} from '../models/member.model';

const SESSION_STORAGE_KEY = 'loyalty_customer_session';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly currentUserSubject = new BehaviorSubject<CustomerSession | null>(
    this.loadStoredSession(),
  );

  readonly currentUser$ = this.currentUserSubject.asObservable();

  get currentUser(): CustomerSession | null {
    return this.currentUserSubject.value;
  }

  isLoggedIn(): boolean {
    return this.currentUserSubject.value !== null;
  }

  /**
   * Authenticates a customer using either Email or Phone Number + Password (no OTP).
   * - Email: calls POST /api/MemberLogin/CheckEmailPassword directly.
   * - Phone Number: resolves Email via POST /api/ManageMember/FindMemberByPhone first,
   *   then authenticates via POST /api/MemberLogin/CheckEmailPassword.
   */
  login(identifier: string, password: string): Observable<CustomerSession> {
    const trimmedIdentifier = identifier.trim();

    const email$: Observable<string> = trimmedIdentifier.includes('@')
      ? of(trimmedIdentifier)
      : this.resolveEmailByPhone(trimmedIdentifier);

    return email$.pipe(
      switchMap((email) => this.checkEmailPassword({ Email: email, Password: password })),
      map((profile) => this.toCustomerSession(profile)),
      tap((session) => this.saveSession(session)),
      catchError((error: unknown) => throwError(() => new Error(this.formatLoginError(error)))),
    );
  }

  /**
   * Registers a new customer via POST /api/MemberLogin/RegisterMember (no OTP).
   */
  register(payload: RegisterMemberRequest): Observable<string> {
    return this.http
      .post(`${environment.apiBaseUrl}/api/MemberLogin/RegisterMember`, payload, {
        responseType: 'text',
      })
      .pipe(
        catchError((error: unknown) => throwError(() => new Error(this.formatRegisterError(error)))),
      );
  }

  updateSession(session: CustomerSession): void {
    this.saveSession(session);
  }

  logout(): void {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    this.currentUserSubject.next(null);
  }

  private resolveEmailByPhone(phoneNumber: string): Observable<string> {
    const payload: PostPhoneNumberRequest = { PhoneNumber: phoneNumber };
    return this.http
      .post<MemberProfile>(`${environment.apiBaseUrl}/api/ManageMember/FindMemberByPhone`, payload)
      .pipe(
        map((member) => {
          const email = member?.Email?.trim();
          if (!email) {
            throw new Error('No email address is linked to this phone number.');
          }
          return email;
        }),
      );
  }

  private checkEmailPassword(payload: EmailLoginRequest): Observable<MemberProfile> {
    return this.http.post<MemberProfile>(
      `${environment.apiBaseUrl}/api/MemberLogin/CheckEmailPassword`,
      payload,
    );
  }

  private toCustomerSession(profile: MemberProfile): CustomerSession {
    return {
      userId: profile.UserId ?? '',
      name: profile.Name ?? 'Customer',
      email: profile.Email ?? '',
      phoneNumber: profile.PhoneNumber ?? '',
      birthDate: profile.BirthDate ?? '',
      tier: profile.Tier ?? '',
      accountStatus: profile.AccountStatus ?? profile.Status ?? 'Active',
      walletId: profile.WalletId ?? '',
      balance: profile.Balance ?? 0,
      point: profile.Point ?? 0,
    };
  }

  private saveSession(session: CustomerSession): void {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    this.currentUserSubject.next(session);
  }

  private loadStoredSession(): CustomerSession | null {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<CustomerSession>;
      if (!parsed.phoneNumber && !parsed.email) {
        return null;
      }
      return {
        userId: parsed.userId ?? '',
        name: parsed.name ?? 'Customer',
        email: parsed.email ?? '',
        phoneNumber: parsed.phoneNumber ?? '',
        birthDate: parsed.birthDate ?? '',
        tier: parsed.tier ?? '',
        accountStatus: parsed.accountStatus ?? 'Active',
        walletId: parsed.walletId ?? '',
        balance: parsed.balance ?? 0,
        point: parsed.point ?? 0,
      };
    } catch {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
  }

  private formatLoginError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to connect to the server. Please check your internet connection.';
      }

      const rawBody =
        typeof error.error === 'string'
          ? error.error.trim()
          : typeof error.error?.message === 'string'
            ? error.error.message.trim()
            : '';

      if (rawBody.toLowerCase().includes('incorrect password')) {
        return 'Incorrect password. Please try again.';
      }
      if (
        error.status === 404 ||
        rawBody.toLowerCase().includes('member not found') ||
        rawBody.toLowerCase().includes('no member found')
      ) {
        return 'Account not found. Please check your email or phone number.';
      }
      if (error.status === 401) {
        return 'Application authentication failed. Please check API credentials.';
      }
      if (rawBody) {
        return rawBody;
      }
    }

    if (error instanceof Error && error.message) {
      return error.message;
    }

    return 'Sign in failed. Please try again.';
  }

  private formatRegisterError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to connect to the server. Please check your internet connection.';
      }

      const rawBody = typeof error.error === 'string' ? error.error.trim() : '';
      if (rawBody.toLowerCase().includes('same email or phone')) {
        return 'This email or phone number is already registered.';
      }
      if (rawBody) {
        return rawBody;
      }
    }

    if (error instanceof Error && error.message) {
      return error.message;
    }

    return 'Registration failed. Please try again.';
  }
}
