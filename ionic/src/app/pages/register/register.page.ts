import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  calendarOutline,
  callOutline,
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  mailOutline,
  personOutline,
} from 'ionicons/icons';
import { finalize } from 'rxjs/operators';

import { AlertService } from '../../core/services/alert.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
  standalone: false,
})
export class RegisterPage {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly alertService = inject(AlertService);
  private readonly cdr = inject(ChangeDetectorRef);

  // Simple form fields bound with ngModel
  name = '';
  email = '';
  phoneNumber = '';
  birthday = '';
  password = '';
  confirmPassword = '';
  agreeTerms = false;

  // Password visibility toggles
  showPassword = false;
  showConfirmPassword = false;

  // Loading & error states
  isSubmitting = false;
  errorMessage = '';
  fieldErrors: Record<string, string> = {};

  // Prevent selecting a future date for birthday
  readonly maxBirthday = new Date().toISOString().split('T')[0];

  constructor() {
    addIcons({
      personOutline,
      mailOutline,
      callOutline,
      calendarOutline,
      lockClosedOutline,
      eyeOutline,
      eyeOffOutline,
      alertCircleOutline,
    });
  }

  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    this.errorMessage = '';

    if (!this.validateForm()) {
      return;
    }

    this.isSubmitting = true;
    this.cdr.markForCheck();

    this.authService
      .register({
        Name: this.name.trim(),
        Email: this.email.trim(),
        PhoneNumber: this.phoneNumber.trim(),
        Birthday: this.birthday,
        Password: this.password,
        ReferralBy: '',
        EmailSubcribe: 'Yes',
        Image: '',
        ImageByte: '',
      })
      .pipe(
        finalize(() => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: async () => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
          await this.alertService.showPopup(
            'Account Created!',
            'Your account is ready. Please sign in to continue.',
            'success',
          );
          await this.router.navigateByUrl('/login', { replaceUrl: true });
        },
        error: async (err: Error) => {
          this.isSubmitting = false;
          this.errorMessage = err.message || 'Registration failed. Please try again.';
          this.cdr.markForCheck();
          await this.alertService.showPopup('Registration Failed', this.errorMessage, 'error');
        },
      });
  }

  goToLogin(): void {
    void this.router.navigateByUrl('/login');
  }

  private validateForm(): boolean {
    const errors: Record<string, string> = {};

    if (!this.name.trim()) {
      errors['name'] = 'Please enter your full name.';
    }

    const emailTrimmed = this.email.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailTrimmed) {
      errors['email'] = 'Please enter your email address.';
    } else if (!emailPattern.test(emailTrimmed)) {
      errors['email'] = 'Please enter a valid email address.';
    }

    const phoneDigits = this.phoneNumber.trim().replace(/[\s\-+()]/g, '');
    if (!this.phoneNumber.trim()) {
      errors['phoneNumber'] = 'Please enter your phone number.';
    } else if (!/^\d{7,15}$/.test(phoneDigits)) {
      errors['phoneNumber'] = 'Please enter a valid phone number (7–15 digits).';
    }

    if (!this.birthday) {
      errors['birthday'] = 'Please select your birthday.';
    }

    if (!this.password) {
      errors['password'] = 'Please enter a password.';
    } else if (this.password.length < 6) {
      errors['password'] = 'Password must be at least 6 characters.';
    }

    if (!this.confirmPassword) {
      errors['confirmPassword'] = 'Please confirm your password.';
    } else if (this.confirmPassword !== this.password) {
      errors['confirmPassword'] = 'Passwords do not match.';
    }

    if (!this.agreeTerms) {
      errors['agreeTerms'] = 'Please agree to the Terms & Conditions and Privacy Policy.';
    }

    this.fieldErrors = errors;
    return Object.keys(errors).length === 0;
  }
}
