using System.Text.Json;
using LoyaltySystem.Admin.Models;

namespace LoyaltySystem.Admin.Services;

public class DashboardService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<DashboardService> _logger;

    public DashboardService(
        IHttpClientFactory httpClientFactory,
        ILogger<DashboardService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public async Task<DashboardViewModel> GetDashboardAsync(CancellationToken cancellationToken = default)
    {
        var vm = new DashboardViewModel
        {
            LastUpdated = DateTime.Now
        };

        var client = _httpClientFactory.CreateClient("LoyaltyApi");

        var membersTask = FetchListAsync<ApiMemberDto>(
            client, HttpMethod.Get, "/api/ManageMember/GetAllMember", "Members", cancellationToken);
        var rewardsTask = FetchListAsync<ApiRewardVoucherDto>(
            client, HttpMethod.Get, "/api/ManageRewards/GetAllRewards", "Rewards & Vouchers", cancellationToken);
        var vouchersTask = FetchListAsync<ApiRewardVoucherDto>(
            client, HttpMethod.Get, "/api/MemberVoucher/GetAllVoucher", "Vouchers", cancellationToken);
        var pointsTask = FetchListAsync<ApiPointAssignRecordDto>(
            client, HttpMethod.Post, "/api/ManagePoint/GetAllPointAssignRecord", "Point Records", cancellationToken);
        var merchantsTask = FetchListAsync<ApiMerchantDto>(
            client, HttpMethod.Get, "/api/ManageMerchant/GetAllMerchant", "Merchants", cancellationToken);

        await Task.WhenAll(membersTask, rewardsTask, vouchersTask, pointsTask, merchantsTask);

        var membersResult = membersTask.Result;
        var rewardsResult = rewardsTask.Result;
        var vouchersResult = vouchersTask.Result;
        var pointsResult = pointsTask.Result;
        var merchantsResult = merchantsTask.Result;

        var coreErrors = new List<string>();
        if (membersResult.Error != null) coreErrors.Add(membersResult.Error);
        if (rewardsResult.Error != null && vouchersResult.Error != null) coreErrors.Add(rewardsResult.Error);
        else if (rewardsResult.Error != null) vm.PartialWarnings.Add(rewardsResult.Error);
        if (pointsResult.Error != null) coreErrors.Add(pointsResult.Error);

        if (coreErrors.Count == 3)
        {
            vm.HasError = true;
            vm.ErrorMessage = coreErrors[0];
            return vm;
        }

        if (coreErrors.Count > 0)
        {
            vm.PartialWarnings.AddRange(coreErrors);
        }

        vm.Members = BuildMemberSummary(membersResult.Items);
        vm.VouchersAndRewards = BuildVoucherRewardSummary(rewardsResult.Items, vouchersResult.Items);
        vm.MerchantPoints = BuildMerchantPointSummary(pointsResult.Items, merchantsResult.Items);

        return vm;
    }

    private async Task<(List<T> Items, string? Error)> FetchListAsync<T>(
        HttpClient client,
        HttpMethod method,
        string endpoint,
        string sectionName,
        CancellationToken cancellationToken)
    {
        try
        {
            using var request = new HttpRequestMessage(method, endpoint);
            using var response = await client.SendAsync(request, cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                var msg = $"Unable to load {sectionName} (HTTP {(int)response.StatusCode}).";
                _logger.LogWarning("Dashboard API error on {Endpoint}: HTTP {StatusCode}", endpoint, (int)response.StatusCode);
                return (new List<T>(), msg);
            }

            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (string.IsNullOrWhiteSpace(body))
            {
                return (new List<T>(), null);
            }

            var items = JsonSerializer.Deserialize<List<T>>(body, JsonOptions) ?? new List<T>();
            return (items, null);
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "Configuration/auth error fetching {Endpoint}", endpoint);
            return (new List<T>(), ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error fetching {Endpoint}", endpoint);
            return (new List<T>(), $"Failed to reach API for {sectionName}. Please check your network connection.");
        }
    }

    private static MemberStatusSummary BuildMemberSummary(List<ApiMemberDto> members)
    {
        var active = 0;
        var deactive = 0;
        var other = 0;

        foreach (var member in members)
        {
            var status = member.AccountStatus?.Trim();
            if (string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase))
            {
                active++;
            }
            else if (string.Equals(status, "Deactive", StringComparison.OrdinalIgnoreCase))
            {
                deactive++;
            }
            else
            {
                other++;
            }
        }

        var (activePct, deactivePct) = ComputePercentagePair(active, deactive);
        var (groupedActivePct, groupedDeactivePct) = ComputePercentagePair(active, deactive + other);

        return new MemberStatusSummary
        {
            TotalMembers = members.Count,
            ActiveCount = active,
            DeactiveCount = deactive,
            OtherStatusCount = other,
            ActivePercentage = activePct,
            DeactivePercentage = deactivePct,
            GroupedActivePercentage = groupedActivePct,
            GroupedDeactivePercentage = groupedDeactivePct
        };
    }

    private static VoucherRewardSummary BuildVoucherRewardSummary(
        List<ApiRewardVoucherDto> rewardsList,
        List<ApiRewardVoucherDto> vouchersList)
    {
        // Deduplicate GetAllRewards (which includes both Rewards and Vouchers) with GetAllVoucher by Id
        var combined = new Dictionary<string, ApiRewardVoucherDto>(StringComparer.OrdinalIgnoreCase);

        foreach (var item in rewardsList)
        {
            var key = item.Id > 0 ? $"id:{item.Id}" : $"rid:{item.RewardId ?? Guid.NewGuid().ToString()}";
            combined[key] = item;
        }

        foreach (var voucher in vouchersList)
        {
            var key = voucher.Id > 0 ? $"id:{voucher.Id}" : $"rid:{voucher.RewardId ?? Guid.NewGuid().ToString()}";
            if (!combined.ContainsKey(key))
            {
                if (string.IsNullOrWhiteSpace(voucher.Type))
                {
                    voucher.Type = "Voucher";
                }
                combined[key] = voucher;
            }
        }

        var now = DateTime.Now;
        int totalActive = 0, totalExpired = 0;
        int voucherActive = 0, voucherExpired = 0;
        int rewardActive = 0, rewardExpired = 0;

        foreach (var item in combined.Values)
        {
            var status = item.Status?.Trim();
            var isExpired = string.Equals(status, "Expired", StringComparison.OrdinalIgnoreCase)
                || (item.ExpireDate.HasValue && item.ExpireDate.Value < now);
            var isActive = !isExpired && string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase);

            if (isActive) totalActive++;
            else if (isExpired) totalExpired++;

            var type = item.Type?.Trim();
            var isVoucher = string.Equals(type, "Voucher", StringComparison.OrdinalIgnoreCase)
                || (string.IsNullOrWhiteSpace(type) && (item.RewardId?.StartsWith("Voucher", StringComparison.OrdinalIgnoreCase) ?? false));
            var isReward = string.Equals(type, "Reward", StringComparison.OrdinalIgnoreCase);

            if (isVoucher)
            {
                if (isActive) voucherActive++;
                else if (isExpired) voucherExpired++;
            }
            else if (isReward)
            {
                if (isActive) rewardActive++;
                else if (isExpired) rewardExpired++;
            }
        }

        var (activePct, expiredPct) = ComputePercentagePair(totalActive, totalExpired);
        var (vActivePct, vExpiredPct) = ComputePercentagePair(voucherActive, voucherExpired);
        var (rActivePct, rExpiredPct) = ComputePercentagePair(rewardActive, rewardExpired);

        return new VoucherRewardSummary
        {
            TotalItems = totalActive + totalExpired,
            ActiveCount = totalActive,
            ExpiredCount = totalExpired,
            ActivePercentage = activePct,
            ExpiredPercentage = expiredPct,
            VoucherTotal = voucherActive + voucherExpired,
            VoucherActiveCount = voucherActive,
            VoucherExpiredCount = voucherExpired,
            VoucherActivePercentage = vActivePct,
            VoucherExpiredPercentage = vExpiredPct,
            RewardTotal = rewardActive + rewardExpired,
            RewardActiveCount = rewardActive,
            RewardExpiredCount = rewardExpired,
            RewardActivePercentage = rActivePct,
            RewardExpiredPercentage = rExpiredPct
        };
    }

    private static MerchantPointSummary BuildMerchantPointSummary(
        List<ApiPointAssignRecordDto> records,
        List<ApiMerchantDto> merchants)
    {
        var merchantNameMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var m in merchants)
        {
            var id = m.MerchantId?.Trim();
            var name = m.MerchantName?.Trim();
            if (!string.IsNullOrWhiteSpace(id) && !string.IsNullOrWhiteSpace(name) &&
                !string.Equals(name, "string", StringComparison.OrdinalIgnoreCase))
            {
                merchantNameMap[id] = name;
            }
        }

        var buckets = new Dictionary<string, MerchantPointBucket>(StringComparer.OrdinalIgnoreCase);

        foreach (var record in records)
        {
            var raw = record.MerchantId?.Trim();
            string normalizedId;
            string? embeddedName = null;

            if (string.IsNullOrWhiteSpace(raw))
            {
                normalizedId = "Unknown";
            }
            else
            {
                var commaIndex = raw.IndexOf(',');
                if (commaIndex >= 0)
                {
                    normalizedId = raw[..commaIndex].Trim();
                    embeddedName = raw[(commaIndex + 1)..].Trim();
                    if (string.IsNullOrWhiteSpace(normalizedId))
                    {
                        normalizedId = "Unknown";
                    }
                }
                else
                {
                    normalizedId = raw;
                }
            }

            if (!buckets.TryGetValue(normalizedId, out var bucket))
            {
                string displayName;
                if (merchantNameMap.TryGetValue(normalizedId, out var mappedName))
                {
                    displayName = mappedName;
                }
                else if (!string.IsNullOrWhiteSpace(embeddedName) &&
                         !string.Equals(embeddedName, "string", StringComparison.OrdinalIgnoreCase))
                {
                    displayName = embeddedName;
                }
                else
                {
                    displayName = normalizedId;
                }

                bucket = new MerchantPointBucket
                {
                    MerchantId = normalizedId,
                    MerchantName = displayName
                };
                buckets[normalizedId] = bucket;
            }

            bucket.RecordCount++;
            bucket.TotalPoints += record.Point;
        }

        var ordered = buckets.Values
            .OrderByDescending(b => b.RecordCount)
            .ThenByDescending(b => b.TotalPoints)
            .ThenBy(b => b.MerchantId, StringComparer.OrdinalIgnoreCase)
            .ToList();

        return new MerchantPointSummary
        {
            TotalRecords = records.Count,
            TotalPointsAssigned = records.Sum(r => r.Point),
            Merchants = ordered
        };
    }

    private static (double FirstPct, double SecondPct) ComputePercentagePair(int first, int second)
    {
        var total = first + second;
        if (total <= 0)
        {
            return (0.0, 0.0);
        }

        var firstPct = Math.Round((double)first / total * 100.0, 1, MidpointRounding.AwayFromZero);
        var secondPct = Math.Round(100.0 - firstPct, 1, MidpointRounding.AwayFromZero);
        return (firstPct, secondPct);
    }
}
