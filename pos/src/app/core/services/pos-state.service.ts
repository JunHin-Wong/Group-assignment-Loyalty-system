import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { MemberProfile, MerchantProfile } from './pos-api.service';

@Injectable({
  providedIn: 'root',
})
export class PosStateService {
  private readonly merchantSubject = new BehaviorSubject<MerchantProfile | null>(null);
  private readonly customerSubject = new BehaviorSubject<MemberProfile | null>(null);

  readonly merchant$ = this.merchantSubject.asObservable();
  readonly customer$ = this.customerSubject.asObservable();

  setMerchant(merchant: MerchantProfile | null): void {
    this.merchantSubject.next(merchant);
  }

  getMerchant(): MerchantProfile | null {
    return this.merchantSubject.value;
  }

  setCustomer(customer: MemberProfile | null): void {
    this.customerSubject.next(customer);
  }

  getCustomer(): MemberProfile | null {
    return this.customerSubject.value;
  }

  clearCustomer(): void {
    this.customerSubject.next(null);
  }

  clearAll(): void {
    this.merchantSubject.next(null);
    this.customerSubject.next(null);
  }
}
