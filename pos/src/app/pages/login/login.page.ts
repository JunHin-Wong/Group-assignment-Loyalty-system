import { ChangeDetectorRef, Component, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, timeout } from 'rxjs/operators';
import { extractApiErrorMessage, PosApiService } from '../../core/services/pos-api.service';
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
    private alertService: AlertService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {}

  onLogin(): void {
    const id = this.merchantId.trim();
    const pwd = this.password;

    if (!id || !pwd) {
      void this.alertService.showError('Please enter Merchant ID and Password.');
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    this.posApi
      .merchantLogin(id, pwd)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.ngZone.run(() => {
            this.isLoading = false;
            this.cdr.detectChanges();
          });
        })
      )
      .subscribe({
        next: (profile) => {
          this.ngZone.run(() => {
            this.isLoading = false;
            this.posState.clearAll();
            this.posState.setMerchant({
              ...profile,
              MerchantId: profile?.MerchantId || id,
            });
            this.cdr.detectChanges();
            void this.alertService.showSuccess('Login successful.');
            void this.router.navigate(['/find-customer']);
          });
        },
        error: (err: unknown) => {
          this.ngZone.run(() => {
            const msg = extractApiErrorMessage(
              err,
              'Login failed. Please check your Merchant ID and Password.'
            );
            this.isLoading = false;
            this.errorMessage = msg;
            this.cdr.detectChanges();
            void this.alertService.showError(msg);
          });
        },
      });
  }
}
