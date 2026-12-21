namespace LoyaltySystem.Admin.Models;

public class DashboardViewModel
{
    public DateTime LastUpdated { get; set; } = DateTime.Now;
    public bool HasError { get; set; }
    public string? ErrorMessage { get; set; }
    public List<string> PartialWarnings { get; set; } = new();

    public MemberStatusSummary Members { get; set; } = new();
    public VoucherRewardSummary VouchersAndRewards { get; set; } = new();
    public MerchantPointSummary MerchantPoints { get; set; } = new();
}

public class MemberStatusSummary
{
    public int TotalMembers { get; set; }
    public int ActiveCount { get; set; }
    public int DeactiveCount { get; set; }
    public int OtherStatusCount { get; set; }

    public int ValidStatusTotal => ActiveCount + DeactiveCount;
    public double ActivePercentage { get; set; }
    public double DeactivePercentage { get; set; }

    public int GroupedDeactiveCount => DeactiveCount + OtherStatusCount;
    public double GroupedActivePercentage { get; set; }
    public double GroupedDeactivePercentage { get; set; }
}

public class VoucherRewardSummary
{
    public int TotalItems { get; set; }
    public int ActiveCount { get; set; }
    public int ExpiredCount { get; set; }
    public double ActivePercentage { get; set; }
    public double ExpiredPercentage { get; set; }

    public int VoucherTotal { get; set; }
    public int VoucherActiveCount { get; set; }
    public int VoucherExpiredCount { get; set; }
    public double VoucherActivePercentage { get; set; }
    public double VoucherExpiredPercentage { get; set; }

    public int RewardTotal { get; set; }
    public int RewardActiveCount { get; set; }
    public int RewardExpiredCount { get; set; }
    public double RewardActivePercentage { get; set; }
    public double RewardExpiredPercentage { get; set; }
}

public class MerchantPointSummary
{
    public int TotalRecords { get; set; }
    public int TotalPointsAssigned { get; set; }
    public int TotalMerchants => Merchants.Count;
    public List<MerchantPointBucket> Merchants { get; set; } = new();
}

public class MerchantPointBucket
{
    public string MerchantId { get; set; } = string.Empty;
    public string MerchantName { get; set; } = string.Empty;
    public int RecordCount { get; set; }
    public int TotalPoints { get; set; }
}
