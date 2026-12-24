using System.ComponentModel.DataAnnotations;

namespace LoyaltySystem.User.Models;

public class LoginViewModel
{
    [Required(ErrorMessage = "Please enter your email address or phone number.")]
    [Display(Name = "Email or Phone Number")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Please enter your password.")]
    [DataType(DataType.Password)]
    public string Password { get; set; } = string.Empty;
}
