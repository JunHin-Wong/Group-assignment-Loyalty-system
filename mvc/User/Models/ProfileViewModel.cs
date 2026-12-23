using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace LoyaltySystem.User.Models;

/// <summary>
/// ViewModel for the Customer Profile & Edit Profile page (W4*).
/// </summary>
public class ProfileViewModel
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, ErrorMessage = "Full name cannot be longer than 100 characters.")]
    [Display(Name = "Full Name")]
    public string UserName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email address is required.")]
    [EmailAddress(ErrorMessage = "Please enter a valid email address.")]
    [Display(Name = "Email Address")]
    public string Email { get; set; } = string.Empty;

    [Display(Name = "Phone Number")]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "Date of birth is required.")]
    [Display(Name = "Date of Birth")]
    public string Birthday { get; set; } = string.Empty;

    // Optional uploaded photo file (JPG or PNG, max 2 MB)
    [Display(Name = "Profile Photo")]
    public IFormFile? PhotoFile { get; set; }

    // Stores existing photo Base64/URL so we can preview or keep it when saving
    public string? CurrentPhotoSrc { get; set; }
    public string? ExistingImageByte { get; set; }
    public bool RemovePhoto { get; set; }

    // Display-only member summary for the left sidebar card
    public string Tier { get; set; } = "Member";
    public int Points { get; set; } = 0;
    public string AccountStatus { get; set; } = "Active";
    public string? InfoBannerText { get; set; }

    /// <summary>
    /// Returns up to 2 uppercase initials (e.g. "G2 kenji" -> "GK") when no photo is set.
    /// </summary>
    public string GetInitials()
    {
        if (string.IsNullOrWhiteSpace(UserName))
        {
            return "C";
        }

        string[] parts = UserName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length >= 2)
        {
            return $"{char.ToUpper(parts[0][0])}{char.ToUpper(parts[1][0])}";
        }

        string single = parts[0];
        return single.Length >= 2
            ? single.Substring(0, 2).ToUpper()
            : single.ToUpper();
    }
}
