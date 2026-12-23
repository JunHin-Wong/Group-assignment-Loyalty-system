namespace LoyaltySystem.User.Models;

/// <summary>
/// Holds all data displayed on the Customer Home page (W2 & W3).
/// </summary>
public class HomeViewModel
{
    public string CustomerName { get; set; } = "Customer";
    public string CustomerEmail { get; set; } = string.Empty;
    public string CustomerPhone { get; set; } = string.Empty;
    public string CustomerTier { get; set; } = "Member";
    public string CustomerId { get; set; } = string.Empty;
    public int Points { get; set; } = 0;

    // Progress bar info towards the next reward
    public int ProgressPercent { get; set; } = 0;
    public string ProgressMessage { get; set; } = "Earn 1 pt for every RM1 spent";

    // Lists loaded from the shared backend API
    public List<HistoryRecord> History { get; set; } = new();
    public List<RewardItem> Rewards { get; set; } = new();
    public List<VoucherItem> Vouchers { get; set; } = new();
    public List<MenuItem> MenuItems { get; set; } = new();
    public List<string> MenuCategories { get; set; } = new();

    // Base URL for building image paths returned by the API
    public string ApiBaseUrl { get; set; } = "https://xcodeappapi.xcode.com.my";

    // Optional warning message if part of the API failed to load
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
    /// Helper to format a date string nicely for display.
    /// </summary>
    public static string FormatDate(string? rawDate)
    {
        if (string.IsNullOrWhiteSpace(rawDate))
        {
            return "-";
        }

        if (DateTime.TryParse(rawDate, out DateTime parsed))
        {
            return parsed.ToString("dd MMM yyyy, h:mm tt");
        }

        return rawDate;
    }

    /// <summary>
    /// Helper to format a short expiry date (e.g. "15 Jan 2027").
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
}
