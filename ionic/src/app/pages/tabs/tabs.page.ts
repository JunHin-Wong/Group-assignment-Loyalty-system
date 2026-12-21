import { ChangeDetectorRef, Component, inject } from '@angular/core';
import type { OnInit } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  closeOutline,
  home,
  homeOutline,
  person,
  personOutline,
  qrCodeOutline,
  ticket,
  ticketOutline,
  time,
  timeOutline,
} from 'ionicons/icons';
import QRCode from 'qrcode';

import type { CustomerSession } from '../../core/models/member.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-tabs',
  templateUrl: './tabs.page.html',
  styleUrls: ['./tabs.page.scss'],
  standalone: false,
})
export class TabsPage implements OnInit {
  showQrModal = false;
  qrCodeUrl = '';
  activeTab = 'home';

  private authService = inject(AuthService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  constructor() {
    addIcons({
      home,
      homeOutline,
      ticket,
      ticketOutline,
      time,
      timeOutline,
      person,
      personOutline,
      qrCodeOutline,
      closeOutline,
    });
  }

  ngOnInit(): void {
    this.updateActiveTab(this.router.url);
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.updateActiveTab(event.urlAfterRedirects);
      }
    });
  }

  get user(): CustomerSession | null {
    return this.authService.currentUser;
  }

  // Check which tab is currently active
  isTabActive(tabPath: string): boolean {
    return this.activeTab === tabPath;
  }

  // Navigate to the selected tab page
  goToTab(tabPath: string): void {
    this.activeTab = tabPath;
    void this.router.navigateByUrl(`/tabs/${tabPath}`);
  }

  private updateActiveTab(url: string): void {
    if (url.includes('/tabs/vouchers')) {
      this.activeTab = 'vouchers';
    } else if (url.includes('/tabs/history')) {
      this.activeTab = 'history';
    } else if (url.includes('/tabs/profile')) {
      this.activeTab = 'profile';
    } else {
      this.activeTab = 'home';
    }
    this.cdr.markForCheck();
  }

  // Open the shared enlarged QR modal from any tab
  async openQrModal(): Promise<void> {
    this.showQrModal = true;
    const phone = this.user?.phoneNumber?.trim();

    if (phone) {
      try {
        this.qrCodeUrl = await QRCode.toDataURL(phone, {
          width: 240,
          margin: 1,
          color: { dark: '#1F1D1B', light: '#FFFFFF' },
        });
      } catch {
        this.qrCodeUrl = '';
      }
    } else {
      this.qrCodeUrl = '';
    }

    this.cdr.markForCheck();
  }

  closeQrModal(): void {
    this.showQrModal = false;
  }
}
