import { ChangeDetectorRef, Component, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { lastValueFrom } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { AlertService } from '../../core/services/alert.service';
import {
  extractApiErrorMessage,
  MemberProfile,
  PosApiService,
} from '../../core/services/pos-api.service';
import { PosStateService } from '../../core/services/pos-state.service';

export interface TransactionRecordViewModel {
  primaryValue: string;
  referenceOrDescription: string;
  formattedDate: string;
  timestamp: number;
}

@Component({
  selector: 'app-transactions',
  templateUrl: './transactions.page.html',
  styleUrls: ['./transactions.page.scss'],
  standalone: false,
})
export class TransactionsPage{
  customer: MemberProfile | null = null;
  activeSegment: 'spend' | 'points' = 'spend';
  spendRecords: TransactionRecordViewModel[] = [];
  pointRecords: TransactionRecordViewModel[] = [];
  isLoading = false;
  errorMessage = '';

  constructor(
    private posApi: PosApiService,
    private posState: PosStateService,
    private router: Router,
    private alertService: AlertService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {}

  ionViewWillEnter(): void {
    this.customer = this.posState.getCustomer();
    if (!this.customer || !this.customer.PhoneNumber) {
      void this.router.navigate(['/find-customer']);
      return;
    }
    void this.loadTransactions();
  }

  get customerInitial(): string {
    const name = this.customer?.Name?.trim();
    return name ? name.charAt(0).toUpperCase() : '?';
  }

  navigateTo(route: 'add-sale' | 'vouchers' | 'rewards' | 'transactions'): void {
    if (route === 'transactions') {
      return;
    }
    void this.router.navigate([`/${route}`]);
  }

  onSegmentChange(event: CustomEvent): void {
    const value = event.detail?.value;
    if (value === 'spend' || value === 'points') {
      this.activeSegment = value;
    }
  }

  async loadTransactions(): Promise<void> {
    const phone = this.customer?.PhoneNumber;
    if (!phone) {
      return;
    }

    this.ngZone.run(() => {
      this.isLoading = true;
      this.errorMessage = '';
      this.cdr.detectChanges();
    });

    try {
      const [spendRes, pointRes] = await Promise.all([
        lastValueFrom(this.posApi.getSpendRecords(phone).pipe(timeout(15000))),
        lastValueFrom(this.posApi.getPointRecords(phone).pipe(timeout(15000))),
      ]);

      const spendList = Array.isArray(spendRes) ? spendRes : [];
      const pointList = Array.isArray(pointRes) ? pointRes : [];

      this.ngZone.run(() => {
        this.spendRecords = spendList
          .map((item) => this.mapSpendRecord(item as Record<string, unknown>))
          .sort((a, b) => b.timestamp - a.timestamp);
        this.pointRecords = pointList
          .map((item) => this.mapPointRecord(item as Record<string, unknown>))
          .sort((a, b) => b.timestamp - a.timestamp);
        this.cdr.detectChanges();
      });
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Failed to load transactions. Please try again.');
      this.ngZone.run(() => {
        this.spendRecords = [];
        this.pointRecords = [];
        this.errorMessage = msg;
        this.cdr.detectChanges();
      });
      await this.alertService.showError(msg);
    } finally {
      this.ngZone.run(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      });
    }
  }

  private mapSpendRecord(raw: Record<string, unknown>): TransactionRecordViewModel {
    const amountNum = Number(raw['GrandAmount'] ?? raw['Amount'] ?? raw['SpendAmount'] ?? 0);
    const primaryValue = Number.isFinite(amountNum) ? `RM ${amountNum.toFixed(2)}` : 'RM 0.00';
    const referenceOrDescription = String(
      raw['ReferenceNumber'] ?? raw['Description'] ?? raw['PaymentMethod'] ?? 'Spend'
    );
    const { formattedDate, timestamp } = this.extractDateInfo(raw);

    return { primaryValue, referenceOrDescription, formattedDate, timestamp };
  }

  private mapPointRecord(raw: Record<string, unknown>): TransactionRecordViewModel {
    const pointsNum = Number(raw['Point'] ?? raw['Points'] ?? 0);
    const primaryValue = Number.isFinite(pointsNum) ? `${pointsNum} pts` : '0 pts';
    const referenceOrDescription = String(
      raw['Description'] ?? raw['ReferenceNumber'] ?? raw['Remark'] ?? 'Points'
    );
    const { formattedDate, timestamp } = this.extractDateInfo(raw);

    return { primaryValue, referenceOrDescription, formattedDate, timestamp };
  }

  private extractDateInfo(raw: Record<string, unknown>): { formattedDate: string; timestamp: number } {
    const candidateKeys = [
      'CreatedDate',
      'TransactionDate',
      'SpendDate',
      'CreateTime',
      'CreatedAt',
      'CreatedOn',
      'Date',
      'DateTime',
      'TransactionTime',
      'AssignDate',
      'PointDate',
      'Timestamp',
      'createdDate',
      'transactionDate',
      'spendDate',
      'createTime',
      'createdAt',
      'createdOn',
      'date',
      'dateTime',
      'timestamp',
    ];

    let rawValue: unknown = undefined;
    for (const key of candidateKeys) {
      if (raw[key] !== undefined && raw[key] !== null && String(raw[key]).trim() !== '') {
        rawValue = raw[key];
        break;
      }
    }

    if (rawValue === undefined) {
      const fallbackKey = Object.keys(raw).find((k) => {
        const lower = k.toLowerCase();
        return (
          (lower.includes('date') || lower.includes('time')) &&
          raw[k] !== undefined &&
          raw[k] !== null &&
          String(raw[k]).trim() !== ''
        );
      });
      if (fallbackKey) {
        rawValue = raw[fallbackKey];
      }
    }

    if (!rawValue) {
      return { formattedDate: '-', timestamp: 0 };
    }

    const parsed = new Date(String(rawValue));
    if (Number.isNaN(parsed.getTime())) {
      return { formattedDate: String(rawValue), timestamp: 0 };
    }

    const formattedDate = parsed.toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    return { formattedDate, timestamp: parsed.getTime() };
  }
}
