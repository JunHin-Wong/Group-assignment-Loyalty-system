import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { finalize, map, shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class TokenService {
  private cachedToken: string | null = null;
  private refreshInFlight$: Observable<string> | null = null;

  constructor(private http: HttpClient) {}

  getToken(forceRefresh = false): Observable<string> {
    if (!forceRefresh && this.cachedToken) {
      return of(this.cachedToken);
    }

    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    const params = new HttpParams()
      .set('UserName', environment.apiUserName)
      .set('Password', environment.apiPassword);

    this.refreshInFlight$ = this.http
      .post(`${environment.apiBaseUrl}/api/JWTToken/Post`, null, {
        params,
        responseType: 'text',
      })
      .pipe(
        map((raw) => {
          const trimmed = raw.trim();
          try {
            const parsed = JSON.parse(trimmed);
            return String(parsed?.SuccessToken ?? parsed?.token ?? parsed?.Token ?? '').trim();
          } catch {
            return trimmed.replace(/^"|"$/g, '').trim();
          }
        }),
        tap((token) => {
          this.cachedToken = token;
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }

  clearToken(): void {
    this.cachedToken = null;
  }
}