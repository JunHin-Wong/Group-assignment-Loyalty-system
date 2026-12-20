import { ChangeDetectorRef, Component, inject } from '@angular/core';
import type { OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  arrowForwardOutline,
  closeOutline,
  giftOutline,
  refreshOutline,
  star,
  ticketOutline,
} from 'ionicons/icons';
import QRCode from 'qrcode';

import { environment } from '../../../environments/environment';
import type { CustomerSession, RewardItem, VoucherItem } from '../../core/models/member.model';
import { AuthService } from '../../core/services/auth.service';
import { HomeService } from '../../core/services/home.service';

@Component({
  selector: 'app-vouchers',
  templateUrl: './vouchers.page.html',
  styleUrls: ['./vouchers.page.scss'],
  standalone: false,
})
export class VouchersPage implements OnInit {
  // Current logged-in customer info
  user: CustomerSession | null = null;

  // Data from the backend API
  vouchers: VoucherItem[] = [];
  rewards: RewardItem[] = [];

  // Toggle between showing only active vouchers vs all vouchers (including expired)
  showAllVouchers = false;
  showAllRewards = false;

  // Loading states
  isLoadingVouchers = false;
  isLoadingRewards = false;
  isLoadingDetail = false;

  // Modal states & QR code for counter redemption
  selectedVoucher: VoucherItem | null = null;
  selectedReward: RewardItem | null = null;
  qrCodeUrl = '';

  // Track any broken image URLs so we can fall back to an icon
  private failedImageIds = new Set<number>();

