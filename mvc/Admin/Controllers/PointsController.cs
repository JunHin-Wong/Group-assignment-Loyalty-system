using LoyaltySystem.Admin.Models;
using LoyaltySystem.Admin.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.Admin.Controllers;

// =============================================================================
// PointsController
// Handles browser requests for the Admin Portal "Point records" page (A2):
//   1. GET /Points         -> Show all point records (with search & pagination)
//   2. GET /Points/Refresh -> Reload fresh records and show a SweetAlert2 popup
// =============================================================================
public class PointsController : Controller
{
    private readonly PointService _pointService;

    // Constructor: ASP.NET Core automatically gives us PointService (registered in Program.cs).
    public PointsController(PointService pointService)
    {
        _pointService = pointService;
    }

    // Helper method: check if the admin has logged in (stored in Session by AccountController).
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
    // ACTION 1: GET /Points
    // Opens the Point records page, loads all records from the API, and renders
    // the table, KPI summary cards, search results, and pagination.
    // =========================================================================
    [HttpGet]
    public async Task<IActionResult> Index(
        string? search,
        int page = 1,
        CancellationToken cancellationToken = default)
    {
        // Step 1: Check login session. If not logged in, send user back to the Login page.
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        // Step 2: Ask PointService to fetch all point records from the backend API.
        PointsPageViewModel viewModel = await _pointService.GetPointsPageAsync(search, page, cancellationToken);

        // Step 3: If the admin just clicked the "Refresh records" button, prepare the SweetAlert2 message.
        if (TempData["ShowRefreshAlert"] != null)
        {
            if (viewModel.HasError)
            {
                ViewBag.RefreshErrorTitle = "Refresh Failed";
                ViewBag.RefreshErrorMessage = viewModel.ErrorMessage ?? "Unable to load point records from the API.";
            }
            else
            {
                // _Layout.cshtml automatically shows a SweetAlert2 success popup when TempData["SuccessMessage"] is set.
                string word = viewModel.TotalRecords == 1 ? " point record" : " point records";
                TempData["SuccessTitle"] = "Point Records Refreshed";
                TempData["SuccessMessage"] = "Loaded " + viewModel.TotalRecords.ToString("N0") + word +
                    " at " + viewModel.LastUpdated.ToString("HH:mm:ss") + ".";
            }
        }

        // Step 4: Send the ViewModel to Views/Points/Index.cshtml.
        return View(viewModel);
    }

    // =========================================================================
    // ACTION 2: GET /Points/Refresh
    // Called when the admin clicks the "Refresh records" button.
    // Uses RedirectToAction so manually reloading the browser will not repeat the alert.
    // =========================================================================
    [HttpGet]
    public IActionResult Refresh(string? search, int page = 1)
    {
        // Step 1: Check login session.
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        // Step 2: Tell Index to show the SweetAlert2 popup after loading fresh API data.
        TempData["ShowRefreshAlert"] = true;

        // Step 3: Redirect back to /Points (keeping the current search text and page number).
        return RedirectToAction("Index", new { search = search, page = page });
    }
}
