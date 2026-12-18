using System.ComponentModel.DataAnnotations;

namespace LoyaltySystem.Admin.Models;

// This class matches the JSON data returned by the backend API for one member.
public class MemberApiDto
{
    public int Id { get; set; }
    public string? UserId { get; set; }
    public string? Name { get; set; }
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public string? BirthDate { get; set; }
    public string? ReferralCode { get; set; }
    public string? ReferralBy { get; set; }
    public string? Password { get; set; }
    public string? Tier { get; set; }
    public string? Image { get; set; }
    public string? ImageByte { get; set; }
    public string? FirstLogin { get; set; }
    public string? EmailSubcribe { get; set; }
    public string? NotificationStatus { get; set; }
    public string? AccountStatus { get; set; }
    public DateTime? RegisterTime { get; set; }
    public string? DeviceId { get; set; }
    public string? DeliveryStatus { get; set; }
    public bool? EmailVerified { get; set; }
    public bool? PhoneVerified { get; set; }
}

// This class holds only the safe member info we want to send to the browser page.
// Notice we do NOT include Password or ImageByte here for security and speed.
public class MemberListItemDto
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string PhoneNumber { get; set; } = "";
    public string BirthDate { get; set; } = "";
    public string ReferralCode { get; set; } = "";
    public string ReferralBy { get; set; } = "";
    public string Tier { get; set; } = "";
    public string EmailSubcribe { get; set; } = "";
    public string NotificationStatus { get; set; } = "";
    public string AccountStatus { get; set; } = "";
    public DateTime? RegisterTime { get; set; }
    public bool? EmailVerified { get; set; }
    public bool? PhoneVerified { get; set; }

    // Helper method: copy data from the API object into this safe display object.
    public static MemberListItemDto FromApi(MemberApiDto apiMember)
    {
        MemberListItemDto item = new MemberListItemDto();

        item.Id = apiMember.Id;
        item.UserId = (apiMember.UserId ?? "").Trim();
        item.Name = (apiMember.Name ?? "").Trim();
        item.Email = (apiMember.Email ?? "").Trim();
        item.PhoneNumber = (apiMember.PhoneNumber ?? "").Trim();
        item.BirthDate = (apiMember.BirthDate ?? "").Trim();
        item.ReferralCode = (apiMember.ReferralCode ?? "").Trim();
        item.ReferralBy = (apiMember.ReferralBy ?? "").Trim();
        item.Tier = (apiMember.Tier ?? "").Trim();
        item.EmailSubcribe = (apiMember.EmailSubcribe ?? "").Trim();
        item.NotificationStatus = (apiMember.NotificationStatus ?? "").Trim();
        item.RegisterTime = apiMember.RegisterTime;
        item.EmailVerified = apiMember.EmailVerified;
        item.PhoneVerified = apiMember.PhoneVerified;

        if (string.IsNullOrWhiteSpace(apiMember.AccountStatus))
        {
            item.AccountStatus = "Unknown";
        }
        else
        {
            item.AccountStatus = apiMember.AccountStatus.Trim();
        }

        return item;
    }
}

// This class matches the JSON body needed by POST /api/ManageMember/CreateMember.
public class CreateMemberApiRequest
{
    public int Id { get; set; }
    public string? Name { get; set; }
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public string? BirthDate { get; set; }
    public string? ReferralBy { get; set; }
    public string? Password { get; set; }
    public string? Tier { get; set; }
    public string? Image { get; set; }
    public string? ImageByte { get; set; }
    public string? EmailSubcribe { get; set; }
    public string? NotificationStatus { get; set; }
    public string? AccountStatus { get; set; }
    public string? DeviceId { get; set; }
}