  private authService = inject(AuthService);
  private homeService = inject(HomeService);
  private router = inject(Router);
  private toastController = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);
  private skipFirstEnter = true;

  constructor() {
    addIcons({
      arrowBackOutline,
      arrowForwardOutline,
      refreshOutline,
      star,
      ticketOutline,
      giftOutline,
      closeOutline,
    });
  }

  ngOnInit(): void {
    this.user = this.authService.currentUser;
    void this.generateQrCode();
    this.loadPageData();
  }

  ionViewWillEnter(): void {
    if (this.skipFirstEnter) {
      this.skipFirstEnter = false;
      return;
    }
    this.user = this.authService.currentUser;
    void this.generateQrCode();
    this.loadPageData();
  }

  // Load latest points, vouchers, and rewards from the API
  loadPageData(onDone?: () => void): void {
    this.loadLatestPoints();
    this.loadRewards();
    this.loadVouchers(onDone);
  }

  // Generate QR code for customer's phone number so cashier can scan it
  async generateQrCode(): Promise<void> {
    const phone = this.user?.phoneNumber?.trim();
    if (!phone) {
      this.qrCodeUrl = '';
      return;
    }
    try {
      this.qrCodeUrl = await QRCode.toDataURL(phone, {
        width: 190,
        margin: 1,
        color: { dark: '#1F1D1B', light: '#FFFFFF' },
      });
    } catch {
      this.qrCodeUrl = '';
    } finally {
      this.cdr.markForCheck();
    }
  }

  // Refresh latest points balance via POST /api/MemberDetails/GetMemberDetails
  loadLatestPoints(): void {
    const phone = this.user?.phoneNumber;
    if (!phone) {
      return;
    }

    this.homeService.getMemberDetails(phone).subscribe({
      next: (profile) => {
        if (this.user && profile) {
          const updated: CustomerSession = {
            ...this.user,
            name: profile.Name || this.user.name,
            tier: profile.Tier || this.user.tier,
            point: profile.Point ?? this.user.point,
          };
          this.user = updated;
          this.authService.updateSession(updated);
          this.cdr.markForCheck();
        }
      },
      error: () => {
        // Keep existing cached points if request fails
      },
    });
  }

  // M6: Load customer's vouchers via POST /api/MemberVoucher/GetVoucherByPhone
  loadVouchers(onDone?: () => void): void {
    const phone = this.user?.phoneNumber;
    if (!phone) {
      this.vouchers = [];
      this.cdr.markForCheck();
      if (onDone) {
        onDone();
      }
      return;
    }

    this.isLoadingVouchers = true;
    this.cdr.markForCheck();

    this.homeService.getVouchersByPhone(phone).subscribe({
      next: (list) => {
        this.vouchers = Array.isArray(list) ? list : [];
        this.isLoadingVouchers = false;
        this.cdr.markForCheck();
        if (onDone) {
          onDone();
        }
      },
      error: () => {
        this.vouchers = [];
        this.isLoadingVouchers = false;
        this.cdr.markForCheck();
        if (onDone) {
          onDone();
        }
      },
    });
  }

  // Load rewards to claim with points via GET /api/MemberReward/GetRewards
  loadRewards(): void {
    this.isLoadingRewards = true;
    this.cdr.markForCheck();

    this.homeService.getRewards().subscribe({
      next: (list) => {
        this.rewards = Array.isArray(list) ? list : [];
        this.isLoadingRewards = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.rewards = [];
        this.isLoadingRewards = false;
        this.cdr.markForCheck();
      },
    });
  }

  // Pull-to-refresh handler
  handleRefresh(event: CustomEvent): void {
    this.loadPageData(() => {
      const refresher = event.target as HTMLIonRefresherElement | null;
      refresher?.complete();
      void this.showToast('Vouchers and points updated!', 'success');
    });
  }

  goBackHome(): void {
    void this.router.navigateByUrl('/tabs/home');
  }

  toggleAllVouchers(): void {
    this.showAllVouchers = !this.showAllVouchers;
  }

  toggleAllRewards(): void {
    this.showAllRewards = !this.showAllRewards;
  }

  // Active vouchers only
  get activeVouchers(): VoucherItem[] {
    return this.vouchers.filter((v) => !this.isExpired(v));
  }

  // Vouchers shown in the list (shows active first, or all if toggled / none active)
  get displayedVouchers(): VoucherItem[] {
    if (this.showAllVouchers) {
      return this.vouchers;
    }
    const active = this.activeVouchers;
    return active.length > 0 ? active.slice(0, 3) : this.vouchers.slice(0, 3);
  }

  // Rewards shown in the 2-column grid
  get displayedRewards(): RewardItem[] {
    return this.showAllRewards ? this.rewards : this.rewards.slice(0, 4);
  }

  // Progress bar message for the top Points Balance card
  get nextRewardInfo(): { percent: number; text: string } {
    const currentPoints = this.user?.point ?? 0;
    const sorted = this.rewards
      .filter((r) => (r.Point ?? 0) > 0)
      .sort((a, b) => (a.Point ?? 0) - (b.Point ?? 0));

    if (sorted.length === 0) {
      return {
        percent: currentPoints > 0 ? 100 : 12,
        text: 'Earn 1 pt for every RM1 spent',
      };
    }

    const next = sorted.find((r) => (r.Point ?? 0) > currentPoints);
    if (!next) {
      return {
        percent: 100,
        text: 'Ready to redeem any available reward!',
      };
    }

    const target = next.Point ?? 100;
    const remaining = target - currentPoints;
    const percent = Math.min(100, Math.max(10, Math.round((currentPoints / target) * 100)));
    return {
      percent,
      text: `${remaining} pts to next reward`,
    };
  }

  // Big highlight text for the left side of the voucher ticket (e.g. "RM5 OFF" or "10 PTS")
  getVoucherHighlight(voucher: VoucherItem): string {
    if (voucher.DiscountAmount && voucher.DiscountAmount > 0) {
      return `RM${voucher.DiscountAmount} OFF`;
    }
    if (voucher.Point && voucher.Point > 0) {
      return `${voucher.Point} PTS`;
    }
    return 'VOUCHER';
  }

  // Short sub-label under the voucher highlight
  getVoucherSubHighlight(voucher: VoucherItem): string {
    return voucher.ShortTitle || voucher.Category || 'Member Perk';
  }

  // Get image src from Base64 ImageByte or server Image filename (e.g. https://.../file.jpg)
  getRewardImageSrc(reward: RewardItem): string | null {
    const id = reward.Id ?? -1;
    if (this.failedImageIds.has(id)) {
      return null;
    }

    const base64 = reward.ImageByte?.trim();
    if (base64) {
      return base64.startsWith('data:image') ? base64 : `data:image/jpeg;base64,${base64}`;
    }

    const fileName = reward.Image?.trim();
    if (fileName) {
      if (fileName.startsWith('http://') || fileName.startsWith('https://')) {
        return fileName;
      }
      return `${environment.apiBaseUrl}/${fileName.replace(/^\/+/, '')}`;
    }

    return null;
  }

  onRewardImageError(rewardId: number | undefined): void {
    if (rewardId !== undefined) {
      this.failedImageIds.add(rewardId);
      this.cdr.markForCheck();
    }
  }

  // Format date nicely like "Dec 31, 2026"
  formatExpiry(dateStr: string | null | undefined): string {
    if (!dateStr) {
      return 'No expiry';
    }
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) {
      return dateStr.slice(0, 10);
    }
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  isExpired(voucher: VoucherItem): boolean {
    if (voucher.Status?.toLowerCase() === 'expired') {
      return true;
    }
    if (!voucher.ExpireDate) {
      return false;
    }
    return new Date(voucher.ExpireDate).getTime() < Date.now();
  }

  canRedeem(reward: RewardItem): boolean {
    return (this.user?.point ?? 0) >= (reward.Point ?? 0);
  }

  // M6: Open voucher detail modal & fetch fresh detail via POST /api/MemberVoucher/GetVoucherById
  openVoucherDetail(voucher: VoucherItem): void {
    this.selectedVoucher = voucher;
    const phone = this.user?.phoneNumber;
    const rewardId = voucher.RewardId;

    if (phone && rewardId) {
      this.isLoadingDetail = true;
      this.cdr.markForCheck();

      this.homeService.getVoucherById(rewardId, phone).subscribe({
        next: (detail) => {
          if (detail && this.selectedVoucher) {
            this.selectedVoucher = { ...this.selectedVoucher, ...detail };
          }
          this.isLoadingDetail = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoadingDetail = false;
          this.cdr.markForCheck();
        },
      });
    }
  }

  closeVoucherDetail(): void {
    this.selectedVoucher = null;
  }

  // Open reward redeem modal
  openRewardModal(reward: RewardItem): void {
    this.selectedReward = reward;
  }

  closeRewardModal(): void {
    this.selectedReward = null;
  }

  private async showToast(message: string, color: 'success' | 'medium'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2000,
      position: 'top',
      color,
    });
    await toast.present();
  }
}
