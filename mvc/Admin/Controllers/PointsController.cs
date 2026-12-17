using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.Admin.Controllers;

public class PointsController : Controller
{
    [HttpGet]
    public IActionResult Index()
    {
        if (string.IsNullOrEmpty(HttpContext.Session.GetString("AdminUser")))
        {
            return RedirectToAction("Login", "Account");
        }

        return View();
    }
}
