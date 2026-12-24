using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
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
        PropertyNameCaseInsensitive = true,
        NumberHandling = JsonNumberHandling.AllowReadingFromString
    };

    private readonly HttpClient _httpClient;

    public LoyaltyApiService(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    /// <summary>
    /// Logs in a customer using Email or Phone Number + Password via POST /api/MemberLogin/CheckEmailPassword.
    /// If a phone number is entered, resolves the email first via GetMemberDetails / FindMemberByPhone.
    /// </summary>
    public async Task<(bool Success, MemberProfile? Member, string ErrorMessage)> LoginAsync(
        string emailOrPhone,
        string password)
    {
        try
        {
            string identifier = emailOrPhone.Trim();
            string resolvedEmail = identifier;

            if (!identifier.Contains('@'))
            {
                MemberProfile? foundMember = await GetMemberDetailsAsync(identifier)
                                             ?? await FindMemberByPhoneAsync(identifier);

                if (foundMember == null || string.IsNullOrWhiteSpace(foundMember.Email))
                {
                    return (false, null, "Account not found. Please check your email or phone number.");
                }

                resolvedEmail = foundMember.Email.Trim();
            }

            var loginPayload = new
            {
                Email = resolvedEmail,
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

    private async Task<MemberProfile?> FindMemberByPhoneAsync(string phoneNumber)
    {
        try
        {
            var payload = new { PhoneNumber = phoneNumber };
            HttpResponseMessage response = await _httpClient.PostAsJsonAsync(
                "/api/ManageMember/FindMemberByPhone",
                payload);

            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            return await response.Content.ReadFromJsonAsync<MemberProfile>(JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// W2: Fetch latest member profile & points via POST /api/MemberDetails/GetMemberDetails.
    /// </summary>
    public async Task<MemberProfile?> GetMemberDetailsAsync(string phoneNumber)
    {
        try
        {
            var payload = new { PhoneNumber = phoneNumber };
            HttpResponseMessage response = await _httpClient.PostAsJsonAsync(
                "/api/MemberDetails/GetMemberDetails",
                payload);

            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            return await response.Content.ReadFromJsonAsync<MemberProfile>(JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// W2: Fetch customer transaction history via POST /api/History/GetAllRecordByPhoneNumber.
    /// </summary>
    public async Task<List<HistoryRecord>> GetHistoryByPhoneAsync(string phoneNumber)
    {
        try
        {
            var payload = new { PhoneNumber = phoneNumber };
            HttpResponseMessage response = await _httpClient.PostAsJsonAsync(
                "/api/History/GetAllRecordByPhoneNumber",
                payload);

            if (!response.IsSuccessStatusCode)
            {
                return new List<HistoryRecord>();
            }

            List<HistoryRecord>? records = await response.Content.ReadFromJsonAsync<List<HistoryRecord>>(JsonOptions);
            return records ?? new List<HistoryRecord>();
        }
        catch
        {
            return new List<HistoryRecord>();
        }
    }

    /// <summary>
    /// W3: Fetch available rewards via GET /api/MemberReward/GetRewards.
    /// </summary>
    public async Task<List<RewardItem>> GetRewardsAsync()
    {
        try
        {
            HttpResponseMessage response = await _httpClient.GetAsync("/api/MemberReward/GetRewards");
            if (!response.IsSuccessStatusCode)
            {
                return new List<RewardItem>();
            }

            List<RewardItem>? rewards = await response.Content.ReadFromJsonAsync<List<RewardItem>>(JsonOptions);
            return rewards ?? new List<RewardItem>();
        }
        catch
        {
            return new List<RewardItem>();
        }
    }

    /// <summary>
    /// Fetch customer's active vouchers via POST /api/MemberVoucher/GetVoucherByPhone.
    /// </summary>
    public async Task<List<VoucherItem>> GetVouchersByPhoneAsync(string phoneNumber)
    {
        try
        {
            var payload = new { PhoneNumber = phoneNumber };
            HttpResponseMessage response = await _httpClient.PostAsJsonAsync(
                "/api/MemberVoucher/GetVoucherByPhone",
                payload);

            if (!response.IsSuccessStatusCode)
            {
                return new List<VoucherItem>();
            }

            List<VoucherItem>? vouchers = await response.Content.ReadFromJsonAsync<List<VoucherItem>>(JsonOptions);
            return vouchers ?? new List<VoucherItem>();
        }
        catch
        {
            return new List<VoucherItem>();
        }
    }

    /// <summary>
    /// Fetch active menu items (browse-only) via GET /api/MemberMenu/GetMenuStatusActive.
    /// </summary>
    public async Task<List<MenuItem>> GetActiveMenuAsync()
    {
        try
        {
            HttpResponseMessage response = await _httpClient.GetAsync("/api/MemberMenu/GetMenuStatusActive");
            if (!response.IsSuccessStatusCode)
            {
                return new List<MenuItem>();
            }

            List<MenuItem>? menu = await response.Content.ReadFromJsonAsync<List<MenuItem>>(JsonOptions);
            return menu ?? new List<MenuItem>();
        }
        catch
        {
            return new List<MenuItem>();
        }
    }

    /// <summary>
    /// W4*: Update customer profile via POST /api/MemberAccount/MemberEditProfile.
    /// Note: Swagger expects field name "UserName" (not "Name") and "Birthday".
    /// </summary>
    public async Task<(bool Success, string ErrorMessage)> EditProfileAsync(
        string phoneNumber,
        string userName,
        string email,
        string birthday,
        string? imageByte)
    {
        try
        {
            var payload = new
            {
                PhoneNumber = phoneNumber.Trim(),
                UserName = userName.Trim(),
                Email = email.Trim(),
                Birthday = birthday.Trim(),
                ImageByte = imageByte ?? string.Empty
            };

            HttpResponseMessage response = await _httpClient.PostAsJsonAsync(
                "/api/MemberAccount/MemberEditProfile",
                payload);

            if (!response.IsSuccessStatusCode)
            {
                string rawError = (await response.Content.ReadAsStringAsync()).Trim();
                return (false, string.IsNullOrWhiteSpace(rawError)
                    ? "Could not update your profile. Please try again."
                    : rawError);
            }

            return (true, string.Empty);
        }
        catch (HttpRequestException)
        {
            return (false, "Unable to connect to the server. Please check your internet connection.");
        }
        catch (Exception ex)
        {
            return (false, $"Profile update error: {ex.Message}");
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
