import { ChangeDetectorRef, Component, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { lastValueFrom } from 'rxjs';
import { timeout } from 'rxjs/operators';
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
}