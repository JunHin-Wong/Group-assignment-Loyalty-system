import { ChangeDetectorRef, Component, inject } from '@angular/core';
import type { OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  cardOutline,
  closeOutline,
  giftOutline,
  receiptOutline,
  refreshOutline,
  restaurantOutline,
  ticketOutline,
} from 'ionicons/icons';

import type { HistoryRecord } from '../../core/models/member.model';
import { AuthService } from '../../core/services/auth.service';
import { HomeService } from '../../core/services/home.service';

interface HistoryMonthGroup {
  monthLabel: string;
  items: HistoryRecord[];
}

@Component({
  selector: 'app-history',
  templateUrl: './history.page.html',
  styleUrls: ['./history.page.scss'],
  standalone: false,
})
export class HistoryPage implements OnInit {
  // All transaction records from the API (sorted newest first)
  records: HistoryRecord[] = [];

  // Category filter pills (including Payments for cash/wallet spend records)
  categories = ['All', 'Earned', 'Redeemed', 'Vouchers', 'Payments'];
  selectedCategory = 'All';

  // Loading & modal states
  isLoading = false;
  selectedRecord: HistoryRecord | null = null;

  private authService = inject(AuthService);
  private homeService = inject(HomeService);
  private router = inject(Router);
  private toastController = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);
  private skipFirstEnter = true;

  constructor() {
    addIcons({
      arrowBackOutline,
      refreshOutline,
      restaurantOutline,
      giftOutline,
      ticketOutline,
      cardOutline,
      receiptOutline,
      closeOutline,
    });
  }

  ngOnInit(): void {
    this.loadHistory();
  }

  ionViewWillEnter(): void {
    if (this.skipFirstEnter) {
      this.skipFirstEnter = false;
      return;
    }
    this.loadHistory();
  }

  // M5: Load transaction history from POST /api/History/GetAllRecordByPhoneNumber
  loadHistory(onDone?: () => void): void {
    const phone = this.authService.currentUser?.phoneNumber;
    if (!phone) {
      this.records = [];
      this.cdr.markForCheck();
      if (onDone) {
        onDone();
      }
      return;
    }

    this.isLoading = true;
    this.cdr.markForCheck();

    this.homeService.getHistoryByPhone(phone).subscribe({
      next: (list) => {
        const items = Array.isArray(list) ? [...list] : [];
        // Sort newest first by DateTime
        items.sort((a, b) => {
          const timeA = a.DateTime ? new Date(a.DateTime).getTime() : 0;
          const timeB = b.DateTime ? new Date(b.DateTime).getTime() : 0;
          return timeB - timeA;
        });
        this.records = items;
        this.isLoading = false;
        this.cdr.markForCheck();
        if (onDone) {
          onDone();
        }
      },
      error: () => {
        this.records = [];
        this.isLoading = false;
        this.cdr.markForCheck();
        if (onDone) {
          onDone();
        }
      },
    });
  }

  // Pull-to-refresh handler
  handleRefresh(event: CustomEvent): void {
    this.loadHistory(() => {
      const refresher = event.target as HTMLIonRefresherElement | null;
      refresher?.complete();
      void this.showToast('History updated!', 'success');
    });
  }

  goBackHome(): void {
    void this.router.navigateByUrl('/tabs/home');
  }

  selectCategory(category: string): void {
    this.selectedCategory = category;
  }

  // Filter records by the selected category pill
  get filteredRecords(): HistoryRecord[] {
    if (this.selectedCategory === 'All') {
      return this.records;
    }

    return this.records.filter((item) => {
      const kind = this.getRecordKind(item);
      if (this.selectedCategory === 'Earned') {
        return (item.Point ?? 0) > 0;
      }
      if (this.selectedCategory === 'Redeemed') {
        return kind === 'redeemed';
      }
      if (this.selectedCategory === 'Vouchers') {
        return kind === 'voucher';
      }
      if (this.selectedCategory === 'Payments') {
        return (item.Amount ?? 0) > 0 || (item.Type || '').toLowerCase().includes('payment');
      }
      return true;
    });
  }

  // Group filtered records by Month & Year (e.g. "December 2026")
  get groupedRecords(): HistoryMonthGroup[] {
    const groups: HistoryMonthGroup[] = [];

    for (const item of this.filteredRecords) {
      const monthLabel = this.getMonthYearLabel(item.DateTime);
      let group = groups.find((g) => g.monthLabel === monthLabel);
      if (!group) {
        group = { monthLabel, items: [] };
        groups.push(group);
      }
      group.items.push(item);
    }

    return groups;
  }

  // Decide the kind of record for icons and filtering
  getRecordKind(item: HistoryRecord): 'voucher' | 'redeemed' | 'earned' {
    const typeText = `${item.Type || ''} ${item.Description || ''}`.toLowerCase();
    if (typeText.includes('voucher')) {
      return 'voucher';
    }
    if ((item.Point ?? 0) < 0 || typeText.includes('redeem')) {
      return 'redeemed';
    }
    return 'earned';
  }

  // Pick the right icon for each transaction card
  getRecordIcon(item: HistoryRecord): string {
    const kind = this.getRecordKind(item);
    if (kind === 'voucher') {
      return 'ticket-outline';
    }
    if (kind === 'redeemed') {
      return 'gift-outline';
    }
    return 'restaurant-outline';
  }

  // Title shown on the card
  getRecordTitle(item: HistoryRecord): string {
    if (item.Type && item.Type.trim()) {
      return item.Type.trim();
    }
    if (item.Description && item.Description.trim()) {
      return item.Description.trim();
    }
    return 'Loyalty Transaction';
  }

  // Right-side label: "+45 PTS", "-100 PTS", or "Applied"
  getPointsLabel(item: HistoryRecord): string {
    const pts = item.Point ?? 0;
    if (pts > 0) {
      return `+${pts} PTS`;
    }
    if (pts < 0) {
      return `${pts} PTS`;
    }
    return 'Applied';
  }

  // Format date & time like "Dec 18, 2026 • 7:30 PM"
  formatDateTime(dateStr: string | null | undefined): string {
    if (!dateStr) {
      return '';
    }
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) {
      return dateStr.slice(0, 16).replace('T', ' ');
    }

    const datePart = date.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
    const timePart = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} • ${timePart}`;
  }

  // Format month heading like "December 2026"
  getMonthYearLabel(dateStr: string | null | undefined): string {
    if (!dateStr) {
      return 'Earlier';
    }
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) {
      return 'Earlier';
    }
    return date.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }

  openRecordDetail(item: HistoryRecord): void {
    this.selectedRecord = item;
  }

  closeRecordDetail(): void {
    this.selectedRecord = null;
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
