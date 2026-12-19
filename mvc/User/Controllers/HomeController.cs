using System.Diagnostics;
using LoyaltySystem.User.Models;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.User.Controllers;

public class HomeController : Controller
{
    public IActionResult Index()
    {
        // Require login before viewing the customer dashboard.
        string? phone = HttpContext.Session.GetString("CustomerPhone");
        if (string.IsNullOrEmpty(phone))
        {
            return RedirectToAction("Login", "Account");
        }

        ViewBag.CustomerName = HttpContext.Session.GetString("CustomerName") ?? "Customer";
        ViewBag.CustomerEmail = HttpContext.Session.GetString("CustomerEmail") ?? "";
        ViewBag.CustomerPhone = phone;
        ViewBag.CustomerPoints = HttpContext.Session.GetInt32("CustomerPoints") ?? 0;
        ViewBag.CustomerTier = HttpContext.Session.GetString("CustomerTier") ?? "Member";

        return View();
    }

    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
    }
}
