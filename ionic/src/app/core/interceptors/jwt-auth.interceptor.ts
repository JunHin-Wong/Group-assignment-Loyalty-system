import { HttpErrorResponse } from '@angular/common/http';
import type { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable} from 'rxjs';
import { throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { JwtTokenService } from '../services/jwt-token.service';

@Injectable()
export class JwtAuthInterceptor implements HttpInterceptor {
  private readonly jwtTokenService = inject(JwtTokenService);

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const isApiRequest = req.url.startsWith(environment.apiBaseUrl);
    const isTokenEndpoint = req.url.includes('/api/JWTToken/Post');

    if (!isApiRequest || isTokenEndpoint) {
      return next.handle(req);
    }

    return this.jwtTokenService.getToken().pipe(
      switchMap((token) => {
        const authedReq = this.withBearerToken(req, token);
        return next.handle(authedReq).pipe(
          catchError((error: unknown) => {
            if (error instanceof HttpErrorResponse && error.status === 401) {
              // Fetch a fresh app JWT token and retry once.
              return this.jwtTokenService
                .refreshToken()
                .pipe(switchMap((freshToken) => next.handle(this.withBearerToken(req, freshToken))));
            }
            return throwError(() => error);
          }),
        );
      }),
    );
  }

  private withBearerToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
}
