using System.Text;
using System.Text.Json;
using LoyaltySystem.Admin.Models;

namespace LoyaltySystem.Admin.Services;

// This service talks to the backend REST API for all Member actions (Get All, Find By Id, Create, Edit).
// JwtAuthHandler automatically attaches the Bearer JWT token to every request sent by "LoyaltyApi".
public class MemberService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<MemberService> _logger;

    // Allow reading JSON even if uppercase/lowercase field names differ slightly.
    private readonly JsonSerializerOptions _jsonOptions = new JsonSerializerOptions
    {
        PropertyNameCaseInsensitive = true
    };

    public MemberService(IHttpClientFactory httpClientFactory, ILogger<MemberService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    // =========================================================================
    // 1. GET ALL MEMBERS (for the Members page table and summary cards)
    // =========================================================================
    public async Task<MembersPageViewModel> GetMembersPageAsync(
        string? initialSearch = null,
        CancellationToken cancellationToken = default)
    {
        // Step 1: Prepare an empty ViewModel with the current time.
        MembersPageViewModel viewModel = new MembersPageViewModel();
        viewModel.LastUpdated = DateTime.Now;
        if (initialSearch != null)
        {
            viewModel.InitialSearch = initialSearch.Trim();
        }

        try
        {
            // Step 2: Call GET /api/ManageMember/GetAllMember using the shared LoyaltyApi client.
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            HttpResponseMessage response = await client.GetAsync("/api/ManageMember/GetAllMember", cancellationToken);

            // Step 3: If the API returned an error status code, show a friendly message.
            if (!response.IsSuccessStatusCode)
            {
                string errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
                string cleanError = GetFriendlyErrorText(errorBody);

                viewModel.HasError = true;
                if (string.IsNullOrWhiteSpace(cleanError))
                {
                    viewModel.ErrorMessage = "Unable to load members (HTTP " + (int)response.StatusCode + ").";
                }
                else
                {
                    viewModel.ErrorMessage = "Unable to load members (HTTP " + (int)response.StatusCode + "): " + cleanError;
                }

                _logger.LogWarning("GetAllMember failed with HTTP {StatusCode}", (int)response.StatusCode);
                return viewModel;
            }

            // Step 4: Read the JSON text from the API and turn it into a C# list.
            string responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
            List<MemberApiDto> apiMembers = new List<MemberApiDto>();

            if (!string.IsNullOrWhiteSpace(responseBody))
            {
                List<MemberApiDto>? parsedList = JsonSerializer.Deserialize<List<MemberApiDto>>(responseBody, _jsonOptions);
                if (parsedList != null)
                {
                    apiMembers = parsedList;
                }
            }

            // Step 5: Sort the list so the newest registered member appears at the top.
            List<MemberApiDto> sortedMembers = apiMembers
                .OrderByDescending(m => m.RegisterTime ?? DateTime.MinValue)
                .ThenByDescending(m => m.Id)
                .ToList();

            // Step 6: Convert each API member to a safe display item and count Active vs Deactive.
            List<MemberListItemDto> safeMemberList = new List<MemberListItemDto>();
            int activeCount = 0;
            int deactiveCount = 0;
            int otherCount = 0;

            foreach (MemberApiDto apiMember in sortedMembers)
            {
                MemberListItemDto safeItem = MemberListItemDto.FromApi(apiMember);
                safeMemberList.Add(safeItem);

                if (string.Equals(safeItem.AccountStatus, "Active", StringComparison.OrdinalIgnoreCase))
                {
                    activeCount++;
                }
                else if (string.Equals(safeItem.AccountStatus, "Deactive", StringComparison.OrdinalIgnoreCase))
                {
                    deactiveCount++;
                }
                else
                {
                    otherCount++;
                }
            }

            // Step 7: Calculate Active and Deactive percentages for the KPI cards.
            int totalCount = safeMemberList.Count;
            double activePercent = 0;
            double deactivePercent = 0;

            if (totalCount > 0)
            {
                activePercent = Math.Round((double)activeCount / totalCount * 100.0, 1);
                deactivePercent = Math.Round((double)deactiveCount / totalCount * 100.0, 1);
            }

            // Step 8: Fill the ViewModel and return it to the controller.
            viewModel.Members = safeMemberList;
            viewModel.TotalMembers = totalCount;
            viewModel.ActiveCount = activeCount;
            viewModel.DeactiveCount = deactiveCount;
            viewModel.OtherStatusCount = otherCount;
            viewModel.ActivePercentage = activePercent;
            viewModel.DeactivePercentage = deactivePercent;

            return viewModel;
        }
        catch (InvalidOperationException ex)
        {
            // Usually happens when API credentials in appsettings.Local.json are missing.
            _logger.LogError(ex, "API config or JWT token error while loading members.");
            viewModel.HasError = true;
            viewModel.ErrorMessage = ex.Message;
            return viewModel;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error while loading members.");
            viewModel.HasError = true;
            viewModel.ErrorMessage = "Failed to connect to the API. Please check your internet connection.";
            return viewModel;
        }
    }

    // =========================================================================
    // 2. GET ONE MEMBER BY ID (for the Detail popup and Edit modal)
    // =========================================================================
    public async Task<(MemberListItemDto? Member, string? Error)> GetMemberByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        // Step 1: Fetch the full member record from the API.
        var result = await FetchRawMemberByIdAsync(id, cancellationToken);

        // Step 2: If there was an error or nothing was found, return the error message.
        if (result.Error != null || result.Member == null)
        {
            string message = result.Error ?? "Member not found.";
            return (null, message);
        }

        // Step 3: Convert to safe display object (without password) and return it.
        MemberListItemDto safeMember = MemberListItemDto.FromApi(result.Member);
        return (safeMember, null);
    }

    // =========================================================================
    // 3. CREATE A NEW MEMBER (POST /api/ManageMember/CreateMember)
    // =========================================================================
    public async Task<MemberMutationResult> CreateMemberAsync(
        CreateMemberInput input,
        CancellationToken cancellationToken = default)
    {
        MemberMutationResult result = new MemberMutationResult();

        try
        {
            // Step 1: Build the request object matching Swagger's "NewMember" schema.
            CreateMemberApiRequest newMemberRequest = new CreateMemberApiRequest();
            newMemberRequest.Id = 0;
            newMemberRequest.Name = input.Name.Trim();
            newMemberRequest.Email = input.Email.Trim();
            newMemberRequest.PhoneNumber = input.PhoneNumber.Trim();
            newMemberRequest.BirthDate = CleanOptionalText(input.BirthDate);
            newMemberRequest.ReferralBy = CleanOptionalText(input.ReferralBy);
            newMemberRequest.Password = input.Password;
            newMemberRequest.AccountStatus = CleanStatus(input.AccountStatus);
            newMemberRequest.Image = "";
            newMemberRequest.ImageByte = "";
            newMemberRequest.EmailSubcribe = "Yes";
            newMemberRequest.NotificationStatus = "On";
            newMemberRequest.DeviceId = "";

            if (string.IsNullOrWhiteSpace(input.Tier))
            {
                newMemberRequest.Tier = "Bronze";
            }
            else
            {
                newMemberRequest.Tier = input.Tier.Trim();
            }

            // Step 2: Convert the object to JSON text and POST it to the API.
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            string jsonBody = JsonSerializer.Serialize(newMemberRequest, _jsonOptions);
            StringContent httpContent = new StringContent(jsonBody, Encoding.UTF8, "application/json");
            HttpResponseMessage response = await client.PostAsync("/api/ManageMember/CreateMember", httpContent, cancellationToken);

            // Step 3: Read the API response text.
            string responseBody = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();

            // Step 4: Check if the HTTP status failed (e.g., 400 or 500).
            if (!response.IsSuccessStatusCode)
            {
                string errorText = GetFriendlyErrorText(responseBody);
                _logger.LogWarning("CreateMember failed (HTTP {StatusCode}): {Error}", (int)response.StatusCode, errorText);

                result.Success = false;
                if (string.IsNullOrWhiteSpace(errorText))
                {
                    result.Message = "Unable to create member (HTTP " + (int)response.StatusCode + ").";
                }
                else
                {
                    result.Message = errorText;
                }
                return result;
            }

            // Step 5: Some endpoints return HTTP 200 with an error string (like "Phone already exists").
            string? textError = CheckIfResponseTextIsError(responseBody);
            if (textError != null)
            {
                result.Success = false;
                result.Message = textError;
                return result;
            }

            // Step 6: Success! Try to parse the created member and return a success result.
            MemberApiDto? createdApiMember = TryParseSingleMember(responseBody);
            result.Success = true;
            result.Message = newMemberRequest.Name + " has been added to the loyalty system.";
            if (createdApiMember != null)
            {
                result.Member = MemberListItemDto.FromApi(createdApiMember);
            }

            return result;
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "Auth or config error creating member.");
            result.Success = false;
            result.Message = ex.Message;
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error creating member.");
            result.Success = false;
            result.Message = "Failed to connect to the API while creating the member. Please try again.";
            return result;
        }
    }

    // =========================================================================
    // 4. EDIT AN EXISTING MEMBER (FindMemberById -> POST /api/ManageMember/EditMember)
    // =========================================================================
    public async Task<MemberMutationResult> EditMemberAsync(
        EditMemberInput input,
        CancellationToken cancellationToken = default)
    {
        MemberMutationResult result = new MemberMutationResult();

        try
        {
            // Step 1: Load the existing member from the API first.
            // Why? So we do not accidentally overwrite fields not shown on the form (like UserId, ReferralCode, or Password).
            var existingLookup = await FetchRawMemberByIdAsync(input.Id, cancellationToken);
            if (existingLookup.Error != null || existingLookup.Member == null)
            {
                result.Success = false;
                result.Message = existingLookup.Error ?? "Could not find the member record to update.";
                return result;
            }

            MemberApiDto existingMember = existingLookup.Member;

            // Step 2: Build the EditMember request by merging the new form inputs with the existing data.
            EditMemberApiRequest editRequest = new EditMemberApiRequest();
            editRequest.Id = existingMember.Id;
            editRequest.UserId = existingMember.UserId ?? "";
            editRequest.Name = input.Name.Trim();
            editRequest.Email = input.Email.Trim();
            editRequest.PhoneNumber = input.PhoneNumber.Trim();
            editRequest.BirthDate = CleanOptionalText(input.BirthDate);
            editRequest.ReferralCode = existingMember.ReferralCode ?? "";
            editRequest.ReferralBy = existingMember.ReferralBy ?? "";
            editRequest.AccountStatus = CleanStatus(input.AccountStatus);
            editRequest.Image = existingMember.Image ?? "";
            editRequest.ImageByte = existingMember.ImageByte ?? "";
            editRequest.FirstLogin = existingMember.FirstLogin ?? "";
            editRequest.EmailSubcribe = existingMember.EmailSubcribe ?? "";
            editRequest.NotificationStatus = existingMember.NotificationStatus ?? "";
            editRequest.RegisterTime = existingMember.RegisterTime ?? DateTime.Now;
            editRequest.DeviceId = existingMember.DeviceId ?? "";

            // Only change the password if the admin actually typed a new password.
            if (!string.IsNullOrWhiteSpace(input.NewPassword))
            {
                editRequest.Password = input.NewPassword;
            }
            else
            {
                editRequest.Password = existingMember.Password ?? "";
            }

            // Only change the tier if a tier was chosen.
            if (!string.IsNullOrWhiteSpace(input.Tier))
            {
                editRequest.Tier = input.Tier.Trim();
            }
            else
            {
                editRequest.Tier = existingMember.Tier ?? "";
            }

            // Step 3: Convert to JSON and POST to /api/ManageMember/EditMember.
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            string jsonBody = JsonSerializer.Serialize(editRequest, _jsonOptions);
            StringContent httpContent = new StringContent(jsonBody, Encoding.UTF8, "application/json");
            HttpResponseMessage response = await client.PostAsync("/api/ManageMember/EditMember", httpContent, cancellationToken);

            // Step 4: Read the response and check for HTTP or API text errors.
            string responseBody = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();
            if (!response.IsSuccessStatusCode)
            {
                string errorText = GetFriendlyErrorText(responseBody);
                _logger.LogWarning("EditMember failed (HTTP {StatusCode}): {Error}", (int)response.StatusCode, errorText);

                result.Success = false;
                if (string.IsNullOrWhiteSpace(errorText))
                {
                    result.Message = "Unable to update member (HTTP " + (int)response.StatusCode + ").";
                }
                else
                {
                    result.Message = errorText;
                }
                return result;
            }

            string? textError = CheckIfResponseTextIsError(responseBody);
            if (textError != null)
            {
                result.Success = false;
                result.Message = textError;
                return result;
            }

            // Step 5: Success! Return the updated member and message.
            MemberApiDto? updatedApiMember = TryParseSingleMember(responseBody);
            result.Success = true;
            result.Message = "Changes saved for " + editRequest.Name + ".";
            if (updatedApiMember != null)
            {
                result.Member = MemberListItemDto.FromApi(updatedApiMember);
            }

            return result;
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "Auth or config error editing member {MemberId}.", input.Id);
            result.Success = false;
            result.Message = ex.Message;
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error editing member {MemberId}.", input.Id);
            result.Success = false;
            result.Message = "Failed to connect to the API while saving changes. Please try again.";
            return result;
        }
    }

    // =========================================================================
    // HELPER METHODS (used internally by this service)
    // =========================================================================

    // Fetch one full MemberApiDto from GET /api/ManageMember/FindMemberById?id=...
    private async Task<(MemberApiDto? Member, string? Error)> FetchRawMemberByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        try
        {
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            string url = "/api/ManageMember/FindMemberById?id=" + id;
            HttpResponseMessage response = await client.GetAsync(url, cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                string errBody = await response.Content.ReadAsStringAsync(cancellationToken);
                string cleanErr = GetFriendlyErrorText(errBody);
                if (string.IsNullOrWhiteSpace(cleanErr))
                {
                    cleanErr = "Unable to load member details (HTTP " + (int)response.StatusCode + ").";
                }
                return (null, cleanErr);
            }

            string responseBody = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();
            if (string.IsNullOrWhiteSpace(responseBody) || responseBody.Equals("null", StringComparison.OrdinalIgnoreCase))
            {
                return (null, "Member record was not found.");
            }

            MemberApiDto? member = TryParseSingleMember(responseBody);
            if (member == null || member.Id <= 0)
            {
                return (null, "Member record was not found.");
            }

            return (member, null);
        }
        catch (InvalidOperationException ex)
        {
            return (null, ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error fetching member {MemberId}.", id);
            return (null, "Failed to reach the API for member details. Please try again.");
        }
    }

    private string CleanOptionalText(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return "";
        }
        return value.Trim();
    }

    private string CleanStatus(string? status)
    {
        if (status != null && status.Trim().Equals("Deactive", StringComparison.OrdinalIgnoreCase))
        {
            return "Deactive";
        }
        return "Active";
    }

    private MemberApiDto? TryParseSingleMember(string responseBody)
    {
        if (string.IsNullOrWhiteSpace(responseBody) || !responseBody.StartsWith("{"))
        {
            return null;
        }

        try
        {
            return JsonSerializer.Deserialize<MemberApiDto>(responseBody, _jsonOptions);
        }
        catch
        {
            return null;
        }
    }

    // Check if an HTTP 200 text response actually contains an error message from the backend.
    private string? CheckIfResponseTextIsError(string responseBody)
    {
        if (string.IsNullOrWhiteSpace(responseBody))
        {
            return null;
        }

        // JSON objects or arrays are normal success data.
        if (responseBody.StartsWith("{") || responseBody.StartsWith("["))
        {
            return null;
        }

        string cleanText = GetFriendlyErrorText(responseBody);
        string lowerText = cleanText.ToLower();

        if (lowerText.Contains("already") || lowerText.Contains("exist") ||
            lowerText.Contains("fail") || lowerText.Contains("error") ||
            lowerText.Contains("invalid") || lowerText.Contains("not found"))
        {
            return cleanText;
        }

        return null;
    }

    // Extract a clean readable string if the API sent back a JSON error or quoted string.
    private string GetFriendlyErrorText(string rawBody)
    {
        if (string.IsNullOrWhiteSpace(rawBody))
        {
            return "";
        }

        // Case 1: API returned a quoted string like "Phone already exists"
        if (rawBody.StartsWith("\"") && rawBody.EndsWith("\""))
        {
            return rawBody.Trim('"');
        }

        // Case 2: API returned a JSON object like { "message": "..." }
        if (rawBody.StartsWith("{"))
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(rawBody);
                string[] possibleKeys = new string[] { "message", "error", "title", "detail" };

                foreach (string key in possibleKeys)
                {
                    foreach (JsonProperty prop in doc.RootElement.EnumerateObject())
                    {
                        if (prop.Name.Equals(key, StringComparison.OrdinalIgnoreCase) &&
                            prop.Value.ValueKind == JsonValueKind.String)
                        {
                            string? value = prop.Value.GetString();
                            if (!string.IsNullOrWhiteSpace(value))
                            {
                                return value;
                            }
                        }
                    }
                }
            }
            catch
            {
                // If parsing fails, fall back to plain text below.
            }
        }

        if (rawBody.Length > 240)
        {
            return rawBody.Substring(0, 240) + "...";
        }

        return rawBody;
    }
}
