using System.Diagnostics;
using LoyaltySystem.Admin.Models;
using LoyaltySystem.Admin.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.Admin.Controllers;

public class HomeController : Controller
{
    private readonly DashboardService _dashboardService;

    public HomeController(DashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    [HttpGet]
    public async Task<IActionResult> Index(CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(HttpContext.Session.GetString("AdminUser")))
        {
            return RedirectToAction("Login", "Account");
        }

        var viewModel = await _dashboardService.GetDashboardAsync(cancellationToken);
        return View(viewModel);
    }

    [HttpGet]
    public async Task<IActionResult> DashboardData(CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(HttpContext.Session.GetString("AdminUser")))
        {
            return Unauthorized(new { message = "Session expired. Please log in again." });
        }

        var viewModel = await _dashboardService.GetDashboardAsync(cancellationToken);
        return Json(viewModel);
    }

    public IActionResult Privacy()
    {
        if (string.IsNullOrEmpty(HttpContext.Session.GetString("AdminUser")))
        {
            return RedirectToAction("Login", "Account");
        }

        return View();
    }

    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
    }
}
