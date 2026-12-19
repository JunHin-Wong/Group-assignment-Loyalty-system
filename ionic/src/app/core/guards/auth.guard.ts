import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { CanActivate, UrlTree } from '@angular/router';

import { AuthService } from '../services/auth.service';

@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  canActivate(): boolean | UrlTree {
    return this.authService.isLoggedIn() ? true : this.router.createUrlTree(['/login']);
  }
}
