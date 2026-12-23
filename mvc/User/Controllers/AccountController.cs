using LoyaltySystem.User.Models;
using LoyaltySystem.User.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.User.Controllers;

public class AccountController : Controller
{
    private readonly LoyaltyApiService _apiService;

    public AccountController(LoyaltyApiService apiService)
    {
        _apiService = apiService;
    }

    [HttpGet]
    public IActionResult Login()
    {
        // If customer is already logged in, send them straight to Home.
        if (!string.IsNullOrEmpty(HttpContext.Session.GetString("CustomerPhone")))
        {
            return RedirectToAction("Index", "Home");
        }

        return View(new LoginViewModel());
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Login(LoginViewModel model)
    {
        if (!ModelState.IsValid)
        {
            return View(model);
        }

        var result = await _apiService.LoginAsync(model.Email, model.Password);

        if (!result.Success || result.Member == null)
        {
            ViewBag.ErrorMessage = result.ErrorMessage;
            return View(model);
        }

        // Save customer details into Session (never store password).
        HttpContext.Session.SetString("CustomerName", result.Member.Name ?? "Customer");
        HttpContext.Session.SetString("CustomerEmail", result.Member.Email ?? string.Empty);
        HttpContext.Session.SetString("CustomerPhone", result.Member.PhoneNumber ?? string.Empty);
        HttpContext.Session.SetInt32("CustomerPoints", result.Member.Point ?? 0);
        HttpContext.Session.SetString("CustomerTier", result.Member.Tier ?? "Member");

        TempData["SuccessMessage"] = $"Welcome back, {result.Member.Name ?? "Customer"}!";
        return RedirectToAction("Index", "Home");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Logout()
    {
        HttpContext.Session.Clear();
        TempData["InfoMessage"] = "You have been logged out.";
        return RedirectToAction("Login", "Account");
    }
}
