import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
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

cashSpend(body: Record<string, unknown>): Observable<string> {
  return this.http.post(`${this.baseUrl}/api/MerchantSpend/CashSpend`, body, {
    responseType: 'text',
  });
}

  assignPoint(body: Record<string, unknown>): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/api/ManagePoint/AssignPoint`, body);
  }

  getVouchers(PhoneNumber: string): Observable<unknown[]> {
    return this.http.post<unknown[]>(
      `${this.baseUrl}/api/MemberVoucher/GetVoucherByPhone`,
      { PhoneNumber }
    );
  }

  redeemVoucher(body: Record<string, unknown>): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/api/MerchantScanReward/ScanReward`, body);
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
