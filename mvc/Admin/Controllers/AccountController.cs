using LoyaltySystem.Admin.Models;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.Admin.Controllers;

public class AccountController : Controller
{
    // Hardcoded demo admin account (local portal gate only)
    private const string AdminUsername = "admin";
    private const string AdminPassword = "admin123";

    [HttpGet]
    public IActionResult Login()
    {
        // If already logged in, go straight to Home
        if (!string.IsNullOrEmpty(HttpContext.Session.GetString("AdminUser")))
        {
            return RedirectToAction("Index", "Home");
        }

        return View(new LoginViewModel());
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Login(LoginViewModel model)
    {
        if (!ModelState.IsValid)
        {
            return View(model);
        }

        if (model.Username.Trim() == AdminUsername && model.Password == AdminPassword)
        {
            HttpContext.Session.SetString("AdminUser", AdminUsername);
            TempData["SuccessTitle"] = "Welcome back!";
            TempData["SuccessMessage"] = "Login successful! Welcome, Admin.";
            return RedirectToAction("Index", "Home");
        }

        ViewBag.ErrorMessage = "Invalid username or password.";
        model.Password = string.Empty;
        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Logout()
    {
        HttpContext.Session.Clear();
        TempData["InfoMessage"] = "You have been logged out.";
        return RedirectToAction("Login");
    }
}
