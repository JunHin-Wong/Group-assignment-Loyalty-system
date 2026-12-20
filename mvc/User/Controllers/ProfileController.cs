using LoyaltySystem.User.Models;
using LoyaltySystem.User.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.User.Controllers;

public class ProfileController : Controller
{
    private readonly LoyaltyApiService _apiService;
    private readonly IConfiguration _config;

    public ProfileController(LoyaltyApiService apiService, IConfiguration config)
    {
        _apiService = apiService;
        _config = config;
    }

    [HttpGet]
    public async Task<IActionResult> Index()
    {
        string? phone = HttpContext.Session.GetString("CustomerPhone");
        if (string.IsNullOrEmpty(phone))
        {
            return RedirectToAction("Login", "Account");
        }

        // Load live member details and rewards for the profile summary.
        Task<MemberProfile?> memberTask = _apiService.GetMemberDetailsAsync(phone);
        Task<List<RewardItem>> rewardsTask = _apiService.GetRewardsAsync();
        await Task.WhenAll(memberTask, rewardsTask);

        MemberProfile? member = memberTask.Result;
        List<RewardItem> rewards = rewardsTask.Result;

        string name = member?.Name ?? HttpContext.Session.GetString("CustomerName") ?? "Customer";
        string email = member?.Email ?? HttpContext.Session.GetString("CustomerEmail") ?? string.Empty;
        string tier = member?.Tier ?? HttpContext.Session.GetString("CustomerTier") ?? "Member";
        int points = member?.Point ?? HttpContext.Session.GetInt32("CustomerPoints") ?? 0;
        string status = member?.AccountStatus ?? member?.Status ?? "Active";
        string birthday = FormatDateForInput(member?.BirthDate);

        if (member != null)
        {
            HttpContext.Session.SetString("CustomerName", name);
            HttpContext.Session.SetString("CustomerEmail", email);
            HttpContext.Session.SetString("CustomerTier", tier);
            HttpContext.Session.SetInt32("CustomerPoints", points);
        }

        string? photoSrc = BuildPhotoSrc(member?.ImageByte, member?.Image);

        var model = new ProfileViewModel
        {
            UserName = name,
            Email = email,
            PhoneNumber = phone,
            Birthday = birthday,
            CurrentPhotoSrc = photoSrc,
            ExistingImageByte = member?.ImageByte,
            Tier = tier,
            Points = points,
            AccountStatus = status,
            InfoBannerText = BuildRewardBannerText(points, rewards)
        };

        SetNavbarViewBag(name, points, phone);
        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Index(ProfileViewModel model)
    {
        string? phone = HttpContext.Session.GetString("CustomerPhone");
        if (string.IsNullOrEmpty(phone))
        {
            return RedirectToAction("Login", "Account");
        }

        // Always keep the logged-in customer's phone number from Session.
        model.PhoneNumber = phone;
        model.Tier = HttpContext.Session.GetString("CustomerTier") ?? "Member";
        model.Points = HttpContext.Session.GetInt32("CustomerPoints") ?? 0;
        SetNavbarViewBag(model.UserName, model.Points, phone);

        // Validate optional uploaded photo (JPG/PNG, max 2 MB).
        string? imageByteToSend = model.RemovePhoto ? string.Empty : model.ExistingImageByte;
        if (model.PhotoFile != null && model.PhotoFile.Length > 0)
        {
            string ext = Path.GetExtension(model.PhotoFile.FileName).ToLowerInvariant();
            if (ext != ".jpg" && ext != ".jpeg" && ext != ".png")
            {
                ModelState.AddModelError(nameof(model.PhotoFile), "Only JPG and PNG images are allowed.");
            }
            else if (model.PhotoFile.Length > 2 * 1024 * 1024)
            {
                ModelState.AddModelError(nameof(model.PhotoFile), "Photo must be 2 MB or smaller.");
            }
            else
            {
                using MemoryStream ms = new();
                await model.PhotoFile.CopyToAsync(ms);
                imageByteToSend = Convert.ToBase64String(ms.ToArray());
                model.CurrentPhotoSrc = $"data:image/{(ext == ".png" ? "png" : "jpeg")};base64,{imageByteToSend}";
            }
        }
        else if (!model.RemovePhoto && !string.IsNullOrWhiteSpace(model.ExistingImageByte))
        {
            model.CurrentPhotoSrc = BuildPhotoSrc(model.ExistingImageByte, null);
        }

        if (!ModelState.IsValid)
        {
            return View(model);
        }

        var result = await _apiService.EditProfileAsync(
            phone,
            model.UserName,
            model.Email,
            model.Birthday,
            imageByteToSend);

        if (!result.Success)
        {
            ViewBag.ErrorMessage = result.ErrorMessage;
            return View(model);
        }

        // Keep Session synced with the updated name & email.
        HttpContext.Session.SetString("CustomerName", model.UserName.Trim());
        HttpContext.Session.SetString("CustomerEmail", model.Email.Trim());

        TempData["SuccessMessage"] = "Your profile has been updated!";
        return RedirectToAction(nameof(Index));
    }

    private void SetNavbarViewBag(string name, int points, string phone)
    {
        ViewBag.CustomerName = name;
        ViewBag.CustomerPoints = points;
        ViewBag.CustomerPhone = phone;
        ViewBag.ActiveNav = "Profile";
    }

    private string? BuildPhotoSrc(string? imageByte, string? imageName)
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
            string baseUrl = _config["LoyaltyApi:BaseUrl"] ?? "https://xcodeappapi.xcode.com.my";
            return $"{baseUrl.TrimEnd('/')}/{trimmed.TrimStart('/')}";
        }

        return null;
    }

    private static string FormatDateForInput(string? rawDate)
    {
        if (string.IsNullOrWhiteSpace(rawDate))
        {
            return string.Empty;
        }

        if (DateTime.TryParse(rawDate, out DateTime parsed))
        {
            return parsed.ToString("yyyy-MM-dd");
        }

        return rawDate;
    }

    private static string BuildRewardBannerText(int currentPoints, List<RewardItem> rewards)
    {
        RewardItem? nextReward = rewards
            .Where(r => (r.Point ?? 0) > currentPoints)
            .OrderBy(r => r.Point ?? 0)
            .FirstOrDefault();

        if (nextReward == null)
        {
            return "Keep your profile up to date to enjoy birthday perks and loyalty rewards.";
        }

        int remaining = (nextReward.Point ?? 0) - currentPoints;
        string rewardName = nextReward.Name ?? nextReward.Title ?? "your next reward";
        return $"You are {remaining} PTS away from {rewardName}! Keep your profile up to date.";
    }
}
