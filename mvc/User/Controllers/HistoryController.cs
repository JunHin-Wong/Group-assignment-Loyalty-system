using System.Globalization;
using LoyaltySystem.User.Models;
using LoyaltySystem.User.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.User.Controllers;

public class HistoryController : Controller
{
    private readonly LoyaltyApiService _apiService;

    public HistoryController(LoyaltyApiService apiService)
    {
        _apiService = apiService;
    }

    [HttpGet]
    public async Task<IActionResult> Index(bool refreshed = false)
    {
        string? phone = HttpContext.Session.GetString("CustomerPhone");
        if (string.IsNullOrEmpty(phone))
        {
            return RedirectToAction("Login", "Account");
        }

        // Load latest member profile and all transaction history in parallel.
        Task<MemberProfile?> memberTask = _apiService.GetMemberDetailsAsync(phone);
        Task<List<HistoryRecord>> historyTask = _apiService.GetHistoryByPhoneAsync(phone);
        await Task.WhenAll(memberTask, historyTask);

        MemberProfile? member = memberTask.Result;
        List<HistoryRecord> records = historyTask.Result;

        string name = HttpContext.Session.GetString("CustomerName") ?? "Customer";
        string tier = HttpContext.Session.GetString("CustomerTier") ?? "Member";
        int points = HttpContext.Session.GetInt32("CustomerPoints") ?? 0;
        string? errorMessage = null;

        if (member != null)
        {
            name = !string.IsNullOrWhiteSpace(member.Name) ? member.Name : name;
            tier = !string.IsNullOrWhiteSpace(member.Tier) ? member.Tier : tier;
            points = member.Point ?? points;

            HttpContext.Session.SetString("CustomerName", name);
            HttpContext.Session.SetString("CustomerTier", tier);
            HttpContext.Session.SetInt32("CustomerPoints", points);
        }
        else
        {
            errorMessage = "Could not refresh latest points from the server. Showing your last saved balance.";
        }

        // Sort records newest first (W2 requirement).
        List<(HistoryRecord Record, DateTime? ParsedDate)> sorted = records
            .Select(r => (Record: r, ParsedDate: TryParseDate(r.DateTime)))
            .OrderByDescending(x => x.ParsedDate ?? DateTime.MinValue)
            .ThenByDescending(x => x.Record.Id)
            .ToList();

        // Compute top summary stats.
        int lifetimeEarned = sorted
            .Where(x => (x.Record.Point ?? 0) > 0)
            .Sum(x => x.Record.Point ?? 0);

        List<HistoryDisplayItem> displayItems = new();
        var groupedMap = new List<HistoryMonthGroup>();

        foreach (var entry in sorted)
        {
            HistoryDisplayItem item = BuildDisplayItem(entry.Record, entry.ParsedDate);
            displayItems.Add(item);

            string monthLabel = entry.ParsedDate.HasValue
                ? entry.ParsedDate.Value.ToString("MMMM yyyy", CultureInfo.InvariantCulture).ToUpperInvariant()
                : "EARLIER TRANSACTIONS";

            HistoryMonthGroup? group = groupedMap.FirstOrDefault(g => g.MonthLabel == monthLabel);
            if (group == null)
            {
                group = new HistoryMonthGroup { MonthLabel = monthLabel };
                groupedMap.Add(group);
            }
            group.Items.Add(item);
        }

        int rewardsAndVouchersCount = displayItems.Count(i => i.Category == "reward" || i.Category == "voucher");
        string latestText = sorted.FirstOrDefault().ParsedDate.HasValue
            ? $"Last activity {sorted.First().ParsedDate!.Value:dd MMM yyyy}"
            : "No activity yet";

        var model = new HistoryViewModel
        {
            CustomerName = name,
            CustomerPhone = phone,
            CustomerTier = tier,
            CurrentPoints = points,
            LifetimePointsEarned = lifetimeEarned,
            TotalTransactions = displayItems.Count,
            RewardsAndVouchersCount = rewardsAndVouchersCount,
            LatestActivityText = latestText,
            MonthGroups = groupedMap,
            ErrorMessage = errorMessage
        };

        ViewBag.CustomerName = name;
        ViewBag.CustomerPoints = points;
        ViewBag.CustomerPhone = phone;
        ViewBag.ActiveNav = "History";
        if (!string.IsNullOrEmpty(errorMessage))
        {
            ViewBag.WarningMessage = errorMessage;
        }

        if (refreshed && errorMessage == null)
        {
            TempData["SuccessMessage"] = "Transaction history refreshed!";
        }

        return View(model);
    }

