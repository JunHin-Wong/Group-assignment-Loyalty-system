namespace LoyaltySystem.User.Models;

/// <summary>
/// One transaction record returned by POST /api/History/GetAllRecordByPhoneNumber.
/// </summary>
public class HistoryRecord
{
    public int Id { get; set; }
    public string? HistoryId { get; set; }
    public string? Type { get; set; }
    public string? PhoneNumber { get; set; }
    public string? Status { get; set; }
    public string? DateTime { get; set; }
    public string? ReferenceNumber { get; set; }
    public string? MerchantId { get; set; }
    public double? Amount { get; set; }
    public int? Stamp { get; set; }
    public string? Description { get; set; }
    public int? Point { get; set; }
}

/// <summary>
/// One reward item returned by GET /api/MemberReward/GetRewards.
/// </summary>
public class RewardItem
{
    public int Id { get; set; }
    public string? RewardId { get; set; }
    public string? Name { get; set; }
    public string? Title { get; set; }
    public string? SubTitle { get; set; }
    public string? ShortTitle { get; set; }
    public int? Point { get; set; }
    public string? Description { get; set; }
    public string? Category { get; set; }
    public string? Status { get; set; }
    public string? ExpireDate { get; set; }
    public string? Image { get; set; }
    public string? ImageByte { get; set; }
    public double? DiscountAmount { get; set; }
}

/// <summary>
/// One customer voucher returned by POST /api/MemberVoucher/GetVoucherByPhone.
/// </summary>
public class VoucherItem
{
    public int Id { get; set; }
    public string? RewardId { get; set; }
    public string? Name { get; set; }
    public string? Title { get; set; }
    public string? SubTitle { get; set; }
    public string? ShortTitle { get; set; }
    public string? Type { get; set; }
    public int? Point { get; set; }
    public string? Description { get; set; }
    public string? TnC { get; set; }
    public string? CreateDate { get; set; }
    public string? ExpireDate { get; set; }
    public string? Status { get; set; }
    public string? Category { get; set; }
    public double? DiscountAmount { get; set; }
}

/// <summary>
/// One active menu item returned by GET /api/MemberMenu/GetMenuStatusActive.
/// </summary>
public class MenuItem
{
    public int Id { get; set; }
    public string? MenuId { get; set; }
    public string? ItemName { get; set; }
    public string? ItemDescription { get; set; }
    public double? Price { get; set; }
    public int? Qty { get; set; }
    public string? Category { get; set; }
    public bool IsSpicy { get; set; }
    public bool IsDeliveryAllow { get; set; }
    public string? Status { get; set; }
    public string? Image { get; set; }
    public string? ImageByte { get; set; }
}
