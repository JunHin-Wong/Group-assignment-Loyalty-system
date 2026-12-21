using LoyaltySystem.User.Models;
using LoyaltySystem.User.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.User.Controllers;

public class RewardsController : Controller
{
    private readonly LoyaltyApiService _apiService;
    private readonly IConfiguration _config;

    public RewardsController(LoyaltyApiService apiService, IConfiguration config)
    {
        _apiService = apiService;
        _config = config;
    }

    [HttpGet]
    public async Task<IActionResult> Index()
    {
        // Require customer login first.
        string? phone = HttpContext.Session.GetString("CustomerPhone");
        if (string.IsNullOrEmpty(phone))
        {
            return RedirectToAction("Login", "Account");
        }

        // Load latest member points, customer vouchers, and rewards catalog in parallel.
        Task<MemberProfile?> memberTask = _apiService.GetMemberDetailsAsync(phone);
        Task<List<VoucherItem>> vouchersTask = _apiService.GetVouchersByPhoneAsync(phone);
        Task<List<RewardItem>> rewardsTask = _apiService.GetRewardsAsync();

        await Task.WhenAll(memberTask, vouchersTask, rewardsTask);

        MemberProfile? member = memberTask.Result;
        List<VoucherItem> vouchers = vouchersTask.Result;
        List<RewardItem> rewards = rewardsTask.Result;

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

        // Sort rewards from lowest points to highest so the grid is easy to browse.
        rewards = rewards
            .OrderBy(r => r.Point ?? int.MaxValue)
            .ToList();

        int claimableCount = rewards.Count(r => (r.Point ?? 0) > 0 && points >= (r.Point ?? 0));
        (int percent, string progressMsg) = CalculateNextRewardProgress(points, rewards);

        var model = new RewardsViewModel
        {
            CustomerName = name,
            CustomerPhone = phone,
            CustomerTier = tier,
            Points = points,
            ProgressPercent = percent,
            ProgressMessage = progressMsg,
            ActiveVoucherCount = vouchers.Count,
            ClaimableRewardCount = claimableCount,
            Vouchers = vouchers,
            Rewards = rewards,
            ApiBaseUrl = _config["LoyaltyApi:BaseUrl"] ?? "https://xcodeappapi.xcode.com.my",
            ErrorMessage = errorMessage
        };

        ViewBag.CustomerName = name;
        ViewBag.CustomerPoints = points;
        ViewBag.CustomerPhone = phone;
        ViewBag.ActiveNav = "Rewards";
        if (!string.IsNullOrEmpty(errorMessage))
        {
            ViewBag.WarningMessage = errorMessage;
        }

        return View(model);
    }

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
}
