using System.Text.Json;
using LoyaltySystem.Admin.Models;

namespace LoyaltySystem.Admin.Services;

// This service talks to the backend REST API for the Admin "Point records" page (A2).
// JwtAuthHandler automatically attaches the Bearer JWT token to every "LoyaltyApi" request.
public class PointService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<PointService> _logger;

    // Allow reading JSON even if uppercase/lowercase property names differ slightly.
    private readonly JsonSerializerOptions _jsonOptions = new JsonSerializerOptions
    {
        PropertyNameCaseInsensitive = true
    };

    public PointService(IHttpClientFactory httpClientFactory, ILogger<PointService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    // =========================================================================
    // GET ALL POINT RECORDS (with KPI stats, search filtering, and pagination)
    // =========================================================================
    public async Task<PointsPageViewModel> GetPointsPageAsync(
        string? search = null,
        int page = 1,
        CancellationToken cancellationToken = default)
    {
        // Step 1: Prepare an empty ViewModel with the current timestamp and search text.
        PointsPageViewModel viewModel = new PointsPageViewModel();
        viewModel.LastUpdated = DateTime.Now;
        viewModel.PageSize = 15;

        if (!string.IsNullOrWhiteSpace(search))
        {
            viewModel.SearchText = search.Trim();
        }

        try
        {
            // Step 2: Call POST /api/ManagePoint/GetAllPointAssignRecord using the shared LoyaltyApi client.
            HttpClient client = _httpClientFactory.CreateClient("LoyaltyApi");
            HttpResponseMessage response = await client.PostAsync(
                "/api/ManagePoint/GetAllPointAssignRecord",
                content: null,
                cancellationToken);

            // Step 3: If the API returned an HTTP error, show a friendly message on the page.
            if (!response.IsSuccessStatusCode)
            {
                viewModel.HasError = true;
                viewModel.ErrorMessage = "Unable to load point records (HTTP " + (int)response.StatusCode + ").";
                _logger.LogWarning("GetAllPointAssignRecord failed with HTTP {StatusCode}", (int)response.StatusCode);
                return viewModel;
            }

            // Step 4: Read the JSON text and convert it into a C# list of PointRecordApiDto.
            string responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
            List<PointRecordApiDto> apiRecords = new List<PointRecordApiDto>();

            if (!string.IsNullOrWhiteSpace(responseBody))
            {
                List<PointRecordApiDto>? parsedList =
                    JsonSerializer.Deserialize<List<PointRecordApiDto>>(responseBody, _jsonOptions);
                if (parsedList != null)
                {
                    apiRecords = parsedList;
                }
            }

            // Step 5: Sort newest first so points just awarded in the POS appear right at the top.
            List<PointRecordApiDto> sortedApiRecords = apiRecords
                .OrderByDescending(r => r.DateAssign ?? DateTime.MinValue)
                .ThenByDescending(r => r.Id)
                .ToList();

            // Step 6: Convert each API record into a clean PointRecordItem and calculate KPI totals.
            List<PointRecordItem> allItems = new List<PointRecordItem>();
            int totalPoints = 0;
            HashSet<string> uniqueCustomerKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (PointRecordApiDto apiRecord in sortedApiRecords)
            {
                PointRecordItem item = PointRecordItem.FromApi(apiRecord);
                allItems.Add(item);

                totalPoints += item.Point;

                // Count unique customers by phone number (or fall back to name if phone is missing).
                if (item.MemberPhone != "—")
                {
                    uniqueCustomerKeys.Add(item.MemberPhone);
                }
                else
                {
                    uniqueCustomerKeys.Add(item.MemberName);
                }
            }

            viewModel.TotalRecords = allItems.Count;
            viewModel.TotalPoints = totalPoints;
            viewModel.UniqueCustomers = uniqueCustomerKeys.Count;

            // Step 7: Filter records if the admin typed something into the search box.
            List<PointRecordItem> filteredItems = FilterRecords(allItems, viewModel.SearchText);
            viewModel.TotalFilteredRecords = filteredItems.Count;

            // Step 8: Calculate total pages and slice out only the records for the current page.
            int totalPages = (int)Math.Ceiling((double)filteredItems.Count / viewModel.PageSize);
            if (totalPages < 1)
            {
                totalPages = 1;
            }

            if (page < 1)
            {
                page = 1;
            }
            if (page > totalPages)
            {
                page = totalPages;
            }

            viewModel.CurrentPage = page;
            viewModel.TotalPages = totalPages;

            int startIndex = (page - 1) * viewModel.PageSize;
            int endIndex = startIndex + viewModel.PageSize;
            if (endIndex > filteredItems.Count)
            {
                endIndex = filteredItems.Count;
            }

            List<PointRecordItem> pageItems = new List<PointRecordItem>();
            for (int i = startIndex; i < endIndex; i++)
            {
                pageItems.Add(filteredItems[i]);
            }

            viewModel.Records = pageItems;
            if (filteredItems.Count > 0)
            {
                viewModel.ShowingFrom = startIndex + 1;
                viewModel.ShowingTo = endIndex;
            }

            return viewModel;
        }
        catch (InvalidOperationException ex)
        {
            // Usually happens if API credentials in appsettings.Local.json are missing.
            _logger.LogError(ex, "API config or JWT token error while loading point records.");
            viewModel.HasError = true;
            viewModel.ErrorMessage = ex.Message;
            return viewModel;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error while loading point records.");
            viewModel.HasError = true;
            viewModel.ErrorMessage = "Failed to connect to the API. Please check your internet connection.";
            return viewModel;
        }
    }

    // Helper: filter point records by customer name, phone number, staff name, merchant, or record ID.
    private List<PointRecordItem> FilterRecords(List<PointRecordItem> allItems, string searchText)
    {
        if (string.IsNullOrWhiteSpace(searchText))
        {
            return allItems;
        }

        string keyword = searchText.Trim().ToLowerInvariant();
        string keywordDigits = RemovePhoneSymbols(keyword);
        List<PointRecordItem> matchedList = new List<PointRecordItem>();

        foreach (PointRecordItem item in allItems)
        {
            string name = item.MemberName.ToLowerInvariant();
            string phone = item.MemberPhone.ToLowerInvariant();
            string phoneDigits = RemovePhoneSymbols(phone);
            string staff = item.StaffName.ToLowerInvariant();
            string merchant = item.MerchantDisplay.ToLowerInvariant();
            string recordId = item.PointRecordId.ToLowerInvariant();

            bool isMatch =
                name.Contains(keyword) ||
                phone.Contains(keyword) ||
                staff.Contains(keyword) ||
                merchant.Contains(keyword) ||
                recordId.Contains(keyword) ||
                (keywordDigits.Length > 0 && phoneDigits.Contains(keywordDigits));

            if (isMatch)
            {
                matchedList.Add(item);
            }
        }

        return matchedList;
    }

    // Helper: strip spaces, dashes, and brackets so searching "0123456789" matches "012-345 6789".
    private string RemovePhoneSymbols(string value)
    {
        return value
            .Replace(" ", "")
            .Replace("-", "")
            .Replace("(", "")
            .Replace(")", "");
    }
}
