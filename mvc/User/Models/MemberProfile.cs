namespace LoyaltySystem.User.Models;

/// <summary>
/// Matches the customer fields returned by POST /api/MemberLogin/CheckEmailPassword
/// and POST /api/ManageMember/FindMemberByPhone.
/// </summary>
public class MemberProfile
{
    public string? UserId { get; set; }
    public string? Name { get; set; }
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public string? BirthDate { get; set; }
    public string? Tier { get; set; }
    public string? AccountStatus { get; set; }
    public string? Status { get; set; }
    public string? WalletId { get; set; }
    public double? Balance { get; set; }
    public int? Point { get; set; }
    public string? Image { get; set; }
    public string? ImageByte { get; set; }
}
