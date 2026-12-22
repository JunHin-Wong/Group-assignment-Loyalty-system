import { ChangeDetectorRef, Component, NgZone, OnInit } from '@angular/core';
import { Router } from '@angular/router';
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

@Component({
  selector: 'app-add-sale',
  templateUrl: './add-sale.page.html',
  styleUrls: ['./add-sale.page.scss'],
  standalone: false,
})
export class AddSalePage implements OnInit {
  customer: MemberProfile | null = null;
  amountInput: number | string = '';
  staffList: string[] = [];
  staffName = '';
  staffPassword = '';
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

  ngOnInit(): void {
    this.customer = this.posState.getCustomer();
    if (!this.customer) {
      void this.router.navigate(['/find-customer']);
    }
  }

  ionViewWillEnter(): void {
    const latest = this.posState.getCustomer();
    if (!latest?.PhoneNumber) {
      void this.router.navigate(['/find-customer']);
      return;
    }
    this.customer = latest;
    this.cdr.detectChanges();
    void this.loadStaffList();
    void this.refreshCustomerPoints(latest.PhoneNumber);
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
        if (!this.staffName && this.staffList.length > 0) {
          this.staffName = this.staffList[0];
        }
        this.cdr.detectChanges();
      });
    } catch {
      // Allow manual staffName entry if GetAllStaff fails
    }
  }

  private async refreshCustomerPoints(phoneNumber: string): Promise<void> {
    if (!phoneNumber) {
      return;
    }
    try {
      const latestDetails = await lastValueFrom(
        this.posApi.scanMember(phoneNumber).pipe(timeout(15000))
      );
      this.ngZone.run(() => {
        const updatedCustomer: MemberProfile = {
          ...this.customer!,
          ...latestDetails,
          Point: Number(latestDetails?.Point ?? this.customer?.Point ?? 0),
        };
        this.posState.setCustomer(updatedCustomer);
        this.customer = updatedCustomer;
        this.cdr.detectChanges();
      });
    } catch {
      // Keep existing display if refresh fails
    }
  }

  get parsedAmount(): number {
    const num = Number(this.amountInput);
    return Number.isFinite(num) ? num : 0;
  }

  get calculatedPoints(): number {
    return this.parsedAmount > 0 ? Math.floor(this.parsedAmount) : 0;
  }

  get customerInitial(): string {
    const name = this.customer?.Name?.trim();
    if (!name) {
      return '?';
    }
    return name.charAt(0).toUpperCase();
  }

  navigateTo(route: 'add-sale' | 'vouchers' | 'transactions'): void {
    if (route === 'add-sale') {
      return;
    }
    void this.router.navigate([`/${route}`]);
  }

  async onConfirm(): Promise<void> {
    this.errorMessage = '';

    const customer = this.posState.getCustomer() ?? this.customer;
    if (!customer || !customer.PhoneNumber) {
      await this.alertService.showError('No customer selected. Please select a customer first.');
      return;
    }

    const amount = this.parsedAmount;
    if (amount <= 0) {
      await this.alertService.showError('Please enter a valid amount greater than 0.');
      return;
    }

    const staffName = this.staffName.trim();
    if (!staffName) {
      await this.alertService.showError('Please select or enter a staff name.');
      return;
    }

    if (!this.staffPassword.trim()) {
      await this.alertService.showError('Please enter your staff password.');
      return;
    }

    const points = Math.floor(amount);
    const merchantId = this.getMerchantId();

    this.ngZone.run(() => {
      this.isLoading = true;
      this.cdr.detectChanges();
    });

    try {
      // 1. Fetch latest points before spend
      const initialDetails = await lastValueFrom(
        this.posApi.scanMember(customer.PhoneNumber).pipe(timeout(15000))
      );
      const oldPoints = Number(initialDetails?.Point ?? 0);

      // 2. Submit CashSpend
      await lastValueFrom(
        this.posApi
          .cashSpend({
            ReferenceNumber: 'POS-' + Date.now(),
            Amount: amount,
            PhoneNumber: customer.PhoneNumber,
            PaymentMethod: 'Cash',
            ReceiptXaml: '',
            UseStampDiscount: false,
            DiscountAmount: 0,
            GrandAmount: amount,
            MerchantId: merchantId,
            StampUseCount: 0,
            StaffName: staffName,
            StaffPassword: this.staffPassword,
          })
          .pipe(timeout(15000))
      );

      // 3. Fetch updated points
      let latestDetails = await lastValueFrom(
        this.posApi.scanMember(customer.PhoneNumber).pipe(timeout(15000))
      );
      let newPoints = Number(latestDetails?.Point ?? oldPoints);

      // 4. Assign points if CashSpend did not increment them
      if (newPoints === oldPoints) {
        await lastValueFrom(
          this.posApi
            .assignPoint({
              PhoneNumber: customer.PhoneNumber,
              Point: points,
              MerchantId: merchantId,
              Description: 'Purchase RM' + amount.toFixed(2),
              StaffName: staffName,
              StaffPassword: this.staffPassword,
            })
            .pipe(timeout(15000))
        );
        latestDetails = await lastValueFrom(
          this.posApi.scanMember(customer.PhoneNumber).pipe(timeout(15000))
        );
        newPoints = Number(latestDetails?.Point ?? oldPoints + points);
      }

      // 5. Update state and notify user
      this.ngZone.run(() => {
        const updatedCustomer: MemberProfile = {
          ...customer,
          ...latestDetails,
          Point: newPoints,
        };
        this.posState.setCustomer(updatedCustomer);
        this.customer = updatedCustomer;

        this.amountInput = '';
        this.staffPassword = '';
        this.isLoading = false;
        this.cdr.detectChanges();
      });

      const pointsAdded = newPoints - oldPoints;
      await this.alertService.showSuccess(`${pointsAdded} points added. New total: ${newPoints}`);
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Failed to process sale. Please try again.');
      this.ngZone.run(() => {
        this.errorMessage = msg;
        this.isLoading = false;
        this.cdr.detectChanges();
      });
      await this.alertService.showError(msg);
    } finally {
      this.ngZone.run(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      });
    }
  }
}