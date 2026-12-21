import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { PosApiService } from '../../core/services/pos-api.service';
import { PosStateService } from '../../core/services/pos-state.service';
import { AlertService } from '../../core/services/alert.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage {
  merchantId = '';
  password = '';
  isLoading = false;
  errorMessage = '';

  constructor(
    private posApi: PosApiService,
    private posState: PosStateService,
    private router: Router,
    private alertService: AlertService
  ) {}

  onLogin(): void {
    const id = this.merchantId.trim();
    const pwd = this.password;

    if (!id || !pwd) {
      this.alertService.showError('Please enter Merchant ID and Password.');
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.posApi
      .merchantLogin(id, pwd)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (profile) => {
          this.posState.setMerchant(profile);
          this.alertService.showSuccess('Login successful.');
          this.router.navigate(['/find-customer']);
        },
        error: (err) => {
          const msg =
            err?.error?.message ||
            err?.error?.Message ||
            'Login failed. Please check your Merchant ID and Password.';
          this.alertService.showError(msg);
        },
      });
  }
}
