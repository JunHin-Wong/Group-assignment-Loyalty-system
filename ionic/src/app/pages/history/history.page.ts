import { ChangeDetectorRef, Component, inject } from '@angular/core';
import type { OnInit } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowDownCircleOutline,
  arrowUpCircleOutline,
  receiptOutline,
  refreshOutline,
  timeOutline,
} from 'ionicons/icons';

import type { HistoryRecord } from '../../core/models/member.model';
import { AuthService } from '../../core/services/auth.service';
import { HomeService } from '../../core/services/home.service';

@Component({
  selector: 'app-history',
  templateUrl: './history.page.html',
  styleUrls: ['./history.page.scss'],
  standalone: false,
})
export class HistoryPage implements OnInit {
  records: HistoryRecord[] = [];
  isLoading = false;

  private authService = inject(AuthService);
  private homeService = inject(HomeService);
  private toastController = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);
  private skipFirstEnter = true;

  constructor() {
    addIcons({
      receiptOutline,
      timeOutline,
      refreshOutline,
      arrowUpCircleOutline,
      arrowDownCircleOutline,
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

  // M5: Load transaction history sorted newest first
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

  handleRefresh(event: CustomEvent): void {
    this.loadHistory(() => {
      const refresher = event.target as HTMLIonRefresherElement | null;
      refresher?.complete();
      void this.showToast('History updated!', 'success');
    });
  }

  formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) {
      return '';
    }
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) {
      return dateStr.slice(0, 16).replace('T', ' ');
    }
    return date.toLocaleString('en-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  formatPoints(point: number | null | undefined): string {
    const value = point ?? 0;
    return value > 0 ? `+${value} pts` : `${value} pts`;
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
