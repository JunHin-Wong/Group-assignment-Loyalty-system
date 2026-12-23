using System.Globalization;
using System.Text.RegularExpressions;

namespace LoyaltySystem.Admin.Models;

// This class matches the exact JSON fields returned by POST /api/ManagePoint/GetAllPointAssignRecord.
public class PointRecordApiDto
{
    public int Id { get; set; }
    public string? PointRecordId { get; set; }
    public int Point { get; set; }
    public string? MemberName { get; set; }
    public string? MemberPhone { get; set; }
    public DateTime? DateAssign { get; set; }
    public string? MerchantId { get; set; }
    public string? Description { get; set; }
    public string? StaffName { get; set; }
}

// This class holds one clean, display-ready point record for Views/Points/Index.cshtml.
public class PointRecordItem
{
    public int Id { get; set; }
    public string PointRecordId { get; set; } = "—";
    public int Point { get; set; }
    public string MemberName { get; set; } = "Unknown Customer";
    public string MemberPhone { get; set; } = "—";
    public DateTime? DateAssign { get; set; }
    public string MerchantDisplay { get; set; } = "—";
    public string Description { get; set; } = "—";
    public string StaffName { get; set; } = "—";
    public string AvatarLetters { get; set; } = "C";

    // Pre-formatted date/time strings so Razor markup stays clean and easy to read.
    public string DateDisplay { get; set; } = "—";
    public string TimeDisplay { get; set; } = "";
    public string FullDateTimeDisplay { get; set; } = "—";

    // Pre-formatted points text so negative values show "-100 pts" instead of "+-100 pts".
    public bool IsNegativePoints => Point < 0;
    public string PointsBadgeText => Point >= 0 ? "+" + Point.ToString("N0") + " pts" : Point.ToString("N0") + " pts";
    public string PointsDetailText => Point >= 0 ? "+" + Point.ToString("N0") + " points" : Point.ToString("N0") + " points";

    // Helper method: convert one raw API object into a clean display item with safe fallbacks.
    public static PointRecordItem FromApi(PointRecordApiDto apiRecord)
    {
        PointRecordItem item = new PointRecordItem();
        item.Id = apiRecord.Id;
        item.Point = apiRecord.Point;
        item.DateAssign = apiRecord.DateAssign;

        // Step 1: Clean up customer name and phone number.
        if (!string.IsNullOrWhiteSpace(apiRecord.MemberName))
        {
            item.MemberName = apiRecord.MemberName.Trim();
        }

        if (!string.IsNullOrWhiteSpace(apiRecord.MemberPhone))
        {
            item.MemberPhone = apiRecord.MemberPhone.Trim();
        }

        // Step 2: Clean up staff name, description, and point record ID (show "—" if empty).
        if (!string.IsNullOrWhiteSpace(apiRecord.StaffName))
        {
            item.StaffName = apiRecord.StaffName.Trim();
        }

        if (!string.IsNullOrWhiteSpace(apiRecord.Description))
        {
            item.Description = apiRecord.Description.Trim();
        }

        if (!string.IsNullOrWhiteSpace(apiRecord.PointRecordId))
        {
            item.PointRecordId = apiRecord.PointRecordId.Trim();
        }

        // Step 3: Clean up MerchantId (some API records look like "M-0025,HongTesting" or "merchant123,string").
        item.MerchantDisplay = FormatMerchantText(apiRecord.MerchantId);

        // Step 4: Build 2-letter avatar initials (ignoring a leading group tag like "G1 ").
        item.AvatarLetters = GetAvatarLetters(item.MemberName);

        // Step 5: Format the assigned date and time nicely.
        if (apiRecord.DateAssign.HasValue && apiRecord.DateAssign.Value.Year >= 1900)
        {
            DateTime dt = apiRecord.DateAssign.Value;
            item.DateDisplay = dt.ToString("dd MMM yyyy", CultureInfo.InvariantCulture);
            item.TimeDisplay = dt.ToString("hh:mm tt", CultureInfo.InvariantCulture);
            item.FullDateTimeDisplay = item.DateDisplay + ", " + item.TimeDisplay;
        }

        return item;
    }

    // Helper: clean comma-separated merchant IDs such as "M-0025,HongTesting" or "merchant123,string".
    private static string FormatMerchantText(string? rawMerchantId)
    {
        if (string.IsNullOrWhiteSpace(rawMerchantId))
        {
            return "—";
        }

        string trimmed = rawMerchantId.Trim();
        int commaIndex = trimmed.IndexOf(',');

        if (commaIndex < 0)
        {
            return trimmed;
        }

        string code = trimmed.Substring(0, commaIndex).Trim();
        string extraName = trimmed.Substring(commaIndex + 1).Trim();

        if (string.IsNullOrWhiteSpace(code))
        {
            code = "Unknown";
        }

        // Ignore placeholder "string" values saved by Swagger test calls.
        if (!string.IsNullOrWhiteSpace(extraName) &&
            !extraName.Equals("string", StringComparison.OrdinalIgnoreCase))
        {
            return code + " (" + extraName + ")";
        }

        return code;
    }

    // Helper: turn a name like "G1 Aina Sofia" into "AS" for the avatar circle.
    private static string GetAvatarLetters(string fullName)
    {
        if (string.IsNullOrWhiteSpace(fullName))
        {
            return "C";
        }

        // Remove group prefix like "G1 " so initials come from the customer's actual name.
        string cleanName = Regex.Replace(fullName.Trim(), @"^G\d+\s+", "", RegexOptions.IgnoreCase).Trim();
        if (string.IsNullOrWhiteSpace(cleanName))
        {
            return "C";
        }

        string[] words = cleanName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (words.Length >= 2)
        {
            return (words[0][0].ToString() + words[1][0].ToString()).ToUpperInvariant();
        }

        if (cleanName.Length >= 2)
        {
            return cleanName.Substring(0, 2).ToUpperInvariant();
        }

        return cleanName.ToUpperInvariant();
    }
}

// ViewModel passed from PointsController to Views/Points/Index.cshtml.
public class PointsPageViewModel
{
    public DateTime LastUpdated { get; set; } = DateTime.Now;
    public bool HasError { get; set; }
    public string? ErrorMessage { get; set; }
    public string SearchText { get; set; } = "";

    // Summary KPI card numbers (calculated across all records from the API).
    public int TotalRecords { get; set; }
    public int TotalPoints { get; set; }
    public int UniqueCustomers { get; set; }

    // Pagination details for the Razor table.
    public int CurrentPage { get; set; } = 1;
    public int PageSize { get; set; } = 15;
    public int TotalFilteredRecords { get; set; }
    public int TotalPages { get; set; } = 1;
    public int ShowingFrom { get; set; }
    public int ShowingTo { get; set; }

    // The point records shown on the current page.
    public List<PointRecordItem> Records { get; set; } = new List<PointRecordItem>();
}
