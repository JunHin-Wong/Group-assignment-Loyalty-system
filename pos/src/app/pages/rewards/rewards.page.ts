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
} from '../../core/services/pos-api.service';
import { PosStateService } from '../../core/services/pos-state.service';

@Component({
  selector: 'app-rewards',
  templateUrl: './rewards.page.html',
  styleUrls: ['./rewards.page.scss'],
  standalone: false,
})
export class RewardsPage {
  customer: MemberProfile | null = null;
  rewards: any[] = [];
  isLoading = false;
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
    void this.loadRewards();
  }

  get customerInitial(): string {
    const name = this.customer?.Name?.trim();
    return name ? name.charAt(0).toUpperCase() : '?';
  }

  navigateTo(route: 'add-sale' | 'vouchers' | 'rewards' | 'transactions'): void {
    if (route === 'rewards') {
      return;
    }
    void this.router.navigate([`/${route}`]);
  }

  async loadRewards(): Promise<void> {
    if (this.rewards.length > 0) {
      return;
    }

    this.ngZone.run(() => {
      this.isLoading = true;
      this.errorMessage = '';
      this.cdr.detectChanges();
    });

    try {
      const res = await lastValueFrom(
        this.posApi.getAllRewards().pipe(timeout(15000))
      );

      this.ngZone.run(() => {
        this.rewards = Array.isArray(res) ? res : [];
        this.cdr.detectChanges();
      });
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Failed to load rewards.');
      this.ngZone.run(() => {
        this.errorMessage = msg;
        this.cdr.detectChanges();
      });
    } finally {
      this.ngZone.run(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      });
    }
  }

  async onRewardClick(reward: any): Promise<void> {
    const rewardTitle = reward.Title || reward.Name || 'this reward';

    const alert = await this.alertController.create({
      header: 'Redeem Reward',
      message: `Enter staff name and password to redeem "${rewardTitle}".`,
      inputs: [
        {
          name: 'staffName',
          type: 'text',
          placeholder: 'Staff Name',
        },
        {
          name: 'staffPassword',
          type: 'password',
          placeholder: 'Staff Password',
        },
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
        },
        {
          text: 'Redeem',
          handler: (data) => {
            const staffName = (data.staffName || '').trim();
            const staffPassword = (data.staffPassword || '').trim();
            if (!staffName || !staffPassword) {
              void this.alertService.showError(
                'Please enter both staff name and password.'
              );
              return false;
            }
            void this.redeemReward(reward, staffName, staffPassword);
            return true;
          },
        },
      ],
    });

    await alert.present();
  }

  private async redeemReward(
    reward: any,
    staffName: string,
    staffPassword: string
  ): Promise<void> {
    if (!this.customer?.PhoneNumber) {
      return;
    }

 const rewardId = String(reward.Reward_Id ?? reward.RewardId ?? reward.Id ?? reward.id ?? '');
    const refNumber = `POS-${Date.now()}`;

    this.ngZone.run(() => {
      this.isLoading = true;
      this.cdr.detectChanges();
    });

    try {
      await lastValueFrom(
        this.posApi
          .redeemVoucher({
            Reward_Id: rewardId,
            Merchant_Id: 'M-0025',
            PhoneNumber: this.customer.PhoneNumber,
            ReferenceNumber: refNumber,
            StaffName: staffName,
            StaffPassword: staffPassword,
          })
          .pipe(timeout(15000))
      );

      const cost = Number(reward.Point ?? reward.Points ?? 0);
      if (Number.isFinite(cost) && cost > 0 && this.customer) {
        const currentPts = Number((this.customer as any).Point ?? 0);
        (this.customer as any).Point = Math.max(0, currentPts - cost);
        this.posState.setCustomer(this.customer);
      }

      await this.alertService.showSuccess('Reward redeemed successfully!');
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Failed to redeem reward.');
      await this.alertService.showError(msg);
    } finally {
      this.ngZone.run(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      });
    }
  }
}