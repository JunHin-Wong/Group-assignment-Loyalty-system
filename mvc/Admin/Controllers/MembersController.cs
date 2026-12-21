using LoyaltySystem.Admin.Models;
using LoyaltySystem.Admin.Services;
using Microsoft.AspNetCore.Mvc;

namespace LoyaltySystem.Admin.Controllers;

// =============================================================================
// MembersController
// Handles all browser requests for the Admin Portal "Members" page (A1):
//   1. GET  /Members              -> Open the Members page with all members
//   2. GET  /Members/ListData     -> Return fresh member list as JSON (for Refresh / after Save)
//   3. GET  /Members/Details/{id} -> Return one member's details as JSON (for Detail & Edit popups)
//   4. POST /Members/Create       -> Validate and create a new member via the backend API
//   5. POST /Members/Edit         -> Validate and update an existing member via the backend API
// =============================================================================
public class MembersController : Controller
{
    private readonly MemberService _memberService;

    // Constructor: ASP.NET Core automatically gives us MemberService (registered in Program.cs).
    public MembersController(MemberService memberService)
    {
        _memberService = memberService;
    }

    // Helper method: Check if the admin has logged in (stored in Session by AccountController).
    private bool IsAdminLoggedIn()
    {
        string? adminName = HttpContext.Session.GetString("AdminUser");
        if (string.IsNullOrEmpty(adminName))
        {
            return false;
        }
        return true;
    }

    // =========================================================================
    // ACTION 1: GET /Members
    // Opens the Members page and loads the initial list of members.
    // =========================================================================
    [HttpGet]
    public async Task<IActionResult> Index(string? q, CancellationToken cancellationToken)
    {
        // Step 1: Check login session. If not logged in, send user back to the Login page.
        if (!IsAdminLoggedIn())
        {
            return RedirectToAction("Login", "Account");
        }

        // Step 2: Ask MemberService to fetch all members and KPI counts from the backend API.
        MembersPageViewModel viewModel = await _memberService.GetMembersPageAsync(q, cancellationToken);

        // Step 3: Send the ViewModel to Views/Members/Index.cshtml to display the page.
        return View(viewModel);
    }

    // =========================================================================
    // ACTION 2: GET /Members/ListData
    // Called by JavaScript (fetch) when clicking "Refresh" or after adding/editing a member.
    // =========================================================================
    [HttpGet]
    public async Task<IActionResult> ListData(CancellationToken cancellationToken)
    {
        // Step 1: Check login session. For AJAX/fetch requests, return 401 so JS redirects to Login.
        if (!IsAdminLoggedIn())
        {
            return Unauthorized(new { message = "Session expired. Please log in again." });
        }

        // Step 2: Fetch the latest list of members from the backend API.
        MembersPageViewModel viewModel = await _memberService.GetMembersPageAsync(null, cancellationToken);

        // Step 3: Return the data as JSON so members.js can redraw the table without reloading the page.
        return Json(viewModel);
    }

    // =========================================================================
    // ACTION 3: GET /Members/Details/{id}
    // Called by JavaScript when clicking the "Detail" or "Edit" button on a table row.
    // =========================================================================
    [HttpGet]
    public async Task<IActionResult> Details(int id, CancellationToken cancellationToken)
    {
        // Step 1: Check login session.
        if (!IsAdminLoggedIn())
        {
            return Unauthorized(new { message = "Session expired. Please log in again." });
        }

        // Step 2: Make sure the member ID is a valid positive number.
        if (id <= 0)
        {
            return BadRequest(new { success = false, message = "Invalid member ID." });
        }

        // Step 3: Ask MemberService to call GET /api/ManageMember/FindMemberById?id=...
        var lookupResult = await _memberService.GetMemberByIdAsync(id, cancellationToken);

        // Step 4: If the member was not found or the API failed, return 404 Not Found.
        if (lookupResult.Error != null || lookupResult.Member == null)
        {
            string errorMessage = lookupResult.Error ?? "Member not found.";
            return NotFound(new { success = false, message = errorMessage });
        }

        // Step 5: Return the member object as JSON so JS can fill the Detail or Edit popup.
        return Json(new
        {
            success = true,
            member = lookupResult.Member
        });
    }

