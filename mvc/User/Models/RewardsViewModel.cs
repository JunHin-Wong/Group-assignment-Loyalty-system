namespace LoyaltySystem.User.Models;

/// <summary>
/// Holds all data for the dedicated Rewards & Vouchers page (W3 + Customer Vouchers).
/// </summary>
public class RewardsViewModel
{
    public string CustomerName { get; set; } = "Customer";
    public string CustomerPhone { get; set; } = string.Empty;
    public string CustomerTier { get; set; } = "Member";
    public int Points { get; set; } = 0;

    // Progress bar info towards the next reward
    public int ProgressPercent { get; set; } = 0;
    public string ProgressMessage { get; set; } = "Earn 1 pt for every RM1 spent";

    // Summary counts shown in the hero banner pill
    public int ActiveVoucherCount { get; set; } = 0;
    public int ClaimableRewardCount { get; set; } = 0;

    // Live data from Swagger API
    public List<VoucherItem> Vouchers { get; set; } = new();
    public List<RewardItem> Rewards { get; set; } = new();

    public string ApiBaseUrl { get; set; } = "https://xcodeappapi.xcode.com.my";
    public string? ErrorMessage { get; set; }

    /// <summary>
    /// Helper to get a usable image URL from either ImageByte (Base64) or Image filename.
    /// </summary>
    public string? GetImageSrc(string? imageByte, string? imageName)
    {
        if (!string.IsNullOrWhiteSpace(imageByte))
        {
            string trimmed = imageByte.Trim();
            return trimmed.StartsWith("data:image", StringComparison.OrdinalIgnoreCase)
                ? trimmed
                : $"data:image/jpeg;base64,{trimmed}";
        }

        if (!string.IsNullOrWhiteSpace(imageName))
        {
            string trimmed = imageName.Trim();
            if (trimmed.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                trimmed.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                return trimmed;
            }
            return $"{ApiBaseUrl.TrimEnd('/')}/{trimmed.TrimStart('/')}";
        }

        return null;
    }

    /// <summary>
    /// Formats a voucher expiry date nicely (e.g. "31 Dec 2026").
    /// </summary>
    public static string FormatShortDate(string? rawDate)
    {
        if (string.IsNullOrWhiteSpace(rawDate))
        {
            return "No expiry";
        }

        if (DateTime.TryParse(rawDate, out DateTime parsed))
        {
            return parsed.ToString("dd MMM yyyy");
        }

        return rawDate;
    }

    /// <summary>
    /// Checks if the voucher has already been redeemed/claimed by the customer.
    /// </summary>
    public static bool IsRedeemed(VoucherItem voucher)
    {
        string status = voucher.Status?.Trim() ?? string.Empty;
        return status.Equals("Claimed", StringComparison.OrdinalIgnoreCase) ||
               status.Equals("Redeemed", StringComparison.OrdinalIgnoreCase) ||
               status.Equals("Used", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Checks if the voucher is expired by status or expiry date.
    /// </summary>
    public static bool IsExpired(VoucherItem voucher)
    {
        if (string.Equals(voucher.Status?.Trim(), "Expired", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }
        if (DateTime.TryParse(voucher.ExpireDate, out DateTime parsed))
        {
            return parsed < DateTime.Now;
        }
        return false;
    }

    /// <summary>
    /// Checks if a reward is already redeemed/claimed/used.
    /// </summary>
    public static bool IsRewardRedeemed(RewardItem reward)
    {
        string status = reward.Status?.Trim() ?? string.Empty;
        return status.Equals("Claimed", StringComparison.OrdinalIgnoreCase) ||
               status.Equals("Redeemed", StringComparison.OrdinalIgnoreCase) ||
               status.Equals("Used", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Checks if a reward is expired by status or expiry date.
    /// </summary>
    public static bool IsRewardExpired(RewardItem reward)
    {
        string status = reward.Status?.Trim() ?? string.Empty;
        if (status.Equals("Expired", StringComparison.OrdinalIgnoreCase) ||
            status.Equals("Inactive", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }
        if (DateTime.TryParse(reward.ExpireDate, out DateTime parsed))
        {
            return parsed < DateTime.Now;
        }
        return false;
    }
}
