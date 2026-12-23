import { ChangeDetectorRef, Component, NgZone, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Html5Qrcode } from 'html5-qrcode';
import jsQR from 'jsqr';
import { finalize, timeout } from 'rxjs/operators';
import {
  extractApiErrorMessage,
  MemberProfile,
  PosApiService,
} from '../../core/services/pos-api.service';
import { PosStateService } from '../../core/services/pos-state.service';
import { AlertService } from '../../core/services/alert.service';

@Component({
  selector: 'app-find-customer',
  templateUrl: './find-customer.page.html',
  styleUrls: ['./find-customer.page.scss'],
  standalone: false,
})
export class FindCustomerPage implements OnDestroy {
  phoneInput = '';
  isLoading = false;
  isScanning = false;
  notFound = false;
  errorMessage = '';
  foundCustomer: MemberProfile | null = null;

  private html5QrCode: Html5Qrcode | null = null;
  readonly qrReaderId = 'qr-reader';
  readonly qrFileReaderId = 'qr-file-reader';

  constructor(
    private posApi: PosApiService,
    private posState: PosStateService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private alertService: AlertService
  ) {}

  ionViewWillEnter(): void {
    const stateCustomer = this.posState.getCustomer();
    const current = stateCustomer ?? this.foundCustomer;
    if (!current?.PhoneNumber) {
      return;
    }

    this.foundCustomer = current;
    this.cdr.detectChanges();

    this.posApi
      .scanMember(current.PhoneNumber)
      .pipe(timeout(15000))
      .subscribe({
        next: (scanned) => {
          if (!scanned) {
            return;
          }
          this.ngZone.run(() => {
            const updated: MemberProfile = {
              ...current,
              ...scanned,
              PhoneNumber: scanned.PhoneNumber || current.PhoneNumber,
              Name: scanned.Name || current.Name,
              Point: Number(scanned.Point ?? current.Point ?? 0),
            };
            this.foundCustomer = updated;
            this.posState.setCustomer(updated);
            this.cdr.detectChanges();
          });
        },
      });
  }

  ngOnDestroy(): void {
    void this.stopScanner();
  }