// This class matches the JSON body needed by POST /api/ManageMember/EditMember.
public class EditMemberApiRequest
{
    public int Id { get; set; }
    public string? UserId { get; set; }
    public string? Name { get; set; }
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public string? BirthDate { get; set; }
    public string? ReferralCode { get; set; }
    public string? ReferralBy { get; set; }
    public string? Password { get; set; }
    public string? Tier { get; set; }
    public string? Image { get; set; }
    public string? ImageByte { get; set; }
    public string? FirstLogin { get; set; }
    public string? EmailSubcribe { get; set; }
    public string? NotificationStatus { get; set; }
    public string? AccountStatus { get; set; }
    public DateTime RegisterTime { get; set; }
    public string? DeviceId { get; set; }
}

// Form data sent from the "Add Member" modal to MembersController.Create.
public class CreateMemberInput
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, ErrorMessage = "Full name must be 100 characters or fewer.")]
    public string Name { get; set; } = "";

    [Required(ErrorMessage = "Phone number is required.")]
    [StringLength(25, ErrorMessage = "Phone number must be 25 characters or fewer.")]
    [RegularExpression(@"^[0-9+\-\s()]{7,25}$", ErrorMessage = "Enter a valid phone number (7-25 digits).")]
    public string PhoneNumber { get; set; } = "";

    [Required(ErrorMessage = "Email address is required.")]
    [EmailAddress(ErrorMessage = "Enter a valid email address.")]
    [StringLength(120, ErrorMessage = "Email must be 120 characters or fewer.")]
    public string Email { get; set; } = "";

    [StringLength(30)]
    public string? BirthDate { get; set; }

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(100, MinimumLength = 6, ErrorMessage = "Password must be at least 6 characters.")]
    public string Password { get; set; } = "";

    [Required(ErrorMessage = "Account status is required.")]
    [StringLength(20)]
    public string AccountStatus { get; set; } = "Active";

    [StringLength(40)]
    public string? Tier { get; set; }

    [StringLength(50)]
    public string? ReferralBy { get; set; }
}

// Form data sent from the "Edit Member" modal to MembersController.Edit.
public class EditMemberInput
{
    [Range(1, int.MaxValue, ErrorMessage = "Invalid member ID.")]
    public int Id { get; set; }

    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, ErrorMessage = "Full name must be 100 characters or fewer.")]
    public string Name { get; set; } = "";

    [Required(ErrorMessage = "Phone number is required.")]
    [StringLength(25, ErrorMessage = "Phone number must be 25 characters or fewer.")]
    [RegularExpression(@"^[0-9+\-\s()]{7,25}$", ErrorMessage = "Enter a valid phone number (7-25 digits).")]
    public string PhoneNumber { get; set; } = "";

    [Required(ErrorMessage = "Email address is required.")]
    [EmailAddress(ErrorMessage = "Enter a valid email address.")]
    [StringLength(120, ErrorMessage = "Email must be 120 characters or fewer.")]
    public string Email { get; set; } = "";

    [StringLength(30)]
    public string? BirthDate { get; set; }

    [StringLength(100, ErrorMessage = "New password must be 100 characters or fewer.")]
    public string? NewPassword { get; set; }

    [Required(ErrorMessage = "Account status is required.")]
    [StringLength(20)]
    public string AccountStatus { get; set; } = "Active";

    [StringLength(40)]
    public string? Tier { get; set; }
}

// ViewModel passed from MembersController to Views/Members/Index.cshtml.
public class MembersPageViewModel
{
    public DateTime LastUpdated { get; set; } = DateTime.Now;
    public bool HasError { get; set; }
    public string? ErrorMessage { get; set; }
    public string? InitialSearch { get; set; }

    public int TotalMembers { get; set; }
    public int ActiveCount { get; set; }
    public int DeactiveCount { get; set; }
    public int OtherStatusCount { get; set; }
    public double ActivePercentage { get; set; }
    public double DeactivePercentage { get; set; }

    public List<MemberListItemDto> Members { get; set; } = new List<MemberListItemDto>();
}

// Simple result object returned after creating or editing a member.
public class MemberMutationResult
{
    public bool Success { get; set; }
    public string Message { get; set; } = "";
    public MemberListItemDto? Member { get; set; }
}
