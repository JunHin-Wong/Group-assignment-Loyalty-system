import { ChangeDetectorRef, Component, inject } from '@angular/core';
import type { OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  cafeOutline,
  closeOutline,
  fastFoodOutline,
  flameOutline,
  giftOutline,
  home,
  homeOutline,
  logOutOutline,
  personOutline,
  pricetagOutline,
  qrCodeOutline,
  receiptOutline,
  refreshOutline,
  restaurantOutline,
  sparklesOutline,
  starOutline,
  ticketOutline,
  timeOutline,
} from 'ionicons/icons';
import QRCode from 'qrcode';

import type { CustomerSession, MenuItem, RewardItem } from '../core/models/member.model';
import { AuthService } from '../core/services/auth.service';
import { HomeService } from '../core/services/home.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {
  // Current logged-in customer info
  user: CustomerSession | null = null;

  // Generated QR code image (Base64 data URL) for the customer's phone number
  qrCodeUrl = '';

  // Data loaded from the backend API
  rewards: RewardItem[] = [];
  menuItems: MenuItem[] = [];
  categories: string[] = ['All'];
  selectedCategory = 'All';

  // Loading states so we can show spinners
  isLoadingPoints = false;
  isLoadingRewards = false;
  isLoadingMenu = false;

  // Modals for Enlarged QR, Reward details, and Menu details
  showQrModal = false;
  selectedReward: RewardItem | null = null;
  selectedMenuItem: MenuItem | null = null;

  // Services and controllers
  private authService = inject(AuthService);
  private homeService = inject(HomeService);
  private router = inject(Router);
  private toastController = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  // Prevents calling the API twice on first page load
  private skipFirstEnter = true;

  constructor() {
    // Register all Ionicons used on this page
    addIcons({
      home,
      homeOutline,
      ticketOutline,
      timeOutline,
      personOutline,
      qrCodeOutline,
      giftOutline,
      pricetagOutline,
      starOutline,
      restaurantOutline,
      fastFoodOutline,
      cafeOutline,
      flameOutline,
      refreshOutline,
      logOutOutline,
      closeOutline,
      receiptOutline,
      sparklesOutline,
    });
  }

  ngOnInit(): void {
    this.user = this.authService.currentUser;
    void this.generateQrCode();
    this.loadHomeData();
  }

  // Runs whenever the user returns to this page in Ionic
  ionViewWillEnter(): void {
    if (this.skipFirstEnter) {
      this.skipFirstEnter = false;
      return;
    }
    this.user = this.authService.currentUser;
    void this.generateQrCode();
    this.loadMemberPoints();
  }

  // Load points, rewards, and menu from the API
  loadHomeData(): void {
    this.loadMemberPoints();
    this.loadRewards();
    this.loadMenu();
  }

  // M4: Generate a scannable QR code containing the customer's phone number
  async generateQrCode(): Promise<void> {
    const phone = this.user?.phoneNumber?.trim();
    if (!phone) {
      this.qrCodeUrl = '';
      return;
    }

    try {
      this.qrCodeUrl = await QRCode.toDataURL(phone, {
        width: 220,
        margin: 1,
        color: {
          dark: '#1F1D1B',
          light: '#FFFFFF',
        },
      });
    } catch {
      this.qrCodeUrl = '';
    } finally {
      // Tell Angular to refresh the screen after async QR generation
      this.cdr.markForCheck();
    }
  }

  // M3: Fetch latest member profile & points from POST /api/MemberDetails/GetMemberDetails
  loadMemberPoints(onDone?: () => void): void {
    const phone = this.user?.phoneNumber;
    if (!phone) {
      if (onDone) {
        onDone();
      }
      return;
    }

    this.isLoadingPoints = true;
    this.cdr.markForCheck();

    this.homeService.getMemberDetails(phone).subscribe({
      next: (profile) => {
        if (this.user && profile) {
          const updatedUser: CustomerSession = {
            ...this.user,
            name: profile.Name || this.user.name,
            email: profile.Email || this.user.email,
            phoneNumber: profile.PhoneNumber || this.user.phoneNumber,
            birthDate: profile.BirthDate || this.user.birthDate,
            tier: profile.Tier || this.user.tier,
            accountStatus: profile.AccountStatus || profile.Status || this.user.accountStatus,
            walletId: profile.WalletId || this.user.walletId,
            balance: profile.Balance ?? this.user.balance,
            point: profile.Point ?? this.user.point,
          };

          this.user = updatedUser;
          this.authService.updateSession(updatedUser);
        }
        this.isLoadingPoints = false;
        this.cdr.markForCheck();
        if (onDone) {
          onDone();
        }
      },
      error: () => {
        this.isLoadingPoints = false;
        this.cdr.markForCheck();
        if (onDone) {
          onDone();
        }
      },
    });
  }

  // Fetch available rewards from GET /api/MemberReward/GetRewards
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

  // Fetch active menu items from GET /api/MemberMenu/GetMenuStatusActive
  loadMenu(): void {
    this.isLoadingMenu = true;
    this.cdr.markForCheck();

    this.homeService.getActiveMenu().subscribe({
      next: (list) => {
        this.menuItems = Array.isArray(list) ? list : [];

        // Build unique category pills for the filter bar
        const foundCategories: string[] = ['All'];
        for (const item of this.menuItems) {
          const cat = item.Category?.trim();
          if (cat && !foundCategories.includes(cat)) {
            foundCategories.push(cat);
          }
        }
        this.categories = foundCategories;
        this.isLoadingMenu = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.menuItems = [];
        this.categories = ['All'];
        this.isLoadingMenu = false;
        this.cdr.markForCheck();
      },
    });
  }

  // M3: Pull-to-refresh handler
  handleRefresh(event: CustomEvent): void {
    this.loadRewards();
    this.loadMenu();
    this.loadMemberPoints(() => {
      const refresher = event.target as HTMLIonRefresherElement | null;
      refresher?.complete();
      void this.showToast('Points and rewards updated!', 'success');
    });
  }

  // Manual refresh button in the header (useful when testing on desktop)
  onManualRefresh(): void {
    if (this.isLoadingPoints) {
      return;
    }
    this.loadRewards();
    this.loadMenu();
    this.loadMemberPoints(() => {
      void this.showToast('Latest points refreshed.', 'success');
    });
  }

  // Get first 2 initials for the profile avatar circle (e.g. "G2 Aina" -> "GA")
  get userInitials(): string {
    const name = this.user?.name?.trim() || 'C';
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  // Filter menu items by the selected category pill
  get filteredMenu(): MenuItem[] {
    if (this.selectedCategory === 'All') {
      return this.menuItems;
    }
    return this.menuItems.filter((item) => item.Category?.trim() === this.selectedCategory);
  }

  // Points formula from assignment: RM1 = 1 point, rounded down
  getEarnPoints(price: number | null | undefined): number {
    if (!price || price <= 0) {
      return 0;
    }
    return Math.floor(price);
  }

  // Find the next reward goal to show on the Loyalty Card progress bar
  get nextRewardGoal(): { progressPercent: number; message: string } {
    const currentPoints = this.user?.point ?? 0;

    // Sort rewards by points needed (lowest first)
    const validRewards = this.rewards
      .filter((r) => (r.Point ?? 0) > 0)
      .sort((a, b) => (a.Point ?? 0) - (b.Point ?? 0));

    if (validRewards.length === 0) {
      return {
        progressPercent: currentPoints > 0 ? 100 : 10,
        message: 'Earn 1 pt for every RM1 spent',
      };
    }

    // Find the first reward the customer does not have enough points for yet
    const upcoming = validRewards.find((r) => (r.Point ?? 0) > currentPoints);
    if (!upcoming) {
      const topReward = validRewards[validRewards.length - 1];
      return {
        progressPercent: 100,
        message: `You can redeem ${topReward.Name || topReward.Title || 'a reward'}!`,
      };
    }

    const targetPoints = upcoming.Point ?? 100;
    const remaining = targetPoints - currentPoints;
    const percent = Math.min(100, Math.max(8, Math.round((currentPoints / targetPoints) * 100)));
    const rewardName = upcoming.Name || upcoming.Title || 'next reward';

    return {
      progressPercent: percent,
      message: `${remaining} pts until ${rewardName}`,
    };
  }

  // Progress bar percentage for an individual reward card
  getRewardProgress(reward: RewardItem): number {
    const needed = reward.Point ?? 0;
    const current = this.user?.point ?? 0;
    if (needed <= 0 || current >= needed) {
      return 100;
    }
    return Math.min(100, Math.max(8, Math.round((current / needed) * 100)));
  }

  // Check if customer has enough points for a reward
  isRedeemable(reward: RewardItem): boolean {
    const needed = reward.Point ?? 0;
    const current = this.user?.point ?? 0;
    return current >= needed;
  }

  // Return a clean icon name for each reward card
  getRewardIcon(index: number): string {
    const icons = ['gift-outline', 'pricetag-outline', 'star-outline'];
    return icons[index % icons.length];
  }

  // Convert API ImageByte (if present) into a usable image src
  getMenuImageSrc(item: MenuItem): string | null {
    const raw = item.ImageByte?.trim();
    if (!raw) {
      return null;
    }
    if (raw.startsWith('data:image')) {
      return raw;
    }
    return `data:image/jpeg;base64,${raw}`;
  }

  // Select a menu category filter pill
  selectCategory(category: string): void {
    this.selectedCategory = category;
  }

  // Open or close the enlarged QR code modal
  openQrModal(): void {
    this.showQrModal = true;
  }

  closeQrModal(): void {
    this.showQrModal = false;
  }

  // Open or close reward detail modal
  openRewardDetail(reward: RewardItem): void {
    this.selectedReward = reward;
  }

  closeRewardDetail(): void {
    this.selectedReward = null;
  }

  // Open or close menu detail modal
  openMenuDetail(item: MenuItem): void {
    this.selectedMenuItem = item;
  }

  closeMenuDetail(): void {
    this.selectedMenuItem = null;
  }

  // Navigate to other tabs from Home shortcuts
  goToVouchers(): void {
    void this.router.navigateByUrl('/tabs/vouchers');
  }

  goToProfile(): void {
    void this.router.navigateByUrl('/tabs/profile');
  }

  // Helper to show a toast notification
  private async showToast(message: string, color: 'success' | 'medium' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2000,
      position: 'top',
      color,
    });
    await toast.present();
  }
}