  async startQrScan(): Promise<void> {
    if (this.isScanning || this.isLoading) {
      return;
    }

    this.errorMessage = '';
    this.notFound = false;
    this.foundCustomer = null;
    this.isScanning = true;
    this.cdr.detectChanges();

    try {
      // Wait one tick so the #qr-reader container is rendered
      await new Promise((resolve) => setTimeout(resolve, 50));
      this.html5QrCode = new Html5Qrcode(this.qrReaderId, {
        verbose: false,
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true,
        },
      });

      await this.html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const size = Math.max(200, Math.floor(minEdge * 0.8));
            return { width: size, height: size };
          },
        },
        (decodedText) => {
          this.ngZone.run(() => {
            void this.handleQrDecoded(decodedText);
          });
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch {
      this.ngZone.run(() => {
        this.isScanning = false;
        this.cdr.detectChanges();
        void this.alertService.showError(
          'Unable to access camera. You can upload a QR image or type the phone number below.'
        );
      });
    }
  }

  async onQrFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      return;
    }
    console.log('[QR] Selected file:', {
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (input) {
      input.value = '';
    }

    await this.stopScanner();
    this.ngZone.run(() => {
      this.isLoading = true;
      this.errorMessage = '';
      this.notFound = false;
      this.cdr.detectChanges();
    });

    const fileScanner = new Html5Qrcode(this.qrFileReaderId, {
      verbose: false,
      experimentalFeatures: {
        useBarCodeDetectorIfSupported: true,
      },
    });
    try {
      const decodedText = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      await this.handleQrDecoded(decodedText);
    } catch (err) {
      console.warn('[QR] Html5Qrcode.scanFile() failed:', err);
      try {
        fileScanner.clear();
      } catch {
        // Ignore cleanup errors
      }
      const jsQrText = await this.decodeWithJsQr(file);
      console.log('[QR] decodeWithJsQr() result:', jsQrText || null);
      if (jsQrText) {
        await this.handleQrDecoded(jsQrText);
        return;
      }
      const fallbackText = await this.decodeWithBarcodeDetector(file);
      console.log(
        '[QR] decodeWithBarcodeDetector() result:',
        fallbackText || null
      );
      if (fallbackText) {
        await this.handleQrDecoded(fallbackText);
        return;
      }
      this.ngZone.run(() => {
        this.isLoading = false;
        this.notFound = true;
        this.errorMessage = 'Could not read a valid QR code from the selected image.';
        this.cdr.detectChanges();
        void this.alertService.showError(this.errorMessage);
      });
    }
  }

  async stopScanner(): Promise<void> {
    if (this.html5QrCode) {
      try {
        if (this.html5QrCode.isScanning) {
          await this.html5QrCode.stop();
        }
        this.html5QrCode.clear();
      } catch {
        // Ignore cleanup errors
      }
      this.html5QrCode = null;
    }
    this.ngZone.run(() => {
      this.isScanning = false;
      this.cdr.detectChanges();
    });
  }

  extractPhoneFromQr(rawText: string): string {
    const trimmed = (rawText || '').trim();
    if (!trimmed) {
      return '';
    }

    // 1. JSON payload
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        const candidate =
          parsed['PhoneNumber'] ??
          parsed['phoneNumber'] ??
          parsed['Phone'] ??
          parsed['phone'] ??
          parsed['UserId'] ??
          parsed['userId'] ??
          parsed['Mobile'] ??
          parsed['mobile'];
        if (candidate !== undefined && candidate !== null) {
          const cleaned = this.cleanPhoneValue(String(candidate));
          if (cleaned) {
            return cleaned;
          }
        }
      } catch {
        // Fall through to other formats
      }
    }

    // 2. URL query string (?phone=... or ?PhoneNumber=...)
    const queryMatch = trimmed.match(
      /[?&](?:phoneNumber|PhoneNumber|phone|Phone|userId|UserId|mobile|Mobile)=([^&#\s]+)/i
    );
    if (queryMatch?.[1]) {
      const cleaned = this.cleanPhoneValue(decodeURIComponent(queryMatch[1]));
      if (cleaned) {
        return cleaned;
      }
    }

    // 3. Key-value text (e.g. "Name: JunH\nPhone: 23232323232323232")
    const kvMatch = trimmed.match(
      /(?:phone\s*number|phone|mobile|tel|user\s*id)\s*[:=]\s*([+\d][\d\s\-().]{3,})/i
    );
    if (kvMatch?.[1]) {
      const cleaned = this.cleanPhoneValue(kvMatch[1]);
      if (cleaned) {
        return cleaned;
      }
    }

    // 4. Plain phone number or digits with separators
    const directCleaned = this.cleanPhoneValue(trimmed);
    if (directCleaned && /^\+?\d{5,}$/.test(directCleaned)) {
      return directCleaned;
    }

    // 5. Fallback: extract first sequence of 5+ digits after removing common separators
    const stripped = trimmed.replace(/[\s\-().]/g, '');
    const digitsMatch = stripped.match(/\d{5,}/);
    return digitsMatch ? digitsMatch[0] : '';
  }

  private async decodeWithJsQr(file: File): Promise<string> {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to load image'));
        image.src = objectUrl;
      });

      const origW = img.naturalWidth || img.width;
      const origH = img.naturalHeight || img.height;
      console.log('[QR] Image dimensions:', { width: origW, height: origH });
      if (!origW || !origH) {
        return '';
      }

      const maxSizes = [600, 400, 1000, Math.max(origW, origH)];
      const tried = new Set<string>();

      for (const maxDim of maxSizes) {
        const scale = Math.min(1, maxDim / Math.max(origW, origH));
        const w = Math.max(1, Math.round(origW * scale));
        const h = Math.max(1, Math.round(origH * scale));
        const key = `${w}x${h}`;
        if (tried.has(key)) continue;
        tried.add(key);

        let result = this.tryJsQrOnSize(img, w, h, 'none', false);
        if (result) return result;

        if (maxDim <= 600) {
          result = this.tryJsQrOnSize(img, w, h, 'blur(1px)', false);
          if (result) return result;

          result = this.tryJsQrOnSize(img, w, h, 'blur(0.8px)', true);
          if (result) return result;
        }
      }

      return '';
    } catch {
      return '';
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  private tryJsQrOnSize(
    img: HTMLImageElement,
    targetWidth: number,
    targetHeight: number,
    filter: string,
    applyThreshold: boolean
  ): string {
    const quietZone = Math.max(
      16,
      Math.round(Math.min(targetWidth, targetHeight) * 0.05)
    );
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth + quietZone * 2;
    canvas.height = targetHeight + quietZone * 2;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return '';
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.filter = filter;
    ctx.drawImage(img, quietZone, quietZone, targetWidth, targetHeight);
    ctx.filter = 'none';

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    if (applyThreshold) {
      const data = imageData.data;
      let sum = 0;
      const pixelCount = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      const threshold = (sum / pixelCount) * 0.9;

      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const v = lum < threshold ? 0 : 255;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
    }

    const result = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });
    return result?.data ?? '';
  }

  private async decodeWithBarcodeDetector(file: File): Promise<string> {
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (img: ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    if (!BarcodeDetectorCtor || typeof createImageBitmap !== 'function') {
      return '';
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const results = await detector.detect(bitmap);
      bitmap.close();
      return results.find((r) => Boolean(r.rawValue))?.rawValue ?? '';
    } catch {
      return '';
    }
  }

  private cleanPhoneValue(value: string): string {
    const cleaned = value.trim().replace(/[\s\-().]/g, '');
    const match = cleaned.match(/^\+?\d+/);
    return match ? match[0] : '';
  }

  private async handleQrDecoded(decodedText: string): Promise<void> {
    console.log('Decoded QR:', decodedText);
    await this.stopScanner();
    const phone = this.extractPhoneFromQr(decodedText).trim();
    if (!phone) {
      this.ngZone.run(() => {
        this.isLoading = false;
        this.notFound = true;
        this.errorMessage = 'Invalid QR code.';
        this.cdr.detectChanges();
        void this.alertService.showError('Invalid QR code.');
      });
      return;
    }

    this.ngZone.run(() => {
      this.phoneInput = phone;
      this.cdr.detectChanges();
    });

    this.lookupCustomerByPhone(phone);
  }

  onFindByPhone(): void {
    const phone = this.phoneInput.trim();
    if (this.isLoading) {
      return;
    }
    if (!phone) {
      void this.alertService.showError('Please enter a phone number.');
      return;
    }

    this.lookupCustomerByPhone(phone);
  }

  private lookupCustomerByPhone(phone: string): void {
    this.ngZone.run(() => {
      this.isLoading = true;
      this.notFound = false;
      this.errorMessage = '';
      this.foundCustomer = null;
      this.cdr.detectChanges();
    });

    this.posApi
      .findMemberByPhone(phone)
      .pipe(timeout(15000))
      .subscribe({
        next: (customer) => {
          if (!customer || !(customer.PhoneNumber || customer.Name)) {
            this.ngZone.run(() => {
              this.isLoading = false;
              this.notFound = true;
              this.cdr.detectChanges();
              void this.alertService.showError('Customer not found.');
            });
            return;
          }

          const targetPhone = (customer.PhoneNumber || phone).trim();
          this.posApi
            .scanMember(targetPhone)
            .pipe(
              timeout(15000),
              finalize(() => {
                this.ngZone.run(() => {
                  this.isLoading = false;
                  this.cdr.detectChanges();
                });
              })
            )
            .subscribe({
              next: (scanned) => {
                this.ngZone.run(() => {
                  this.foundCustomer = {
                    ...customer,
                    ...scanned,
                    PhoneNumber: scanned?.PhoneNumber || customer.PhoneNumber,
                    Name: scanned?.Name || customer.Name,
                  };
                  this.isLoading = false;
                  this.cdr.detectChanges();
                  void this.alertService.showSuccess('Customer found.');
                });
              },
              error: () => {
                this.ngZone.run(() => {
                  this.foundCustomer = customer;
                  this.isLoading = false;
                  this.cdr.detectChanges();
                });
              },
            });
        },
        error: (err: unknown) => {
          this.ngZone.run(() => {
            const msg = extractApiErrorMessage(err, 'Customer not found.');
            this.isLoading = false;
            this.notFound = true;
            this.errorMessage = msg;
            this.cdr.detectChanges();
            void this.alertService.showError(msg);
          });
        },
      });
  }

  selectCustomer(customer: MemberProfile): void {
    const latest =
      this.foundCustomer && this.foundCustomer.PhoneNumber === customer.PhoneNumber
        ? this.foundCustomer
        : customer;
    this.posState.setCustomer(latest);
    this.router.navigate(['/add-sale']);
  }

  getInitial(name?: string): string {
    const trimmed = (name || '').trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
  }
}