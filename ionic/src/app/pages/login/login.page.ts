import { Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import type { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  callOutline,
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  mailOutline,
} from 'ionicons/icons';
import { finalize } from 'rxjs/operators';

import { AuthService } from '../../core/services/auth.service';

function emailOrPhoneValidator(control: AbstractControl): ValidationErrors | null {
  const raw = String(control.value ?? '').trim();
  if (!raw) {
    return null;
  }

  if (raw.includes('@')) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailPattern.test(raw) ? null : { invalidIdentifier: true };
  }

  const phoneDigits = raw.replace(/[\s\-+()]/g, '');
  const phonePattern = /^\d{7,15}$/;
  return phonePattern.test(phoneDigits) ? null : { invalidIdentifier: true };
}

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);

  readonly loginForm: FormGroup;
  showPassword = false;
  isSubmitting = false;
  errorMessage = '';

  constructor() {
    addIcons({
      mailOutline,
      callOutline,
      lockClosedOutline,
      eyeOutline,
      eyeOffOutline,
      alertCircleOutline,
    });

    this.loginForm = this.fb.group({
      identifier: ['', [Validators.required, emailOrPhoneValidator]],
      password: ['', [Validators.required]],
    });
  }

  get identifierControl(): AbstractControl {
    return this.loginForm.controls['identifier'];
  }

  get passwordControl(): AbstractControl {
    return this.loginForm.controls['password'];
  }

  get identifierIcon(): string {
    const value = String(this.identifierControl.value ?? '').trim();
    if (value && !value.includes('@') && /^\+?[\d\s\-()]+$/.test(value)) {
      return 'call-outline';
    }
    return 'mail-outline';
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    this.errorMessage = '';

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const identifier = String(this.identifierControl.value ?? '').trim();
    const password = String(this.passwordControl.value ?? '');

    this.isSubmitting = true;

    this.authService
      .login(identifier, password)
      .pipe(
        finalize(() => {
          this.isSubmitting = false;
        }),
      )
      .subscribe({
        next: async (session) => {
          await this.showToast(`Welcome back, ${session.name}!`, 'success');
          await this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
        },
        error: (err: Error) => {
          this.errorMessage = err.message || 'Sign in failed. Please try again.';
        },
      });
  }

  onRegisterClick(): void {
    void this.router.navigateByUrl('/register');
  }

  private async showToast(message: string, color: 'success' | 'danger' | 'medium'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2500,
      position: 'top',
      color,
    });
    await toast.present();
  }
}
