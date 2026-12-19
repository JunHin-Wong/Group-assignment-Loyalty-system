export interface JwtTokenResponse {
  SuccessToken: string;
  TokenMinutes?: number;
  TokenRoles?: string;
}

export interface EmailLoginRequest {
  Email: string;
  Password: string;
}

export interface PostPhoneNumberRequest {
  PhoneNumber: string;
}

export interface RegisterMemberRequest {
  Name: string;
  Email: string;
  PhoneNumber: string;
  Password: string;
  Birthday: string;
  ReferralBy?: string;
  EmailSubcribe?: string;
  Image?: string;
  ImageByte?: string;
}

export interface MemberProfile {
  Id?: number;
  UserId?: string | null;
  Name?: string | null;
  Email?: string | null;
  PhoneNumber?: string | null;
  BirthDate?: string | null;
  Tier?: string | null;
  AccountStatus?: string | null;
  Status?: string | null;
  WalletId?: string | null;
  Balance?: number;
  Point?: number | null;
  PointBonus?: number;
  TotalStamp?: number;
  Image?: string | null;
  ImageByte?: string | null;
  RegisterTime?: string;
}

/**
 * Sanitized customer session persisted in localStorage (never stores password).
 */
export interface CustomerSession {
  userId: string;
  name: string;
  email: string;
  phoneNumber: string;
  birthDate: string;
  tier: string;
  accountStatus: string;
  walletId: string;
  balance: number;
  point: number;
}
