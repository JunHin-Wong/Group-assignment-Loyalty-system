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

/**
 * Reward item returned by GET /api/MemberReward/GetRewards
 */
export interface RewardItem {
  Id?: number;
  RewardId?: string;
  Name?: string | null;
  Title?: string | null;
  SubTitle?: string | null;
  ShortTitle?: string | null;
  Point?: number | null;
  Description?: string | null;
  Category?: string | null;
  Status?: string | null;
  ExpireDate?: string | null;
  Image?: string | null;
  ImageByte?: string | null;
  DiscountAmount?: number | null;
}

/**
 * Menu item returned by GET /api/MemberMenu/GetMenuStatusActive
 */
export interface MenuItem {
  Id?: number;
  MenuId?: string;
  ItemName?: string | null;
  ItemDescription?: string | null;
  Price?: number | null;
  Qty?: number | null;
  Category?: string | null;
  IsSpicy?: boolean;
  IsDeliveryAllow?: boolean;
  Status?: string | null;
  Image?: string | null;
  ImageByte?: string | null;
}

/**
 * Customer voucher returned by POST /api/MemberVoucher/GetVoucherByPhone
 */
export interface VoucherItem {
  Id?: number;
  RewardId?: string;
  Name?: string | null;
  Title?: string | null;
  SubTitle?: string | null;
  ShortTitle?: string | null;
  Type?: string | null;
  Point?: number | null;
  Description?: string | null;
  TnC?: string | null;
  CreateDate?: string | null;
  ExpireDate?: string | null;
  Status?: string | null;
  Category?: string | null;
  DiscountAmount?: number | null;
}

/**
 * Transaction history item returned by POST /api/History/GetAllRecordByPhoneNumber
 */
export interface HistoryRecord {
  Id?: number;
  HistoryId?: string;
  Type?: string | null;
  PhoneNumber?: string | null;
  Status?: string | null;
  DateTime?: string | null;
  ReferenceNumber?: string | null;
  MerchantId?: string | null;
  Amount?: number | null;
  Stamp?: number | null;
  Description?: string | null;
  Point?: number | null;
}
