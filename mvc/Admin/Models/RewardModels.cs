using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace LoyaltySystem.Admin.Models;

// =============================================================================
// RewardModels.cs
// Simple data classes for the Admin Portal "Rewards & Vouchers" page (A3 & A4*).
// Both vouchers and rewards share the same backend API object ("Rewards").
// =============================================================================

// Matches the full "Rewards" JSON object returned by GetAllVoucher, GetAllRewards,
// GetVoucher, GetReward, and sent to EditVoucher / EditReward.
public class RewardApiDto
{
    public int Id { get; set; }
    public string? RewardId { get; set; }
    public string? Name { get; set; }
    public string? Image { get; set; }
    public string? ImageByte { get; set; }
    public string? Title { get; set; }
    public string? SubTitle { get; set; }
    public string? Type { get; set; }
    public int? Point { get; set; }
    public string? ShortTitle { get; set; }
    public string? Description { get; set; }
    public string? DescriptionIOS { get; set; }
    public string? TnC { get; set; }
    public DateTime? CreateDate { get; set; }
    public DateTime? ExpireDate { get; set; }
    public string? Status { get; set; }
    public string? Category { get; set; }
    public string? DiscountAmount { get; set; }
}

// Matches Swagger's "createReward" JSON body used by:
//   - POST /api/ManageRewards/CreateVoucher
//   - POST /api/ManageRewards/CreateReward
public class CreateRewardApiRequest
{
    public string? Name { get; set; }
    public string? Image { get; set; }
    public string? ImageByte { get; set; }
    public string? Title { get; set; }
    public string? SubTitle { get; set; }
    public int? Point { get; set; }
    public string? ShortTitle { get; set; }
    public string? Description { get; set; }
    public string? DescriptionIOS { get; set; }
    public string? Status { get; set; }
    public string? TnC { get; set; }
    public DateTime? CreateDate { get; set; }
    public DateTime? ExpireDate { get; set; }
    public string? Category { get; set; }
}

// Clean display model for one row in the Vouchers table (A3).
public class VoucherItem
{
    public int Id { get; set; }
    public string RewardId { get; set; } = "—";
    public string Name { get; set; } = "Unnamed Voucher";
    public string Description { get; set; } = "No description";
    public string Discount { get; set; } = "—";
    public string Category { get; set; } = "Voucher";
    public string CreatedDisplay { get; set; } = "—";
    public string ExpireDateDisplay { get; set; } = "—";
    public string ExpireDateInput { get; set; } = "";
    public string Status { get; set; } = "Active";
    public bool IsExpired { get; set; }
    public string SearchText { get; set; } = "";

    public static VoucherItem FromApi(RewardApiDto api)
    {
        VoucherItem item = new VoucherItem();
        item.Id = api.Id;
        item.RewardId = string.IsNullOrWhiteSpace(api.RewardId) ? "—" : api.RewardId.Trim();
        item.Name = string.IsNullOrWhiteSpace(api.Name) ? "Unnamed Voucher" : api.Name.Trim();

        // Pick description from Description, or fall back to DescriptionIOS.
        if (!string.IsNullOrWhiteSpace(api.Description))
        {
            item.Description = api.Description.Trim();
        }
        else if (!string.IsNullOrWhiteSpace(api.DescriptionIOS))
        {
            item.Description = api.DescriptionIOS.Trim();
        }
        else
        {
            item.Description = "No description";
        }

        // Pick discount label from DiscountAmount -> SubTitle -> ShortTitle.
        if (!string.IsNullOrWhiteSpace(api.DiscountAmount))
        {
            item.Discount = api.DiscountAmount.Trim();
        }
        else if (!string.IsNullOrWhiteSpace(api.SubTitle))
        {
            item.Discount = api.SubTitle.Trim();
        }
        else if (!string.IsNullOrWhiteSpace(api.ShortTitle))
        {
            item.Discount = api.ShortTitle.Trim();
        }
        else
        {
            item.Discount = "—";
        }

        item.Category = string.IsNullOrWhiteSpace(api.Category) ? "Voucher" : api.Category.Trim();

        if (api.CreateDate.HasValue)
        {
            item.CreatedDisplay = api.CreateDate.Value.ToString("dd MMM yyyy");
        }

        if (api.ExpireDate.HasValue)
        {
            item.ExpireDateDisplay = api.ExpireDate.Value.ToString("dd MMM yyyy");
            item.ExpireDateInput = api.ExpireDate.Value.ToString("yyyy-MM-dd");
        }

        // Mark as Expired if Status is Expired OR the expiry date has passed.
        bool statusExpired = string.Equals(api.Status?.Trim(), "Expired", StringComparison.OrdinalIgnoreCase);
        bool dateExpired = api.ExpireDate.HasValue && api.ExpireDate.Value.Date < DateTime.Today;

        if (statusExpired || dateExpired)
        {
            item.Status = "Expired";
            item.IsExpired = true;
        }
        else
        {
            item.Status = "Active";
            item.IsExpired = false;
        }

        item.SearchText = (item.Name + " " + item.Discount + " " + item.Description + " " + item.Status + " " + item.RewardId)
            .ToLowerInvariant();

        return item;
    }
}

// Clean display model for one row in the Rewards table (A4*).
public class RewardItem
{
    public int Id { get; set; }
    public string RewardId { get; set; } = "—";
    public string Name { get; set; } = "Unnamed Reward";
    public string Description { get; set; } = "No description";
    public int PointsNeeded { get; set; }
    public string ImageName { get; set; } = "";
    public string ImageDisplayUrl { get; set; } = "";
    public bool HasImage { get; set; }
    public string Category { get; set; } = "Reward";
    public string CreatedDisplay { get; set; } = "—";
    public string ExpireDateDisplay { get; set; } = "—";
    public string ExpireDateInput { get; set; } = "";
    public string Status { get; set; } = "Active";
    public bool IsExpired { get; set; }
    public string SearchText { get; set; } = "";

