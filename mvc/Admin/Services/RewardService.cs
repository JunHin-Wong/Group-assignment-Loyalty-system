using System.Text;
using System.Text.Json;
using LoyaltySystem.Admin.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;

namespace LoyaltySystem.Admin.Services;

// =============================================================================
// RewardService
// Talks to the shared backend REST API for Vouchers (A3) and Rewards (A4*):
//   - GET  /api/MemberVoucher/GetAllVoucher
//   - POST /api/ManageRewards/GetVoucher?id=...
//   - POST /api/ManageRewards/CreateVoucher
//   - POST /api/ManageRewards/EditVoucher
//   - GET  /api/ManageRewards/GetAllRewards
//   - POST /api/ManageRewards/GetReward?id=...
//   - POST /api/ManageRewards/CreateReward
//   - POST /api/ManageRewards/EditReward
//   - POST /api/ManageRewards/DeleteReward?id=...
// JwtAuthHandler attaches the Bearer JWT token automatically to "LoyaltyApi".
// =============================================================================
public class RewardService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IOptionsMonitor<ApiSettings> _apiSettings;
    private readonly ILogger<RewardService> _logger;

    private readonly JsonSerializerOptions _jsonOptions = new JsonSerializerOptions
    {
        PropertyNameCaseInsensitive = true
    };

    public RewardService(
        IHttpClientFactory httpClientFactory,
        IOptionsMonitor<ApiSettings> apiSettings,
        ILogger<RewardService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _apiSettings = apiSettings;
        _logger = logger;
    }

    // =========================================================================
    // 1. LOAD VOUCHERS & REWARDS FOR THE PAGE
    // =========================================================================
    public async Task<RewardsPageViewModel> GetRewardsPageAsync(
        string? activeTab = "vouchers",
        CancellationToken cancellationToken = default)
    {
        // Step 1: Prepare an empty ViewModel with the selected tab and current time.
        RewardsPageViewModel viewModel = new RewardsPageViewModel();
        viewModel.LastUpdated = DateTime.Now;

        if (string.Equals(activeTab, "rewards", StringComparison.OrdinalIgnoreCase))
        {
            viewModel.ActiveTab = "rewards";
        }
        else
        {
            viewModel.ActiveTab = "vouchers";
        }

        string apiBaseUrl = _apiSettings.CurrentValue.BaseUrl;
        if (string.IsNullOrWhiteSpace(apiBaseUrl))
        {
            apiBaseUrl = "https://xcodeappapi.xcode.com.my";
        }

        try
        {
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");

            // Step 2: Fetch vouchers (A3) and rewards (A4*) from the backend API.
            HttpResponseMessage voucherResponse = await client.GetAsync("/api/MemberVoucher/GetAllVoucher", cancellationToken);
            HttpResponseMessage rewardResponse = await client.GetAsync("/api/ManageRewards/GetAllRewards", cancellationToken);

            if (!voucherResponse.IsSuccessStatusCode && !rewardResponse.IsSuccessStatusCode)
            {
                viewModel.HasError = true;
                viewModel.ErrorMessage = "Unable to load vouchers and rewards (HTTP " + (int)voucherResponse.StatusCode + ").";
                return viewModel;
            }

            // Step 3: Parse vouchers list and sort newest first (by Id descending).
            List<VoucherItem> voucherItems = new List<VoucherItem>();
            if (voucherResponse.IsSuccessStatusCode)
            {
                string voucherJson = await voucherResponse.Content.ReadAsStringAsync(cancellationToken);
                List<RewardApiDto> rawVouchers = ParseApiList(voucherJson);

                rawVouchers = rawVouchers.OrderByDescending(v => v.Id).ToList();

                foreach (RewardApiDto apiVoucher in rawVouchers)
                {
                    VoucherItem item = VoucherItem.FromApi(apiVoucher);
                    voucherItems.Add(item);

                    if (!item.IsExpired)
                    {
                        viewModel.ActiveVouchers++;
                    }
                }
            }
            else
            {
                viewModel.HasError = true;
                viewModel.ErrorMessage = "Unable to load vouchers (HTTP " + (int)voucherResponse.StatusCode + ").";
            }

            // Step 4: Parse rewards list.
            // Note: GetAllRewards returns BOTH Rewards and Vouchers, so we keep only Type == "Reward".
            List<RewardItem> rewardItems = new List<RewardItem>();
            if (rewardResponse.IsSuccessStatusCode)
            {
                string rewardJson = await rewardResponse.Content.ReadAsStringAsync(cancellationToken);
                List<RewardApiDto> rawRewards = ParseApiList(rewardJson);

                rawRewards = rawRewards.OrderByDescending(r => r.Id).ToList();

                foreach (RewardApiDto apiReward in rawRewards)
                {
                    bool isRewardType = string.Equals(apiReward.Type?.Trim(), "Reward", StringComparison.OrdinalIgnoreCase);
                    bool hasRewardPrefix = string.IsNullOrWhiteSpace(apiReward.Type) &&
                                           (apiReward.RewardId?.StartsWith("Reward", StringComparison.OrdinalIgnoreCase) ?? false);

                    if (isRewardType || hasRewardPrefix)
                    {
                        RewardItem item = RewardItem.FromApi(apiReward, apiBaseUrl);
                        rewardItems.Add(item);

                        if (!item.IsExpired)
                        {
                            viewModel.ActiveRewards++;
                        }
                    }
                }
            }
            else if (!viewModel.HasError)
            {
                viewModel.HasError = true;
                viewModel.ErrorMessage = "Unable to load rewards (HTTP " + (int)rewardResponse.StatusCode + ").";
            }

            // Step 5: Fill summary counts and lists on the ViewModel.
            viewModel.Vouchers = voucherItems;
            viewModel.Rewards = rewardItems;
            viewModel.TotalVouchers = voucherItems.Count;
            viewModel.ExpiredVouchers = viewModel.TotalVouchers - viewModel.ActiveVouchers;
            viewModel.TotalRewards = rewardItems.Count;
            viewModel.ExpiredRewards = viewModel.TotalRewards - viewModel.ActiveRewards;

            return viewModel;
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "API config or JWT token error while loading vouchers and rewards.");
            viewModel.HasError = true;
            viewModel.ErrorMessage = ex.Message;
            return viewModel;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error while loading vouchers and rewards.");
            viewModel.HasError = true;
            viewModel.ErrorMessage = "Failed to connect to the API. Please check your internet connection.";
            return viewModel;
        }
    }

    // =========================================================================
    // 2. CREATE VOUCHER (POST /api/ManageRewards/CreateVoucher)
    // =========================================================================
    public async Task<RewardActionResult> CreateVoucherAsync(
        VoucherFormInput input,
        CancellationToken cancellationToken = default)
    {
        RewardActionResult result = new RewardActionResult();

        try
        {
            // Step 1: Build the JSON body matching Swagger's "createReward" schema.
            // Note: Swagger's createReward does not have DiscountAmount, so we store discount in SubTitle & ShortTitle.
            string cleanStatus = CleanStatus(input.Status);
            DateTime resolvedExpiry = ResolveExpireDateForStatus(input.ExpireDate, cleanStatus);

            CreateRewardApiRequest requestBody = new CreateRewardApiRequest();
            requestBody.Name = input.Name.Trim();
            requestBody.Title = input.Name.Trim();
            requestBody.SubTitle = input.Discount.Trim();
            requestBody.ShortTitle = input.Discount.Trim();
            requestBody.Description = input.Description.Trim();
            requestBody.DescriptionIOS = input.Description.Trim();
            requestBody.Point = 0;
            requestBody.Status = cleanStatus;
            requestBody.Category = "Voucher";
            requestBody.Image = "";
            requestBody.ImageByte = "";
            requestBody.TnC = "";
            requestBody.CreateDate = DateTime.Now;
            requestBody.ExpireDate = resolvedExpiry;

            // Step 2: Send POST /api/ManageRewards/CreateVoucher.
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            string json = JsonSerializer.Serialize(requestBody, _jsonOptions);
            StringContent content = new StringContent(json, Encoding.UTF8, "application/json");
            HttpResponseMessage response = await client.PostAsync("/api/ManageRewards/CreateVoucher", content, cancellationToken);

            string responseText = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();
            if (!response.IsSuccessStatusCode)
            {
                result.Success = false;
                result.Message = BuildErrorMessage("Unable to add voucher", (int)response.StatusCode, responseText);
                return result;
            }

            result.Success = true;
            result.Message = "Voucher \"" + requestBody.Name + "\" has been added.";
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating voucher.");
            result.Success = false;
            result.Message = "Failed to connect to the API while adding the voucher.";
            return result;
        }
    }

    // =========================================================================
    // 3. EDIT VOUCHER (POST /api/ManageRewards/GetVoucher -> EditVoucher)
    // =========================================================================
    public async Task<RewardActionResult> EditVoucherAsync(
        VoucherFormInput input,
        CancellationToken cancellationToken = default)
    {
        RewardActionResult result = new RewardActionResult();

        try
        {
            // Step 1: Load the existing voucher first so we keep RewardId, Type, CreateDate, and Image untouched.
            RewardApiDto? existing = await FetchSingleItemAsync("/api/ManageRewards/GetVoucher?id=" + input.Id, cancellationToken);
            if (existing == null || existing.Id <= 0)
            {
                result.Success = false;
                result.Message = "Could not find the voucher record to update.";
                return result;
            }

            // Step 2: Update the editable fields from the form.
            string cleanStatus = CleanStatus(input.Status);
            existing.Name = input.Name.Trim();
            existing.Title = input.Name.Trim();
            existing.SubTitle = input.Discount.Trim();
            existing.ShortTitle = input.Discount.Trim();
            existing.DiscountAmount = input.Discount.Trim();
            existing.Description = input.Description.Trim();
            existing.DescriptionIOS = input.Description.Trim();
            existing.ExpireDate = ResolveExpireDateForStatus(input.ExpireDate ?? existing.ExpireDate, cleanStatus);
            existing.Status = cleanStatus;

            if (string.IsNullOrWhiteSpace(existing.Type))
            {
                existing.Type = "Voucher";
            }
            if (string.IsNullOrWhiteSpace(existing.Category))
            {
                existing.Category = "Voucher";
            }

            // Step 3: Send POST /api/ManageRewards/EditVoucher.
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            string json = JsonSerializer.Serialize(existing, _jsonOptions);
            StringContent content = new StringContent(json, Encoding.UTF8, "application/json");
            HttpResponseMessage response = await client.PostAsync("/api/ManageRewards/EditVoucher", content, cancellationToken);

            string responseText = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();
            if (!response.IsSuccessStatusCode)
            {
                result.Success = false;
                result.Message = BuildErrorMessage("Unable to update voucher", (int)response.StatusCode, responseText);
                return result;
            }

            result.Success = true;
            result.Message = "Voucher \"" + existing.Name + "\" has been updated.";
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error editing voucher {VoucherId}.", input.Id);
            result.Success = false;
            result.Message = "Failed to connect to the API while updating the voucher.";
            return result;
        }
    }

    // =========================================================================
    // 4. CREATE REWARD (POST /api/ManageRewards/CreateReward)
    // =========================================================================
    public async Task<RewardActionResult> CreateRewardAsync(
        RewardFormInput input,
        CancellationToken cancellationToken = default)
    {
        RewardActionResult result = new RewardActionResult();

        try
        {
            // Step 1: If the admin uploaded a reward image, convert it to base64.
            var imageUpload = await ReadUploadedImageAsync(input.ImageFile, cancellationToken);
            if (imageUpload.Error != null)
            {
                result.Success = false;
                result.Message = imageUpload.Error;
                return result;
            }

            // Step 2: Build the JSON body matching Swagger's "createReward" schema.
            string cleanStatus = CleanStatus(input.Status);
            DateTime resolvedExpiry = ResolveExpireDateForStatus(input.ExpireDate, cleanStatus);

            CreateRewardApiRequest requestBody = new CreateRewardApiRequest();
            requestBody.Name = input.Name.Trim();
            requestBody.Title = input.Name.Trim();
            requestBody.ShortTitle = input.Name.Trim();
            requestBody.SubTitle = input.PointsNeeded + " points";
            requestBody.Point = input.PointsNeeded;
            requestBody.Description = input.Description.Trim();
            requestBody.DescriptionIOS = input.Description.Trim();
            requestBody.Status = cleanStatus;
            requestBody.Category = "Reward";
            requestBody.Image = imageUpload.FileName;
            requestBody.ImageByte = imageUpload.Base64Data;
            requestBody.TnC = "";
            requestBody.CreateDate = DateTime.Now;
            requestBody.ExpireDate = resolvedExpiry;

            // Step 3: Send POST /api/ManageRewards/CreateReward.
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            string json = JsonSerializer.Serialize(requestBody, _jsonOptions);
            StringContent content = new StringContent(json, Encoding.UTF8, "application/json");
            HttpResponseMessage response = await client.PostAsync("/api/ManageRewards/CreateReward", content, cancellationToken);

            string responseText = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();
            if (!response.IsSuccessStatusCode)
            {
                result.Success = false;
                result.Message = BuildErrorMessage("Unable to add reward", (int)response.StatusCode, responseText);
                return result;
            }

            result.Success = true;
            result.Message = "Reward \"" + requestBody.Name + "\" has been added.";
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating reward.");
            result.Success = false;
            result.Message = "Failed to connect to the API while adding the reward.";
            return result;
        }
    }

    // =========================================================================
    // 5. EDIT REWARD (POST /api/ManageRewards/GetReward -> EditReward)
    // =========================================================================
    public async Task<RewardActionResult> EditRewardAsync(
        RewardFormInput input,
        CancellationToken cancellationToken = default)
    {
        RewardActionResult result = new RewardActionResult();

        try
        {
            // Step 1: Load the existing reward record so we preserve hidden fields and the current image.
            RewardApiDto? existing = await FetchSingleItemAsync("/api/ManageRewards/GetReward?id=" + input.Id, cancellationToken);
            if (existing == null || existing.Id <= 0)
            {
                result.Success = false;
                result.Message = "Could not find the reward record to update.";
                return result;
            }

            // Step 2: Check if the admin uploaded a replacement image.
            // If no new file was picked, keep existing.Image and existing.ImageByte as they are.
            var imageUpload = await ReadUploadedImageAsync(input.ImageFile, cancellationToken);
            if (imageUpload.Error != null)
            {
                result.Success = false;
                result.Message = imageUpload.Error;
                return result;
            }

            if (imageUpload.HasNewImage)
            {
                existing.Image = imageUpload.FileName;
                existing.ImageByte = imageUpload.Base64Data;
            }

            // Step 3: Update the editable fields from the form.
            string cleanStatus = CleanStatus(input.Status);
            existing.Name = input.Name.Trim();
            existing.Title = input.Name.Trim();
            existing.ShortTitle = input.Name.Trim();
            existing.SubTitle = input.PointsNeeded + " points";
            existing.Point = input.PointsNeeded;
            existing.Description = input.Description.Trim();
            existing.DescriptionIOS = input.Description.Trim();
            existing.ExpireDate = ResolveExpireDateForStatus(input.ExpireDate ?? existing.ExpireDate, cleanStatus);
            existing.Status = cleanStatus;

            if (string.IsNullOrWhiteSpace(existing.Type))
            {
                existing.Type = "Reward";
            }
            if (string.IsNullOrWhiteSpace(existing.Category))
            {
                existing.Category = "Reward";
            }

            // Step 4: Send POST /api/ManageRewards/EditReward.
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            string json = JsonSerializer.Serialize(existing, _jsonOptions);
            StringContent content = new StringContent(json, Encoding.UTF8, "application/json");
            HttpResponseMessage response = await client.PostAsync("/api/ManageRewards/EditReward", content, cancellationToken);

            string responseText = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();
            if (!response.IsSuccessStatusCode)
            {
                result.Success = false;
                result.Message = BuildErrorMessage("Unable to update reward", (int)response.StatusCode, responseText);
                return result;
            }

            result.Success = true;
            result.Message = "Reward \"" + existing.Name + "\" has been updated.";
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error editing reward {RewardId}.", input.Id);
            result.Success = false;
            result.Message = "Failed to connect to the API while updating the reward.";
            return result;
        }
    }

    // =========================================================================
    // 6. DELETE REWARD (POST /api/ManageRewards/DeleteReward?id=...)
    // =========================================================================
    public async Task<RewardActionResult> DeleteRewardAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        RewardActionResult result = new RewardActionResult();

        if (id <= 0)
        {
            result.Success = false;
            result.Message = "Invalid reward ID.";
            return result;
        }

        try
        {
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            string url = "/api/ManageRewards/DeleteReward?id=" + id;
            HttpResponseMessage response = await client.PostAsync(url, content: null, cancellationToken);

            string responseText = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();
            if (!response.IsSuccessStatusCode)
            {
                result.Success = false;
                result.Message = BuildErrorMessage("Unable to delete reward", (int)response.StatusCode, responseText);
                return result;
            }

            result.Success = true;
            result.Message = "Reward has been deleted.";
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting reward {RewardId}.", id);
            result.Success = false;
            result.Message = "Failed to connect to the API while deleting the reward.";
            return result;
        }
    }

    // =========================================================================
    // HELPER METHODS
    // =========================================================================

    private List<RewardApiDto> ParseApiList(string json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new List<RewardApiDto>();
        }

        List<RewardApiDto>? parsed = JsonSerializer.Deserialize<List<RewardApiDto>>(json, _jsonOptions);
        if (parsed == null)
        {
            return new List<RewardApiDto>();
        }

        return parsed;
    }

    private async Task<RewardApiDto?> FetchSingleItemAsync(string url, CancellationToken cancellationToken)
    {
        HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
        HttpResponseMessage response = await client.PostAsync(url, content: null, cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            return null;
        }

        string body = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();
        if (string.IsNullOrWhiteSpace(body) || body.Equals("null", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return JsonSerializer.Deserialize<RewardApiDto>(body, _jsonOptions);
    }

    // Read an optional uploaded image file and convert it to a base64 string for the API.
    private async Task<(bool HasNewImage, string FileName, string Base64Data, string? Error)> ReadUploadedImageAsync(
        IFormFile? imageFile,
        CancellationToken cancellationToken)
    {
        if (imageFile == null || imageFile.Length == 0)
        {
            return (false, "", "", null);
        }

        // Limit file size to 5 MB so the API request stays fast and safe.
        const long maxBytes = 5 * 1024 * 1024;
        if (imageFile.Length > maxBytes)
        {
            return (false, "", "", "Image file is too large. Please choose an image smaller than 5 MB.");
        }

        // Basic check that the uploaded file is an image.
        string extension = Path.GetExtension(imageFile.FileName).ToLowerInvariant();
        bool isImageExt = extension == ".jpg" || extension == ".jpeg" || extension == ".png" ||
                          extension == ".gif" || extension == ".webp";
        if (!isImageExt)
        {
            return (false, "", "", "Please upload a valid image file (.jpg, .png, .gif, or .webp).");
        }

        using MemoryStream memoryStream = new MemoryStream();
        await imageFile.CopyToAsync(memoryStream, cancellationToken);
        byte[] bytes = memoryStream.ToArray();

        string safeFileName = Path.GetFileName(imageFile.FileName);
        string base64 = Convert.ToBase64String(bytes);

        return (true, safeFileName, base64, null);
    }

    private string CleanStatus(string? status)
    {
        if (status != null && status.Trim().Equals("Expired", StringComparison.OrdinalIgnoreCase))
        {
            return "Expired";
        }
        return "Active";
    }

    // The shared backend API always resets Status to "Active" on EditVoucher / EditReward,
    // and determines expiry from ExpireDate. So if the admin chooses Expired with a future date,
    // we move ExpireDate to yesterday; if they choose Active with a past date, we move it 1 month ahead.
    private DateTime ResolveExpireDateForStatus(DateTime? chosenDate, string cleanStatus)
    {
        DateTime today = DateTime.Today;

        if (cleanStatus == "Expired")
        {
            if (!chosenDate.HasValue || chosenDate.Value.Date >= today)
            {
                return today.AddDays(-1);
            }
            return chosenDate.Value;
        }

        if (!chosenDate.HasValue || chosenDate.Value.Date < today)
        {
            return today.AddMonths(1);
        }
        return chosenDate.Value;
    }

    private string BuildErrorMessage(string prefix, int statusCode, string rawBody)
    {
        string cleanBody = rawBody.Trim().Trim('"');
        if (string.IsNullOrWhiteSpace(cleanBody))
        {
            return prefix + " (HTTP " + statusCode + ").";
        }

        if (cleanBody.Length > 180)
        {
            cleanBody = cleanBody.Substring(0, 180) + "...";
        }

        return prefix + " (HTTP " + statusCode + "): " + cleanBody;
    }
}
