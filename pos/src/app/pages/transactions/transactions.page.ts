import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { lastValueFrom } from 'rxjs';
import { MemberProfile, PosApiService } from '../../core/services/pos-api.service';
import { PosStateService } from '../../core/services/pos-state.service';

export interface TransactionRecordViewModel {
  primaryValue: string;
  referenceOrDescription: string;
  formattedDate: string;
}

@Component({
  selector: 'app-transactions',
  templateUrl: './transactions.page.html',
  styleUrls: ['./transactions.page.scss'],
  standalone: false,
})
export class TransactionsPage implements OnInit {
  customer: MemberProfile | null = null;
  activeSegment: 'spend' | 'points' = 'spend';
  spendRecords: TransactionRecordViewModel[] = [];
  pointRecords: TransactionRecordViewModel[] = [];
  isLoading = false;
  errorMessage = '';

  constructor(
    private posApi: PosApiService,
    private posState: PosStateService,
    private router: Router
  ) {}

  ngOnInit(): void {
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

  navigateTo(route: 'add-sale' | 'vouchers' | 'transactions'): void {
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

    this.isLoading = true;
    this.errorMessage = '';
    try {
      const [spendRes, pointRes] = await Promise.all([
        lastValueFrom(this.posApi.getSpendRecords(phone)),
        lastValueFrom(this.posApi.getPointRecords(phone)),
      ]);

      const spendList = Array.isArray(spendRes) ? spendRes : [];
      const pointList = Array.isArray(pointRes) ? pointRes : [];

      this.spendRecords = spendList.map((item) =>
        this.mapSpendRecord(item as Record<string, unknown>)
      );
      this.pointRecords = pointList.map((item) =>
        this.mapPointRecord(item as Record<string, unknown>)
      );
    } catch {
      this.errorMessage = 'Failed to load transactions. Please try again.';
      this.spendRecords = [];
      this.pointRecords = [];
    } finally {
      this.isLoading = false;
    }
  }

  private mapSpendRecord(raw: Record<string, unknown>): TransactionRecordViewModel {
    const amountNum = Number(raw['GrandAmount'] ?? raw['Amount'] ?? raw['SpendAmount'] ?? 0);
    const primaryValue = Number.isFinite(amountNum) ? `RM ${amountNum.toFixed(2)}` : 'RM 0.00';
    const referenceOrDescription = String(
      raw['ReferenceNumber'] ?? raw['Description'] ?? raw['PaymentMethod'] ?? 'Spend'
    );
    const formattedDate = this.formatDate(
      raw['CreatedDate'] ?? raw['TransactionDate'] ?? raw['Date'] ?? raw['CreatedAt']
    );

    return { primaryValue, referenceOrDescription, formattedDate };
  }

  private mapPointRecord(raw: Record<string, unknown>): TransactionRecordViewModel {
    const pointsNum = Number(raw['Point'] ?? raw['Points'] ?? 0);
    const primaryValue = Number.isFinite(pointsNum) ? `${pointsNum} pts` : '0 pts';
    const referenceOrDescription = String(
      raw['Description'] ?? raw['ReferenceNumber'] ?? raw['Remark'] ?? 'Points'
    );
    const formattedDate = this.formatDate(
      raw['CreatedDate'] ?? raw['TransactionDate'] ?? raw['Date'] ?? raw['CreatedAt']
    );

    return { primaryValue, referenceOrDescription, formattedDate };
  }

  private formatDate(value: unknown): string {
    if (!value) {
      return '-';
    }
    const parsed = new Date(String(value));
    if (Number.isNaN(parsed.getTime())) {
      return String(value);
    }
    return parsed.toLocaleString();
  }
}
