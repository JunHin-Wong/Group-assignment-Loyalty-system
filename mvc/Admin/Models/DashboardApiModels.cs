namespace LoyaltySystem.Admin.Models;

public class ApiMemberDto
{
    public int Id { get; set; }
    public string? Name { get; set; }
    public string? AccountStatus { get; set; }
}

public class ApiRewardVoucherDto
{
    public int Id { get; set; }
    public string? RewardId { get; set; }
    public string? Name { get; set; }
    public string? Type { get; set; }
    public string? Status { get; set; }
    public DateTime? ExpireDate { get; set; }
}

public class ApiPointAssignRecordDto
{
    public int Id { get; set; }
    public string? PointRecordId { get; set; }
    public int Point { get; set; }
    public string? MerchantId { get; set; }
    public DateTime? DateAssign { get; set; }
    public string? StaffName { get; set; }
}

public class ApiMerchantDto
{
    public int Id { get; set; }
    public string? MerchantId { get; set; }
    public string? MerchantName { get; set; }
    public string? Status { get; set; }
}
