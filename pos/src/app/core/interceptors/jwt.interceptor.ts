import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { TokenService } from '../services/token.service';

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  constructor(private tokenService: TokenService) {}

  intercept(
    req: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    if (req.url.includes('/api/JWTToken/Post')) {
      return next.handle(req);
    }

    return this.tokenService.getToken().pipe(
      switchMap((token) => next.handle(this.withAuthHeader(req, token))),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          return this.tokenService.getToken(true).pipe(
            switchMap((freshToken) =>
              next.handle(this.withAuthHeader(req, freshToken))
            )
          );
        }
        return throwError(() => error);
      })
    );
  }

  private withAuthHeader(
    req: HttpRequest<unknown>,
    token: string
  ): HttpRequest<unknown> {
    return req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
}
