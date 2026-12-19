using LoyaltySystem.Admin.Models;
using LoyaltySystem.Admin.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.Admin.Controllers;

// =============================================================================
// RewardsController
// Handles all browser requests for the Admin Portal "Rewards & Vouchers" page:
//   1. GET  /Rewards               -> Show Vouchers (A3) and Rewards (A4*) tabs
//   2. GET  /Rewards/Refresh       -> Reload fresh API data + SweetAlert2 popup
//   3. POST /Rewards/CreateVoucher -> Add a new voucher (A3)
//   4. POST /Rewards/EditVoucher   -> Update an existing voucher (A3)
//   5. POST /Rewards/CreateReward  -> Add a new reward with optional image (A4*)
//   6. POST /Rewards/EditReward    -> Update an existing reward (A4*)
//   7. POST /Rewards/DeleteReward  -> Delete a reward after confirmation (A4*)
// =============================================================================
public class RewardsController : Controller
{
    private readonly RewardService _rewardService;

    public RewardsController(RewardService rewardService)
    {
        _rewardService = rewardService;
    }

    // Helper: check if the admin is logged in (stored in Session by AccountController).
    private bool IsAdminLoggedIn()
    {
        string? adminUser = HttpContext.Session.GetString("AdminUser");
        if (string.IsNullOrEmpty(adminUser))
        {
            return false;
        }
        return true;
    }

    // =========================================================================
    // ACTION 1: GET /Rewards
    // Loads all vouchers and rewards from the backend API and renders the page.
    // =========================================================================
    [HttpGet]
    public async Task<IActionResult> Index(
        string? tab = "vouchers",
        CancellationToken cancellationToken = default)
    {
        // Step 1: Check login session.
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        // Step 2: Fetch vouchers and rewards from the backend API.
        RewardsPageViewModel viewModel = await _rewardService.GetRewardsPageAsync(tab, cancellationToken);

        // Step 3: If the admin just clicked the Refresh button, prepare the SweetAlert2 popup.
        if (TempData["ShowRefreshAlert"] != null)
        {
            if (viewModel.HasError)
            {
                ViewBag.RefreshErrorTitle = "Refresh Failed";
                ViewBag.RefreshErrorMessage = viewModel.ErrorMessage ?? "Unable to load vouchers and rewards.";
            }
            else
            {
                string voucherWord = viewModel.TotalVouchers == 1 ? " voucher" : " vouchers";
                string rewardWord = viewModel.TotalRewards == 1 ? " reward" : " rewards";

                // _Layout.cshtml automatically displays a SweetAlert2 success popup when TempData["SuccessMessage"] is set.
                TempData["SuccessTitle"] = "Rewards & Vouchers Refreshed";
                TempData["SuccessMessage"] = "Loaded " + viewModel.TotalVouchers + voucherWord +
                    " and " + viewModel.TotalRewards + rewardWord +
                    " at " + viewModel.LastUpdated.ToString("HH:mm:ss") + ".";
            }
        }

        return View(viewModel);
    }

    // =========================================================================
    // ACTION 2: GET /Rewards/Refresh
    // Sets a TempData flag and redirects back to Index so F5 won't repeat the alert.
    // =========================================================================
    [HttpGet]
    public IActionResult Refresh(string? tab = "vouchers")
    {
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        TempData["ShowRefreshAlert"] = true;
        return RedirectToAction("Index", new { tab = tab });
    }

    // =========================================================================
    // ACTION 3: POST /Rewards/CreateVoucher (A3)
    // =========================================================================
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> CreateVoucher(
        VoucherFormInput input,
        CancellationToken cancellationToken = default)
    {
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        if (!ModelState.IsValid)
        {
            TempData["ErrorMessage"] = GetFirstValidationError("Please fill in all required voucher fields.");
            return RedirectToAction("Index", new { tab = "vouchers" });
        }

        RewardActionResult saveResult = await _rewardService.CreateVoucherAsync(input, cancellationToken);
        if (saveResult.Success)
        {
            TempData["SuccessTitle"] = "Voucher Added";
            TempData["SuccessMessage"] = saveResult.Message;
        }
        else
        {
            TempData["ErrorMessage"] = saveResult.Message;
        }

        return RedirectToAction("Index", new { tab = "vouchers" });
    }

