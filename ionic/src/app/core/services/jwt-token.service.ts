import { HttpBackend, HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable} from 'rxjs';
import { of, throwError } from 'rxjs';
import { finalize, map, shareReplay, tap } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import type { JwtTokenResponse } from '../models/member.model';

@Injectable({
  providedIn: 'root',
})
export class JwtTokenService {
  // Use HttpBackend so token requests bypass JwtAuthInterceptor.
  private readonly rawHttp = new HttpClient(inject(HttpBackend));
  private cachedToken: string | null = null;
  private inFlightToken$: Observable<string> | null = null;

  getToken(): Observable<string> {
    if (this.cachedToken) {
      return of(this.cachedToken);
    }
    return this.fetchFreshToken();
  }

  refreshToken(): Observable<string> {
    this.cachedToken = null;
    return this.fetchFreshToken();
  }

  clearToken(): void {
    this.cachedToken = null;
  }

  private fetchFreshToken(): Observable<string> {
    if (this.inFlightToken$) {
      return this.inFlightToken$;
    }

    if (!environment.apiUserName || !environment.apiPassword) {
      return throwError(
        () =>
          new Error(
            'API credentials are missing. Copy environment.example.ts to environment.local.ts and fill in your credentials.',
          ),
      );
    }

    const params = new HttpParams()
      .set('UserName', environment.apiUserName)
      .set('Password', environment.apiPassword);

    const url = `${environment.apiBaseUrl}/api/JWTToken/Post`;

    this.inFlightToken$ = this.rawHttp.post<JwtTokenResponse | string>(url, null, { params }).pipe(
      map((res) => {
        if (typeof res === 'string') {
          return res.trim();
        }
        const token = res?.SuccessToken?.trim();
        if (!token) {
          throw new Error('Authentication server did not return a valid token.');
        }
        return token;
      }),
      tap((token) => {
        this.cachedToken = token;
      }),
      shareReplay(1),
      finalize(() => {
        this.inFlightToken$ = null;
      }),
    );

    return this.inFlightToken$;
  }
}
