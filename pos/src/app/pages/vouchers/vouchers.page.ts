import { ChangeDetectorRef, Component, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { lastValueFrom } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { AlertService } from '../../core/services/alert.service';
import {
  extractApiErrorMessage,
  MemberProfile,
  PosApiService,
  StaffMember,
} from '../../core/services/pos-api.service';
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
export class VouchersPage {
  customer: MemberProfile | null = null;
  vouchers: VoucherViewModel[] = [];
  staffList: string[] = [];
  selectedStaffName = '';
  isLoading = false;
  redeemingId: string | null = null;
  errorMessage = '';

  constructor(
    private posApi: PosApiService,
    private posState: PosStateService,
    private router: Router,
    private alertController: AlertController,
    private alertService: AlertService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {}

  ionViewWillEnter(): void {
    this.customer = this.posState.getCustomer();
    if (!this.customer || !this.customer.PhoneNumber) {
      void this.router.navigate(['/find-customer']);
      return;
    }
    void this.loadStaffList();
    void this.loadVouchers();
  }

  private getMerchantId(): string {
    return this.posState.getMerchant()?.MerchantId || '';
  }

  private async loadStaffList(): Promise<void> {
    const merchantId = this.getMerchantId();
    if (!merchantId) {
      return;
    }
    try {
      const response = await lastValueFrom(
        this.posApi.getAllStaff(merchantId).pipe(timeout(15000))
      );
      const names = (Array.isArray(response) ? response : [])
        .map((item: StaffMember | string) => {
          if (typeof item === 'string') {
            return item.trim();
          }
          return String(
            item?.StaffName ?? item?.['staffName'] ?? item?.Name ?? item?.['name'] ?? ''
          ).trim();
        })
        .filter((name) => Boolean(name));

      this.ngZone.run(() => {
        this.staffList = Array.from(new Set(names));
        if (!this.selectedStaffName && this.staffList.length > 0) {
          this.selectedStaffName = this.staffList[0];
        }
        this.cdr.detectChanges();
      });
    } catch {
      // Keep manual staff name input fallback if GetAllStaff fails
    }
  }

  get customerInitial(): string {
    const name = this.customer?.Name?.trim();
    return name ? name.charAt(0).toUpperCase() : '?';
  }

  navigateTo(route: 'add-sale' | 'vouchers' | 'rewards' | 'transactions'): void {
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

    this.ngZone.run(() => {
      this.isLoading = true;
      this.errorMessage = '';
      this.cdr.detectChanges();
    });

    try {
      const response = await lastValueFrom(
        this.posApi.getVouchers(phone).pipe(timeout(15000))
      );
      const list = Array.isArray(response) ? response : [];
      this.ngZone.run(() => {
        this.vouchers = list.map((item, idx) =>
          this.mapVoucher(item as Record<string, unknown>, idx)
        );
        this.cdr.detectChanges();
      });
      if (list.length === 0) {
        await this.alertService.showError('No voucher found for this member.', 'Empty Voucher');
      }
    } catch (err: unknown) {
      const rawMsg = extractApiErrorMessage(err, 'Failed to load vouchers. Please try again.');
      const isNoVoucher =
        /no voucher/i.test(rawMsg) ||
        /unexpected token.*no voucher/i.test(rawMsg);
      const msg = isNoVoucher ? 'No voucher found for this member.' : rawMsg;

      this.ngZone.run(() => {
        this.vouchers = [];
        this.errorMessage = msg;
        this.cdr.detectChanges();
      });
      if (isNoVoucher) {
        await this.alertService.showError(msg, 'Empty Voucher');
      } else {
        await this.alertService.showError(msg);
      }
    } finally {
      this.ngZone.run(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      });
    }
  }

  async onRedeemClick(voucher: VoucherViewModel): Promise<void> {
    if (!voucher.canRedeem || this.redeemingId !== null) {
      return;
    }

    if (this.staffList.length === 0) {
      await this.loadStaffList();
    }

    const defaultStaff = this.selectedStaffName || this.staffList[0] || '';
    const staffHint =
      this.staffList.length > 0 ? `Staff: ${this.staffList.join(', ')}` : undefined;

    const alert = await this.alertController.create({
      header: 'Redeem Voucher',
      subHeader: staffHint,
      message: `Enter staff name and password to redeem "${voucher.title}".`,
      backdropDismiss: false,
      inputs: [
        {
          name: 'staffName',
          type: 'text',
          placeholder: 'Staff name',
          value: defaultStaff,
        },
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
          handler: (data: { staffName?: string; staffPassword?: string }) => {
            const staffName = data?.staffName?.trim() || '';
            const password = data?.staffPassword?.trim() || '';
            if (!staffName) {
              void this.showToast('Please enter staff name.', 'warning');
              return false;
            }
            if (!password) {
              void this.showToast('Please enter staff password.', 'warning');
              return false;
            }
            this.selectedStaffName = staffName;
            void this.executeRedeem(voucher, staffName, password);
            return true;
          },
        },
      ],
    });

    await alert.present();
  }

  private async executeRedeem(
    voucher: VoucherViewModel,
    staffName: string,
    staffPassword: string
  ): Promise<void> {
    if (!this.customer?.PhoneNumber) {
      return;
    }

    this.ngZone.run(() => {
      this.redeemingId = voucher.id;
      this.cdr.detectChanges();
    });
    const merchantId = this.getMerchantId();

    try {
      const responseText = await lastValueFrom(
        this.posApi
          .redeemVoucher({
            Reward_Id:
              voucher.raw['Reward_Id'] ?? voucher.raw['RewardId'] ?? voucher.raw['Id'] ?? voucher.id,
            Merchant_Id: merchantId,
            PhoneNumber: this.customer.PhoneNumber,
            ReferenceNumber: 'POS-' + Date.now(),
            StaffName: staffName,
            StaffPassword: staffPassword,
          })
          .pipe(timeout(15000))
      );

      const message = (responseText ?? '').trim();
      const isSuccess =
        message === 'Scan Voucher Successful' || message.toLowerCase().includes('success');

      if (!isSuccess) {
        await this.showToast(message || 'Failed to redeem voucher.', 'danger');
        return;
      }

      const successAlert = await this.alertController.create({
        header: 'Success',
        message: message || 'Scan Voucher Successful',
        buttons: ['OK'],
      });
      await successAlert.present();
      await this.loadVouchers();
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Failed to redeem voucher.');
      await this.showToast(msg, 'danger');
    } finally {
      this.ngZone.run(() => {
        this.redeemingId = null;
        this.cdr.detectChanges();
      });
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
