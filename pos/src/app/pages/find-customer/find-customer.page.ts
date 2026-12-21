import { ChangeDetectorRef, Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Html5Qrcode } from 'html5-qrcode';
import { finalize } from 'rxjs/operators';
import { MemberProfile, PosApiService } from '../../core/services/pos-api.service';
import { PosStateService } from '../../core/services/pos-state.service';
import { AlertService } from '../../core/services/alert.service';

@Component({
  selector: 'app-find-customer',
  templateUrl: './find-customer.page.html',
  styleUrls: ['./find-customer.page.scss'],
  standalone: false,
})
export class FindCustomerPage implements OnDestroy {
  phoneInput = '';
  isLoading = false;
  isScanning = false;
  notFound = false;
  errorMessage = '';
  foundCustomer: MemberProfile | null = null;

  private html5QrCode: Html5Qrcode | null = null;
  readonly qrReaderId = 'qr-reader';

  constructor(
    private posApi: PosApiService,
    private posState: PosStateService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private alertService: AlertService
  ) {}

  ngOnDestroy(): void {
    void this.stopScanner();
  }

  async startQrScan(): Promise<void> {
    if (this.isScanning || this.isLoading) {
      return;
    }

    this.errorMessage = '';
    this.notFound = false;
    this.foundCustomer = null;
    this.isScanning = true;

    try {
      // Wait one tick so the #qr-reader container is rendered
      await new Promise((resolve) => setTimeout(resolve, 50));
      this.html5QrCode = new Html5Qrcode(this.qrReaderId);

      await this.html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          void this.handleQrDecoded(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch {
      this.isScanning = false;
      this.alertService.showError('Unable to access camera. Please type the phone number below.');
    }
  }

  async stopScanner(): Promise<void> {
    if (this.html5QrCode) {
      try {
        if (this.html5QrCode.isScanning) {
          await this.html5QrCode.stop();
        }
        this.html5QrCode.clear();
      } catch {
        // Ignore cleanup errors
      }
      this.html5QrCode = null;
    }
    this.isScanning = false;
  }

  private async handleQrDecoded(decodedText: string): Promise<void> {
    await this.stopScanner();
    const phone = decodedText.trim();
    if (!phone) {
      this.notFound = true;
      this.alertService.showError('Invalid QR code.');
      return;
    }

    this.isLoading = true;
    this.notFound = false;
    this.errorMessage = '';
    this.foundCustomer = null;

    this.posApi
      .scanMember(phone)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (customer) => {
          if (customer && (customer.PhoneNumber || customer.Name)) {
            this.foundCustomer = customer;
            this.alertService.showSuccess('Customer found.');
          } else {
            this.notFound = true;
            this.alertService.showError('Customer not found.');
          }
        },
        error: () => {
          this.notFound = true;
          this.alertService.showError('Customer not found.');
        },
      });
  }

onFindByPhone(): void {
  const phone = this.phoneInput.trim();
  if (this.isLoading) {
    return;
  }
  if (!phone) {
    this.alertService.showError('Please enter a phone number.');
    return;
  }

  this.isLoading = true;
  this.notFound = false;
  this.errorMessage = '';
  this.foundCustomer = null;

this.posApi.findMemberByPhone(phone).subscribe({
    next: (customer) => {
      if (!customer || !(customer.PhoneNumber || customer.Name)) {
        this.isLoading = false;
        this.notFound = true;
        this.alertService.showError('Customer not found.');
        this.cdr.detectChanges();
        return;
      }

      // 再调用一次 scanMember(phone) 拿该号码的真实积分
      const targetPhone = customer.PhoneNumber || phone;
      this.posApi
        .scanMember(targetPhone)
        .pipe(
          finalize(() => {
            this.isLoading = false;
            this.cdr.detectChanges();
          })
        )
        .subscribe({
          next: (scanned) => {
            this.foundCustomer = {
              ...customer,
              ...scanned,
              PhoneNumber: scanned?.PhoneNumber || customer.PhoneNumber,
              Name: scanned?.Name || customer.Name,
            };
            this.alertService.showSuccess('Customer found.');
          },
          error: () => {
            // 如果 scanMember 失败，至少保留 findMemberByPhone 查到的基本资料
            this.foundCustomer = customer;
          },
        });
    },
    error: () => {
      this.isLoading = false;
      this.notFound = true;
      this.cdr.detectChanges();
    },
  });
}

  selectCustomer(customer: MemberProfile): void {
    this.posState.setCustomer(customer);
    this.router.navigate(['/add-sale']);
  }

  getInitial(name?: string): string {
    const trimmed = (name || '').trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
  }
}
