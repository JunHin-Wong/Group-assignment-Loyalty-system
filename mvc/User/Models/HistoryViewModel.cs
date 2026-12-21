namespace LoyaltySystem.User.Models;

/// <summary>
/// One month group of transactions (e.g. "DECEMBER 2026") for the History page.
/// </summary>
public class HistoryMonthGroup
{
    public string MonthLabel { get; set; } = string.Empty;
    public List<HistoryDisplayItem> Items { get; set; } = new();
}

/// <summary>
/// Beginner-friendly display wrapper for one HistoryRecord row.
/// </summary>
public class HistoryDisplayItem
{
    public string Title { get; set; } = "Loyalty Transaction";
    public string Subtitle { get; set; } = string.Empty;
    public string DateText { get; set; } = "-";
    public string IsoDate { get; set; } = string.Empty;
    public string Category { get; set; } = "points"; // "points", "reward", or "voucher"
    public string BadgeText { get; set; } = "Points";
    public int Points { get; set; } = 0;
    public string PointsText { get; set; } = "+0 PTS";
    public string PointsCssClass { get; set; } = "pts-positive-text";
    public string ReferenceNumber { get; set; } = "-";
    public string Status { get; set; } = "Completed";
    public string AmountText { get; set; } = "-";
}

/// <summary>
/// Holds all summary stats and month-grouped transactions for the Order & Points History page.
/// </summary>
public class HistoryViewModel
{
    public string CustomerName { get; set; } = "Customer";
    public string CustomerPhone { get; set; } = string.Empty;
    public string CustomerTier { get; set; } = "Member";

    // Top 4 summary stat cards
    public int CurrentPoints { get; set; } = 0;
    public int LifetimePointsEarned { get; set; } = 0;
    public int TotalTransactions { get; set; } = 0;
    public int RewardsAndVouchersCount { get; set; } = 0;
    public string LatestActivityText { get; set; } = "No activity yet";

    // Grouped transactions (newest first)
    public List<HistoryMonthGroup> MonthGroups { get; set; } = new();

    public string? ErrorMessage { get; set; }
}