    public static RewardItem FromApi(RewardApiDto api, string apiBaseUrl)
    {
        RewardItem item = new RewardItem();
        item.Id = api.Id;
        item.RewardId = string.IsNullOrWhiteSpace(api.RewardId) ? "—" : api.RewardId.Trim();
        item.Name = string.IsNullOrWhiteSpace(api.Name) ? "Unnamed Reward" : api.Name.Trim();
        item.PointsNeeded = api.Point ?? 0;

        if (!string.IsNullOrWhiteSpace(api.Description))
        {
            item.Description = api.Description.Trim();
        }
        else if (!string.IsNullOrWhiteSpace(api.DescriptionIOS))
        {
            item.Description = api.DescriptionIOS.Trim();
        }
        else
        {
            item.Description = "No description";
        }

        // Build full image URL: API serves uploaded filenames from its root (e.g. https://xcodeappapi.xcode.com.my/<filename>).
        string rawImage = (api.Image ?? "").Trim();
        if (!string.IsNullOrWhiteSpace(rawImage) && !rawImage.Equals("string", StringComparison.OrdinalIgnoreCase))
        {
            item.ImageName = rawImage;
            if (rawImage.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                rawImage.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ||
                rawImage.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
            {
                item.ImageDisplayUrl = rawImage;
            }
            else
            {
                item.ImageDisplayUrl = apiBaseUrl.TrimEnd('/') + "/" + rawImage.TrimStart('/');
            }
            item.HasImage = true;
        }

        item.Category = string.IsNullOrWhiteSpace(api.Category) ? "Reward" : api.Category.Trim();

        if (api.CreateDate.HasValue)
        {
            item.CreatedDisplay = api.CreateDate.Value.ToString("dd MMM yyyy");
        }

        if (api.ExpireDate.HasValue)
        {
            item.ExpireDateDisplay = api.ExpireDate.Value.ToString("dd MMM yyyy");
            item.ExpireDateInput = api.ExpireDate.Value.ToString("yyyy-MM-dd");
        }

        bool statusExpired = string.Equals(api.Status?.Trim(), "Expired", StringComparison.OrdinalIgnoreCase);
        bool dateExpired = api.ExpireDate.HasValue && api.ExpireDate.Value.Date < DateTime.Today;

        if (statusExpired || dateExpired)
        {
            item.Status = "Expired";
            item.IsExpired = true;
        }
        else
        {
            item.Status = "Active";
            item.IsExpired = false;
        }

        item.SearchText = (item.Name + " " + item.Description + " " + item.PointsNeeded + " " + item.Status + " " + item.RewardId)
            .ToLowerInvariant();

        return item;
    }
}

// Form data sent from Add Voucher / Edit Voucher modal.
public class VoucherFormInput
{
    public int Id { get; set; }

    [Required(ErrorMessage = "Voucher name is required.")]
    [StringLength(120, ErrorMessage = "Voucher name must be 120 characters or fewer.")]
    public string Name { get; set; } = "";

    [Required(ErrorMessage = "Description is required.")]
    [StringLength(500, ErrorMessage = "Description must be 500 characters or fewer.")]
    public string Description { get; set; } = "";

    [Required(ErrorMessage = "Discount is required.")]
    [StringLength(80, ErrorMessage = "Discount must be 80 characters or fewer.")]
    public string Discount { get; set; } = "";

    [Required(ErrorMessage = "Expiry date is required.")]
    public DateTime? ExpireDate { get; set; }

    public string Status { get; set; } = "Active";
}

// Form data sent from Add Reward / Edit Reward modal (supports optional image upload).
public class RewardFormInput
{
    public int Id { get; set; }

    [Required(ErrorMessage = "Reward name is required.")]
    [StringLength(120, ErrorMessage = "Reward name must be 120 characters or fewer.")]
    public string Name { get; set; } = "";

    [Required(ErrorMessage = "Description is required.")]
    [StringLength(500, ErrorMessage = "Description must be 500 characters or fewer.")]
    public string Description { get; set; } = "";

    [Required(ErrorMessage = "Points needed is required.")]
    [Range(1, 1000000, ErrorMessage = "Points needed must be at least 1.")]
    public int PointsNeeded { get; set; }

    [Required(ErrorMessage = "Expiry date is required.")]
    public DateTime? ExpireDate { get; set; }

    public string Status { get; set; } = "Active";

    // Optional uploaded image file from <input type="file" name="ImageFile" />
    public IFormFile? ImageFile { get; set; }
}

// ViewModel passed from RewardsController to Views/Rewards/Index.cshtml.
public class RewardsPageViewModel
{
    public string ActiveTab { get; set; } = "vouchers";
    public DateTime LastUpdated { get; set; } = DateTime.Now;
    public bool HasError { get; set; }
    public string? ErrorMessage { get; set; }

    public int TotalVouchers { get; set; }
    public int ActiveVouchers { get; set; }
    public int ExpiredVouchers { get; set; }
    public int TotalRewards { get; set; }
    public int ActiveRewards { get; set; }
    public int ExpiredRewards { get; set; }

    public List<VoucherItem> Vouchers { get; set; } = new List<VoucherItem>();
    public List<RewardItem> Rewards { get; set; } = new List<RewardItem>();
}

// Simple success/error result returned by RewardService after Add, Edit, or Delete.
public class RewardActionResult
{
    public bool Success { get; set; }
    public string Message { get; set; } = "";
}
