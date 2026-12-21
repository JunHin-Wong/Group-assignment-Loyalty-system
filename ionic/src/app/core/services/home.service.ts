import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  HistoryRecord,
  MemberProfile,
  MenuItem,
  RewardItem,
  VoucherItem,
} from '../models/member.model';

/**
 * Simple service for loading customer loyalty data from the backend API.
 * Note: The JWT Bearer token is added automatically by JwtAuthInterceptor.
 */
@Injectable({
  providedIn: 'root',
})
export class HomeService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiBaseUrl;

  // M3: Get latest member profile & points using the customer's phone number
  getMemberDetails(phoneNumber: string): Observable<MemberProfile> {
    return this.http.post<MemberProfile>(`${this.apiUrl}/api/MemberDetails/GetMemberDetails`, {
      PhoneNumber: phoneNumber,
    });
  }

  // Get available rewards for the "Your Rewards & Perks" section
  getRewards(): Observable<RewardItem[]> {
    return this.http.get<RewardItem[]>(`${this.apiUrl}/api/MemberReward/GetRewards`);
  }

  // Get active menu items for the "Explore Menu" section
  getActiveMenu(): Observable<MenuItem[]> {
    return this.http.get<MenuItem[]>(`${this.apiUrl}/api/MemberMenu/GetMenuStatusActive`);
  }

  // M6: Get customer's vouchers using their phone number
  getVouchersByPhone(phoneNumber: string): Observable<VoucherItem[]> {
    return this.http.post<VoucherItem[]>(`${this.apiUrl}/api/MemberVoucher/GetVoucherByPhone`, {
      PhoneNumber: phoneNumber,
    });
  }

  // M6: Get full details of a single voucher by RewardId and PhoneNumber
  getVoucherById(rewardId: string, phoneNumber: string): Observable<VoucherItem> {
    return this.http.post<VoucherItem>(`${this.apiUrl}/api/MemberVoucher/GetVoucherById`, {
      RewardId: rewardId,
      PhoneNumber: phoneNumber,
    });
  }

  // M5: Get customer's transaction history using their phone number
  getHistoryByPhone(phoneNumber: string): Observable<HistoryRecord[]> {
    return this.http.post<HistoryRecord[]>(
      `${this.apiUrl}/api/History/GetAllRecordByPhoneNumber`,
      {
        PhoneNumber: phoneNumber,
      },
    );
  }
}