    // =========================================================================
    // ACTION 4: POST /Rewards/EditVoucher (A3)
    // =========================================================================
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> EditVoucher(
        VoucherFormInput input,
        CancellationToken cancellationToken = default)
    {
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        if (input.Id <= 0)
        {
            TempData["ErrorMessage"] = "Invalid voucher ID.";
            return RedirectToAction("Index", new { tab = "vouchers" });
        }

        if (!ModelState.IsValid)
        {
            TempData["ErrorMessage"] = GetFirstValidationError("Please fill in all required voucher fields.");
            return RedirectToAction("Index", new { tab = "vouchers" });
        }

        RewardActionResult saveResult = await _rewardService.EditVoucherAsync(input, cancellationToken);
        if (saveResult.Success)
        {
            TempData["SuccessTitle"] = "Voucher Updated";
            TempData["SuccessMessage"] = saveResult.Message;
        }
        else
        {
            TempData["ErrorMessage"] = saveResult.Message;
        }

        return RedirectToAction("Index", new { tab = "vouchers" });
    }

    // =========================================================================
    // ACTION 5: POST /Rewards/CreateReward (A4*)
    // =========================================================================
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> CreateReward(
        RewardFormInput input,
        CancellationToken cancellationToken = default)
    {
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        if (!ModelState.IsValid)
        {
            TempData["ErrorMessage"] = GetFirstValidationError("Please fill in all required reward fields.");
            return RedirectToAction("Index", new { tab = "rewards" });
        }

        RewardActionResult saveResult = await _rewardService.CreateRewardAsync(input, cancellationToken);
        if (saveResult.Success)
        {
            TempData["SuccessTitle"] = "Reward Added";
            TempData["SuccessMessage"] = saveResult.Message;
        }
        else
        {
            TempData["ErrorMessage"] = saveResult.Message;
        }

        return RedirectToAction("Index", new { tab = "rewards" });
    }

    // =========================================================================
    // ACTION 6: POST /Rewards/EditReward (A4*)
    // =========================================================================
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> EditReward(
        RewardFormInput input,
        CancellationToken cancellationToken = default)
    {
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        if (input.Id <= 0)
        {
            TempData["ErrorMessage"] = "Invalid reward ID.";
            return RedirectToAction("Index", new { tab = "rewards" });
        }

        if (!ModelState.IsValid)
        {
            TempData["ErrorMessage"] = GetFirstValidationError("Please fill in all required reward fields.");
            return RedirectToAction("Index", new { tab = "rewards" });
        }

        RewardActionResult saveResult = await _rewardService.EditRewardAsync(input, cancellationToken);
        if (saveResult.Success)
        {
            TempData["SuccessTitle"] = "Reward Updated";
            TempData["SuccessMessage"] = saveResult.Message;
        }
        else
        {
            TempData["ErrorMessage"] = saveResult.Message;
        }

        return RedirectToAction("Index", new { tab = "rewards" });
    }

    // =========================================================================
    // ACTION 7: POST /Rewards/DeleteReward (A4*)
    // =========================================================================
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteReward(
        int id,
        CancellationToken cancellationToken = default)
    {
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        RewardActionResult deleteResult = await _rewardService.DeleteRewardAsync(id, cancellationToken);
        if (deleteResult.Success)
        {
            TempData["SuccessTitle"] = "Reward Deleted";
            TempData["SuccessMessage"] = deleteResult.Message;
        }
        else
        {
            TempData["ErrorMessage"] = deleteResult.Message;
        }

        return RedirectToAction("Index", new { tab = "rewards" });
    }

    // Helper: pick the first readable ModelState error message to show to the admin.
    private string GetFirstValidationError(string fallbackMessage)
    {
        foreach (var entry in ModelState.Values)
        {
            foreach (var err in entry.Errors)
            {
                if (!string.IsNullOrWhiteSpace(err.ErrorMessage))
                {
                    return err.ErrorMessage;
                }
            }
        }
        return fallbackMessage;
    }
}
