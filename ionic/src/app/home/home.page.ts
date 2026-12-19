import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { logOutOutline } from 'ionicons/icons';

import type { CustomerSession } from '../core/models/member.model';
import { AuthService } from '../core/services/auth.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);

  constructor() {
    addIcons({ logOutOutline });
  }

  get user(): CustomerSession | null {
    return this.authService.currentUser;
  }

  async onLogout(): Promise<void> {
    this.authService.logout();
    const toast = await this.toastController.create({
      message: 'You have been logged out.',
      duration: 2000,
      position: 'top',
      color: 'medium',
    });
    await toast.present();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
