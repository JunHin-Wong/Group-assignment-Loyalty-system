import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface MemberProfile {
  Name?: string;
  PhoneNumber?: string;
  Point?: number;
  [key: string]: unknown;
}

export interface MerchantProfile {
  MerchantId?: string;
  MerchantName?: string;
  [key: string]: unknown;
}

export interface StaffMember {
  StaffName?: string;
  Name?: string;
  [key: string]: unknown;
}

export interface AssignRecordParam {
  PhoneNumber: string;
  Point: number;
  MerchantId: string;
  Description: string;
  StaffName: string;
  StaffPassword: string;
}

export interface ScanRedeemParam {
  Reward_Id: unknown;
  Merchant_Id: string;
  PhoneNumber: string;
  ReferenceNumber: string;
  StaffName: string;
  StaffPassword: string;
}

export interface SpendParam {
  ReferenceNumber: string;
  Amount: number;
  PhoneNumber: string;
  PaymentMethod: string;
  ReceiptXaml: string;
  UseStampDiscount: boolean;
  DiscountAmount: number;
  GrandAmount: number;
  MerchantId: string;
  StampUseCount: number;
  StaffName: string;
  StaffPassword: string;
}

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  const errObj = err as {
    name?: string;
    error?: string | { message?: string; Message?: string; error?: string; title?: string };
    message?: string;
  };

  if (errObj?.name === 'TimeoutError') {
    return 'Request timed out. Please check your connection and try again.';
  }

  if (typeof errObj?.error === 'string' && errObj.error.trim()) {
    const rawText = errObj.error.trim();
    try {
      const parsed = JSON.parse(rawText) as {
        message?: string;
        Message?: string;
        error?: string;
        title?: string;
      };
      return parsed?.message || parsed?.Message || parsed?.error || parsed?.title || rawText;
    } catch {
      return rawText;
    }
  }

  if (typeof errObj?.error === 'object' && errObj.error !== null) {
    const msg =
      errObj.error.message || errObj.error.Message || errObj.error.error || errObj.error.title;
    if (msg) {
      return msg;
    }
  }

  if (errObj?.message && !errObj.message.startsWith('Http failure response')) {
    return errObj.message;
  }

  return fallback;
}

@Injectable({
  providedIn: 'root',
})
export class PosApiService {
  private readonly baseUrl = environment.apiBaseUrl;

  constructor(private http: HttpClient) {}

  merchantLogin(MerchantId: string, Password: string): Observable<MerchantProfile> {
    return this.http.post<MerchantProfile>(
      `${this.baseUrl}/api/MerchantLogin/MerchantPosMachineLoginGetProfile`,
      { MerchantId, Password }
    );
  }

  scanMember(Phone: string): Observable<MemberProfile> {
    return this.http.post<MemberProfile>(
      `${this.baseUrl}/api/MerchantScanMemberInfo/ScanGetMemberDetails`,
      { Phone }
    );
  }

  findMemberByPhone(PhoneNumber: string): Observable<MemberProfile> {
    return this.http.post<MemberProfile>(
      `${this.baseUrl}/api/ManageMember/FindMemberByPhone`,
      { PhoneNumber }
    );
  }

  getMemberDetails(PhoneNumber: string): Observable<MemberProfile> {
    return this.http.post<MemberProfile>(
      `${this.baseUrl}/api/MemberDetails/GetMemberDetails`,
      { PhoneNumber }
    );
  }

  getAllStaff(MerchantId: string): Observable<StaffMember[]> {
    return this.http.post<StaffMember[]>(
      `${this.baseUrl}/api/ManageStaff/GetAllStaff`,
      { MerchantId }
    );
  }

  cashSpend(body: SpendParam): Observable<string> {
    return this.http.post(`${this.baseUrl}/api/MerchantSpend/CashSpend`, body, {
      responseType: 'text',
    });
  }

  assignPoint(body: AssignRecordParam): Observable<string> {
    return this.http.post(`${this.baseUrl}/api/ManagePoint/AssignPoint`, body, {
      responseType: 'text',
    });
  }

  getVouchers(PhoneNumber: string): Observable<unknown[]> {
    return this.http
      .post(
        `${this.baseUrl}/api/MemberVoucher/GetVoucherByPhone`,
        { PhoneNumber },
        { responseType: 'text' }
      )
      .pipe(
        map((responseText) => {
          const trimmed = (responseText || '').trim();
          if (!trimmed || trimmed.toLowerCase() === 'no voucher') {
            return [];
          }
          const parsed = JSON.parse(trimmed);
          return Array.isArray(parsed) ? parsed : [];
        })
      );
  }

  redeemVoucher(body: ScanRedeemParam): Observable<string> {
    return this.http.post(`${this.baseUrl}/api/MerchantScanReward/ScanReward`, body, {
      responseType: 'text',
    });
  }

  getAllRewards(): Observable<unknown[]> {
    return this.http.get<unknown[]>(
      `${this.baseUrl}/api/ManageRewards/GetAllRewards`
    );
  }

  getRewardById(id: number): Observable<unknown> {
    return this.http.post(
      `${this.baseUrl}/api/ManageRewards/GetReward?id=${id}`,
      {}
    );
  }

  getSpendRecords(PhoneNumber: string): Observable<unknown[]> {
    return this.http.post<unknown[]>(
      `${this.baseUrl}/api/MerchantTransactionHistories/GetMemberSpendRecords`,
      { PhoneNumber }
    );
  }

  getPointRecords(PhoneNumber: string): Observable<unknown[]> {
    return this.http.post<unknown[]>(
      `${this.baseUrl}/api/History/GetAssignPointRecordByPhoneNumber`,
      { PhoneNumber }
    );
  }
}
