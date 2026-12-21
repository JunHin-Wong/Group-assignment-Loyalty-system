import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { lastValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AlertService } from '../../core/services/alert.service';
import { MemberProfile, PosApiService } from '../../core/services/pos-api.service';
import { PosStateService } from '../../core/services/pos-state.service';

export interface VoucherViewModel {
  raw: Record<string, unknown>;
  id: string;
  title: string;
  descriptionOrCode: string;
  expiryDateText: string;
  isExpired: boolean;
  isUsed: boolean;
  statusLabel: string;
  canRedeem: boolean;
}

@Component({
  selector: 'app-vouchers',
  templateUrl: './vouchers.page.html',
  styleUrls: ['./vouchers.page.scss'],
  standalone: false,
})
export class VouchersPage implements OnInit {
  customer: MemberProfile | null = null;
  vouchers: VoucherViewModel[] = [];
  isLoading = false;
  redeemingId: string | null = null;
  errorMessage = '';

  constructor(
    private posApi: PosApiService,
    private posState: PosStateService,
    private router: Router,
    private alertController: AlertController,
    private alertService: AlertService
  ) {}

  ngOnInit(): void {
    this.customer = this.posState.getCustomer();
    if (!this.customer || !this.customer.PhoneNumber) {
      void this.router.navigate(['/find-customer']);
      return;
    }
    void this.loadVouchers();
  }

  get customerInitial(): string {
    const name = this.customer?.Name?.trim();
    return name ? name.charAt(0).toUpperCase() : '?';
  }

  navigateTo(route: 'add-sale' | 'vouchers' | 'transactions'): void {
    if (route === 'vouchers') {
      return;
    }
    void this.router.navigate([`/${route}`]);
  }

  async loadVouchers(): Promise<void> {
    const phone = this.customer?.PhoneNumber;
    if (!phone) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    try {
      const response = await lastValueFrom(this.posApi.getVouchers(phone));
      const list = Array.isArray(response) ? response : [];
      this.vouchers = list.map((item, idx) => this.mapVoucher(item as Record<string, unknown>, idx));
    } catch {
      this.vouchers = [];
      await this.alertService.showError('Failed to load vouchers. Please try again.');
    } finally {
      this.isLoading = false;
    }
  }

  async onRedeemClick(voucher: VoucherViewModel): Promise<void> {
    if (!voucher.canRedeem || this.redeemingId !== null) {
      return;
    }

    const alert = await this.alertController.create({
      header: 'Redeem Voucher',
      message: `Enter staff password to redeem "${voucher.title}".`,
      backdropDismiss: false,
      inputs: [
        {
          name: 'staffPassword',
          type: 'password',
          placeholder: 'Staff password',
        },
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
        },
        {
          text: 'Redeem',
          handler: (data: { staffPassword?: string }) => {
            const password = data?.staffPassword?.trim() || '';
            if (!password) {
              void this.showToast('Please enter staff password.', 'warning');
              return false;
            }
            void this.executeRedeem(voucher, password);
            return true;
          },
        },
      ],
    });

    await alert.present();
  }

  private async executeRedeem(voucher: VoucherViewModel, staffPassword: string): Promise<void> {
    if (!this.customer?.PhoneNumber) {
      return;
    }

    this.redeemingId = voucher.id;
    const env = environment as Record<string, unknown>;
    const merchantId = this.posState.getMerchant()?.MerchantId || (env['merchantId'] as string) || '';
    const staffName = (env['staffName'] as string) || '';

    try {
      await lastValueFrom(
        this.posApi.redeemVoucher({
          Reward_Id: voucher.raw['Reward_Id'] ?? voucher.raw['RewardId'] ?? voucher.raw['Id'] ?? voucher.id,
          Merchant_Id: merchantId,
          PhoneNumber: this.customer.PhoneNumber,
          ReferenceNumber: 'POS-' + Date.now(),
          StaffName: staffName,
          StaffPassword: staffPassword,
        })
      );

      await this.showToast('Voucher redeemed successfully.', 'success');
      await this.loadVouchers();
    } catch (err: unknown) {
      const msg =
        (err as { error?: { message?: string; Message?: string } })?.error?.message ||
        (err as { error?: { Message?: string } })?.error?.Message ||
        'Failed to redeem voucher.';
      await this.showToast(msg, 'danger');
    } finally {
      this.redeemingId = null;
    }
  }

  private mapVoucher(raw: Record<string, unknown>, index: number): VoucherViewModel {
    const id = String(
      raw['VoucherId'] ?? raw['Id'] ?? raw['VoucherCode'] ?? raw['Code'] ?? `voucher-${index}`
    );
    const title = String(
      raw['VoucherName'] ?? raw['Title'] ?? raw['Name'] ?? raw['RewardName'] ?? 'Voucher'
    );
    const descriptionOrCode = String(
      raw['Description'] ?? raw['VoucherCode'] ?? raw['Code'] ?? ''
    );

    const rawExpiry =
      raw['ExpiryDate'] ?? raw['ExpiredDate'] ?? raw['ValidUntil'] ?? raw['EndDate'];
    let isExpired = false;
    let expiryDateText = 'No expiry';

    if (rawExpiry) {
      const parsed = new Date(String(rawExpiry));
      if (!Number.isNaN(parsed.getTime())) {
        expiryDateText = parsed.toLocaleDateString();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const expiryDay = new Date(parsed);
        expiryDay.setHours(0, 0, 0, 0);
        isExpired = expiryDay.getTime() < today.getTime();
      } else {
        expiryDateText = String(rawExpiry);
      }
    }

    const statusStr = String(raw['Status'] ?? '').toLowerCase();
    const isUsed =
      Boolean(raw['IsUsed']) ||
      Boolean(raw['IsRedeemed']) ||
      Boolean(raw['Used']) ||
      statusStr === 'used' ||
      statusStr === 'redeemed';

    let statusLabel = 'Available';
    if (isUsed) {
      statusLabel = 'Used';
    } else if (isExpired) {
      statusLabel = 'Expired';
    }

    return {
      raw,
      id,
      title,
      descriptionOrCode,
      expiryDateText,
      isExpired,
      isUsed,
      statusLabel,
      canRedeem: !isUsed && !isExpired,
    };
  }

  private async showToast(
    message: string,
    color: 'success' | 'danger' | 'warning'
  ): Promise<void> {
    if (color === 'success') {
      await this.alertService.showSuccess(message);
    } else {
      await this.alertService.showError(message);
    }
  }
}