    // =========================================================================
    // ACTION 4: POST /Members/Create
    // Called by JavaScript when the admin confirms "Yes, create member" in SweetAlert2.
    // =========================================================================
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(
        [FromForm] CreateMemberInput input,
        CancellationToken cancellationToken)
    {
        // Step 1: Check login session.
        if (!IsAdminLoggedIn())
        {
            return Unauthorized(new { message = "Session expired. Please log in again." });
        }

        // Step 2: Check server-side validation rules (from [Required], [EmailAddress], etc. in CreateMemberInput).
        if (!ModelState.IsValid)
        {
            Dictionary<string, string[]> validationErrors = GetValidationErrors();
            return BadRequest(new
            {
                success = false,
                message = "Please fix the highlighted validation errors.",
                errors = validationErrors
            });
        }

        // Step 3: Send the new member data to MemberService -> POST /api/ManageMember/CreateMember.
        MemberMutationResult saveResult = await _memberService.CreateMemberAsync(input, cancellationToken);

        // Step 4: If the backend API rejected the request (e.g. duplicate phone/email), return 400 error JSON.
        if (!saveResult.Success)
        {
            return BadRequest(new
            {
                success = false,
                message = saveResult.Message
            });
        }

        // Step 5: Return success JSON so JavaScript closes the modal, refreshes the table, and shows SweetAlert2!
        return Json(new
        {
            success = true,
            message = saveResult.Message,
            member = saveResult.Member
        });
    }

    // =========================================================================
    // ACTION 5: POST /Members/Edit
    // Called by JavaScript when the admin confirms "Yes, save changes" in SweetAlert2.
    // =========================================================================
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Edit(
        [FromForm] EditMemberInput input,
        CancellationToken cancellationToken)
    {
        // Step 1: Check login session.
        if (!IsAdminLoggedIn())
        {
            return Unauthorized(new { message = "Session expired. Please log in again." });
        }

        // Step 2: Extra rule for NewPassword — it is optional,
        //         but IF the admin typed something, it must be at least 6 characters.
        if (!string.IsNullOrWhiteSpace(input.NewPassword) && input.NewPassword.Length < 6)
        {
            ModelState.AddModelError("NewPassword", "New password must be at least 6 characters.");
        }

        // Step 3: Check all validation rules on EditMemberInput.
        if (!ModelState.IsValid)
        {
            Dictionary<string, string[]> validationErrors = GetValidationErrors();
            return BadRequest(new
            {
                success = false,
                message = "Please fix the highlighted validation errors.",
                errors = validationErrors
            });
        }

        // Step 4: Ask MemberService to fetch existing record, merge edits, and POST /api/ManageMember/EditMember.
        MemberMutationResult saveResult = await _memberService.EditMemberAsync(input, cancellationToken);

        // Step 5: If updating failed, return 400 with the error message.
        if (!saveResult.Success)
        {
            return BadRequest(new
            {
                success = false,
                message = saveResult.Message
            });
        }

        // Step 6: Return success JSON so JavaScript closes the modal, refreshes the table, and shows SweetAlert2!
        return Json(new
        {
            success = true,
            message = saveResult.Message,
            member = saveResult.Member
        });
    }

    // =========================================================================
    // HELPER: Collect field validation errors into a simple Dictionary for JavaScript
    // Example output: { "Name": ["Full name is required."], "Email": ["Enter a valid email address."] }
    // =========================================================================
    private Dictionary<string, string[]> GetValidationErrors()
    {
        Dictionary<string, string[]> errorDict = new Dictionary<string, string[]>();

        foreach (var entry in ModelState)
        {
            string fieldName = entry.Key;
            var fieldErrors = entry.Value.Errors;

            if (fieldErrors.Count > 0)
            {
                List<string> messageList = new List<string>();
                foreach (var err in fieldErrors)
                {
                    if (string.IsNullOrWhiteSpace(err.ErrorMessage))
                    {
                        messageList.Add("Invalid value.");
                    }
                    else
                    {
                        messageList.Add(err.ErrorMessage);
                    }
                }
                errorDict[fieldName] = messageList.ToArray();
            }
        }

        return errorDict;
    }
}
