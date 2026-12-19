import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { lastValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MemberProfile, PosApiService } from '../../core/services/pos-api.service';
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
  staffPassword = '';
  isLoading = false;
  errorMessage = '';

  constructor(
    private posApi: PosApiService,
    private posState: PosStateService,
    private router: Router,
    private toastController: ToastController
  ) {}

  ngOnInit(): void {
    this.customer = this.posState.getCustomer();
    if (!this.customer) {
      void this.router.navigate(['/find-customer']);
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
      this.errorMessage = 'No customer selected. Please select a customer first.';
      return;
    }

    const amount = this.parsedAmount;
    if (amount <= 0) {
      this.errorMessage = 'Please enter a valid amount greater than 0.';
      return;
    }

    if (!this.staffPassword.trim()) {
      this.errorMessage = 'Please enter your staff password.';
      return;
    }

    const points = Math.floor(amount);
    const env = environment as Record<string, unknown>;
    const merchantId = this.posState.getMerchant()?.MerchantId || (env['merchantId'] as string) || '';
    const staffName = (env['staffName'] as string) || '';

    this.isLoading = true;
    try {
      // 1. Record initial oldPoints from PosStateService (or fetch if missing)
      let oldPoints = Number(customer.Point ?? 0);
      if (customer.Point === undefined || customer.Point === null) {
        const initialDetails = await lastValueFrom(this.posApi.getMemberDetails(customer.PhoneNumber));
        oldPoints = Number(initialDetails?.Point ?? 0);
      }

      // 2. Call cashSpend
      await lastValueFrom(
        this.posApi.cashSpend({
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
      );

      // 3. Immediately call getMemberDetails to check the new Point balance
      let latestDetails = await lastValueFrom(this.posApi.getMemberDetails(customer.PhoneNumber));
      let newPoints = Number(latestDetails?.Point ?? oldPoints);

      // 4. ONLY if newPoints === oldPoints, call assignPoint then re-fetch getMemberDetails
      if (newPoints === oldPoints) {
        await lastValueFrom(
          this.posApi.assignPoint({
            PhoneNumber: customer.PhoneNumber,
            Point: points,
            MerchantId: merchantId,
            Description: 'Purchase RM' + amount.toFixed(2),
            StaffName: staffName,
            StaffPassword: this.staffPassword,
          })
        );
        latestDetails = await lastValueFrom(this.posApi.getMemberDetails(customer.PhoneNumber));
        newPoints = Number(latestDetails?.Point ?? oldPoints + points);
      }

      // 5. Update PosStateService with the latest points and show clear toast
      const updatedCustomer: MemberProfile = {
        ...customer,
        ...latestDetails,
        Point: newPoints,
      };
      this.posState.setCustomer(updatedCustomer);
      this.customer = updatedCustomer;

      this.amountInput = '';
      this.staffPassword = '';

      const toast = await this.toastController.create({
        message: `${points} points added. New total: ${newPoints}`,
        duration: 3500,
        color: 'success',
        position: 'top',
      });
      await toast.present();
    } catch (err: unknown) {
      const errorObj = err as { error?: { message?: string }; message?: string };
      this.errorMessage =
        errorObj?.error?.message || errorObj?.message || 'Failed to process sale. Please try again.';
    } finally {
      this.isLoading = false;
    }
  }
}
