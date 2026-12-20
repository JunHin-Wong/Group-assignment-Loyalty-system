import { ChangeDetectorRef, Component, inject } from '@angular/core';
import type { OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  callOutline,
  logOutOutline,
  mailOutline,
  ribbonOutline,
  starOutline,
} from 'ionicons/icons';

import type { CustomerSession } from '../../core/models/member.model';
import { AuthService } from '../../core/services/auth.service';
import { HomeService } from '../../core/services/home.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: false,
})
export class ProfilePage implements OnInit {
  user: CustomerSession | null = null;

  private authService = inject(AuthService);
  private homeService = inject(HomeService);
  private router = inject(Router);
  private alertController = inject(AlertController);
  private toastController = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  constructor() {
    addIcons({
      callOutline,
      mailOutline,
      calendarOutline,
      ribbonOutline,
      starOutline,
      logOutOutline,
    });
  }

  ngOnInit(): void {
    this.user = this.authService.currentUser;
  }

  ionViewWillEnter(): void {
    this.user = this.authService.currentUser;
    this.cdr.markForCheck();
  }

  get userInitials(): string {
    const name = this.user?.name?.trim() || 'C';
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  // Pull-to-refresh profile & points
  handleRefresh(event: CustomEvent): void {
    const phone = this.user?.phoneNumber;
    const refresher = event.target as HTMLIonRefresherElement | null;

    if (!phone) {
      refresher?.complete();
      return;
    }

    this.homeService.getMemberDetails(phone).subscribe({
      next: (profile) => {
        if (this.user && profile) {
          const updated: CustomerSession = {
            ...this.user,
            name: profile.Name || this.user.name,
            email: profile.Email || this.user.email,
            birthDate: profile.BirthDate || this.user.birthDate,
            tier: profile.Tier || this.user.tier,
            point: profile.Point ?? this.user.point,
          };
          this.user = updated;
          this.authService.updateSession(updated);
        }
        this.cdr.markForCheck();
        refresher?.complete();
        void this.showToast('Profile refreshed!', 'success');
      },
      error: () => {
        refresher?.complete();
      },
    });
  }

  // Ask for confirmation before logging out
  async confirmLogout(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Log out',
      message: 'Are you sure you want to log out of your account?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
        },
        {
          text: 'Log out',
          role: 'destructive',
          handler: () => {
            void this.onLogout();
          },
        },
      ],
    });
    await alert.present();
  }

  async onLogout(): Promise<void> {
    this.authService.logout();
    await this.showToast('You have been logged out.', 'medium');
    await this.router.navigateByUrl('/login', { replaceUrl: true });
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
