using System.Net.Http.Json;
using System.Text.Json;
using LoyaltySystem.User.Models;

namespace LoyaltySystem.User.Services;

/// <summary>
/// Simple API client for calling the shared Restaurant Loyalty backend.
/// The Authorization Bearer header is attached automatically by JwtAuthHandler.
/// </summary>
public class LoyaltyApiService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly HttpClient _httpClient;

    public LoyaltyApiService(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    /// <summary>
    /// Logs in a customer using Email + Password via POST /api/MemberLogin/CheckEmailPassword.
    /// </summary>
    public async Task<(bool Success, MemberProfile? Member, string ErrorMessage)> LoginAsync(
        string email,
        string password)
    {
        try
        {
            var loginPayload = new
            {
                Email = email.Trim(),
                Password = password
            };

            HttpResponseMessage loginResponse = await _httpClient.PostAsJsonAsync(
                "/api/MemberLogin/CheckEmailPassword",
                loginPayload);

            if (!loginResponse.IsSuccessStatusCode)
            {
                string rawError = (await loginResponse.Content.ReadAsStringAsync()).Trim();
                return (false, null, FormatErrorMessage(rawError));
            }

            MemberProfile? member = await loginResponse.Content.ReadFromJsonAsync<MemberProfile>(JsonOptions);
            if (member == null)
            {
                return (false, null, "Login succeeded but member profile could not be read.");
            }

            return (true, member, string.Empty);
        }
        catch (HttpRequestException)
        {
            return (false, null, "Unable to connect to the server. Please check your internet connection.");
        }
        catch (Exception ex)
        {
            return (false, null, $"Login error: {ex.Message}");
        }
    }

    private static string FormatErrorMessage(string rawError)
    {
        if (rawError.Contains("Incorrect Password", StringComparison.OrdinalIgnoreCase))
        {
            return "Incorrect password. Please try again.";
        }

        if (rawError.Contains("No Member Found", StringComparison.OrdinalIgnoreCase) ||
            rawError.Contains("Member Not Found", StringComparison.OrdinalIgnoreCase))
        {
            return "Account not found. Please check your email address.";
        }

        return string.IsNullOrWhiteSpace(rawError)
            ? "Invalid email or password."
            : rawError;
    }
}