    private static DateTime? TryParseDate(string? raw)
    {
        if (!string.IsNullOrWhiteSpace(raw) && DateTime.TryParse(raw, out DateTime dt))
        {
            return dt;
        }
        return null;
    }

    private static HistoryDisplayItem BuildDisplayItem(HistoryRecord record, DateTime? parsedDate)
    {
        string typeText = (record.Type ?? string.Empty).Trim();
        string descText = (record.Description ?? string.Empty).Trim();
        string combined = $"{typeText} {descText}".ToLowerInvariant();
        int pts = record.Point ?? 0;

        // Classify each record into voucher, reward, or points/order for badge & filters.
        string category;
        string badgeText;
        if (combined.Contains("voucher"))
        {
            category = "voucher";
            badgeText = "Voucher";
        }
        else if (combined.Contains("reward") || combined.Contains("redeem") || pts < 0)
        {
            category = "reward";
            badgeText = "Reward";
        }
        else
        {
            category = "points";
            badgeText = "Points";
        }

        string title = !string.IsNullOrWhiteSpace(descText)
            ? descText
            : (!string.IsNullOrWhiteSpace(typeText) ? typeText : "Loyalty Transaction");

        List<string> subParts = new();
        if (!string.IsNullOrWhiteSpace(typeText) && !typeText.Equals(title, StringComparison.OrdinalIgnoreCase))
        {
            subParts.Add(typeText);
        }
        if (record.Amount.HasValue && record.Amount.Value > 0)
        {
            subParts.Add($"RM {record.Amount.Value:0.00}");
        }
        if (!string.IsNullOrWhiteSpace(record.ReferenceNumber))
        {
            subParts.Add($"Ref #{record.ReferenceNumber}");
        }

        string subtitle = subParts.Count > 0 ? string.Join(" • ", subParts) : "Restaurant Loyalty";

        string pointsText;
        string pointsCss;
        if (pts > 0)
        {
            pointsText = $"+{pts} PTS";
            pointsCss = "pts-positive-text";
        }
        else if (pts < 0)
        {
            pointsText = $"{pts} PTS";
            pointsCss = "pts-negative-text";
        }
        else
        {
            pointsText = category == "voucher" ? "Applied" : "0 PTS";
            pointsCss = "pts-neutral-text";
        }

        return new HistoryDisplayItem
        {
            Title = title,
            Subtitle = subtitle,
            DateText = parsedDate.HasValue
                ? parsedDate.Value.ToString("MMM dd, yyyy, h:mm tt", CultureInfo.InvariantCulture)
                : (record.DateTime ?? "-"),
            IsoDate = parsedDate.HasValue ? parsedDate.Value.ToString("yyyy-MM-dd") : string.Empty,
            Category = category,
            BadgeText = badgeText,
            Points = pts,
            PointsText = pointsText,
            PointsCssClass = pointsCss,
            ReferenceNumber = string.IsNullOrWhiteSpace(record.ReferenceNumber) ? "-" : record.ReferenceNumber,
            Status = string.IsNullOrWhiteSpace(record.Status) ? "Completed" : record.Status,
            AmountText = record.Amount.HasValue && record.Amount.Value > 0
                ? $"RM {record.Amount.Value:0.00}"
                : "-"
        };
    }
}
