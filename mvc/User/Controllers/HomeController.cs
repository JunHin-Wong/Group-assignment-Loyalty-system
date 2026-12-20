using System.Diagnostics;
using LoyaltySystem.User.Models;
using LoyaltySystem.User.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.User.Controllers;

public class HomeController : Controller
{
    private readonly LoyaltyApiService _apiService;
    private readonly IConfiguration _config;

    public HomeController(LoyaltyApiService apiService, IConfiguration config)
    {
        _apiService = apiService;
        _config = config;
    }

    public async Task<IActionResult> Index(bool refreshed = false)
    {
        // Require login before viewing the customer home page.
        string? phone = HttpContext.Session.GetString("CustomerPhone");
        if (string.IsNullOrEmpty(phone))
        {
            return RedirectToAction("Login", "Account");
        }

        // Fetch latest points, history, rewards, vouchers, and menu in parallel.
        Task<MemberProfile?> memberTask = _apiService.GetMemberDetailsAsync(phone);
        Task<List<HistoryRecord>> historyTask = _apiService.GetHistoryByPhoneAsync(phone);
        Task<List<RewardItem>> rewardsTask = _apiService.GetRewardsAsync();
        Task<List<VoucherItem>> vouchersTask = _apiService.GetVouchersByPhoneAsync(phone);
        Task<List<MenuItem>> menuTask = _apiService.GetActiveMenuAsync();

        await Task.WhenAll(memberTask, historyTask, rewardsTask, vouchersTask, menuTask);

        MemberProfile? member = memberTask.Result;
        List<HistoryRecord> history = historyTask.Result;
        List<RewardItem> rewards = rewardsTask.Result;
        List<VoucherItem> vouchers = vouchersTask.Result;
        List<MenuItem> menuItems = menuTask.Result;

        // Start with session values as fallback, then update with live API data.
        string name = HttpContext.Session.GetString("CustomerName") ?? "Customer";
        string email = HttpContext.Session.GetString("CustomerEmail") ?? string.Empty;
        string tier = HttpContext.Session.GetString("CustomerTier") ?? "Member";
        int points = HttpContext.Session.GetInt32("CustomerPoints") ?? 0;
        string userId = string.Empty;
        string? errorMessage = null;

        if (member != null)
        {
            name = !string.IsNullOrWhiteSpace(member.Name) ? member.Name : name;
            email = !string.IsNullOrWhiteSpace(member.Email) ? member.Email : email;
            tier = !string.IsNullOrWhiteSpace(member.Tier) ? member.Tier : tier;
            points = member.Point ?? points;
            userId = member.UserId ?? string.Empty;

            // Keep session synced with the latest balance from the API.
            HttpContext.Session.SetString("CustomerName", name);
            HttpContext.Session.SetString("CustomerEmail", email);
            HttpContext.Session.SetString("CustomerTier", tier);
            HttpContext.Session.SetInt32("CustomerPoints", points);
        }
        else
        {
            errorMessage = "Could not refresh latest points from the server. Showing your last saved balance.";
        }

        // Sort transaction history newest first (W2 requirement).
        history = history
            .OrderByDescending(h => DateTime.TryParse(h.DateTime, out DateTime dt) ? dt : DateTime.MinValue)
            .ThenByDescending(h => h.Id)
            .ToList();

        // Build category filter list for the Explore Menu section.
        List<string> categories = new() { "All" };
        foreach (MenuItem item in menuItems)
        {
            string? cat = item.Category?.Trim();
            if (!string.IsNullOrEmpty(cat) && !categories.Contains(cat))
            {
                categories.Add(cat);
            }
        }

        // Calculate progress bar towards the next reward.
        (int percent, string progressMsg) = CalculateNextRewardProgress(points, rewards);

        var model = new HomeViewModel
        {
            CustomerName = name,
            CustomerEmail = email,
            CustomerPhone = phone,
            CustomerTier = tier,
            CustomerId = userId,
            Points = points,
            ProgressPercent = percent,
            ProgressMessage = progressMsg,
            History = history,
            Rewards = rewards,
            Vouchers = vouchers,
            MenuItems = menuItems,
            MenuCategories = categories,
            ApiBaseUrl = _config["LoyaltyApi:BaseUrl"] ?? "https://xcodeappapi.xcode.com.my",
            ErrorMessage = errorMessage
        };

        // Pass summary values to _Layout.cshtml for the top navigation bar.
        ViewBag.CustomerName = name;
        ViewBag.CustomerPoints = points;
        ViewBag.CustomerPhone = phone;

        if (refreshed && errorMessage == null)
        {
            TempData["SuccessMessage"] = "Points and history refreshed!";
        }

        return View(model);
    }

    /// <summary>
    /// Computes the progress bar percentage and message towards the next reward.
    /// </summary>
    private static (int Percent, string Message) CalculateNextRewardProgress(int currentPoints, List<RewardItem> rewards)
    {
        List<RewardItem> validRewards = rewards
            .Where(r => (r.Point ?? 0) > 0)
            .OrderBy(r => r.Point ?? 0)
            .ToList();

        if (validRewards.Count == 0)
        {
            int fallbackPercent = currentPoints > 0 ? 100 : 10;
            return (fallbackPercent, "Earn 1 pt for every RM1 spent");
        }

        RewardItem? nextReward = validRewards.FirstOrDefault(r => (r.Point ?? 0) > currentPoints);
        if (nextReward == null)
        {
            RewardItem topReward = validRewards.Last();
            string topName = topReward.Name ?? topReward.Title ?? "a reward";
            return (100, $"You have enough points to redeem {topName}!");
        }

        int target = nextReward.Point ?? 100;
        int remaining = target - currentPoints;
        int percent = (int)Math.Round((double)currentPoints / target * 100);
        percent = Math.Clamp(percent, 8, 100);
        string rewardName = nextReward.Name ?? nextReward.Title ?? "your next reward";

        return (percent, $"{remaining} PTS until {rewardName}");
    }

    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
    }
}
