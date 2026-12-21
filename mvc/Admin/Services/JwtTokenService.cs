using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace LoyaltySystem.Admin.Services;

public class JwtTokenService
{
    private const string TokenCacheKey = "LoyaltyApiJwtToken";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IMemoryCache _cache;
    private readonly IOptionsMonitor<ApiSettings> _settings;

    public JwtTokenService(
        IHttpClientFactory httpClientFactory,
        IMemoryCache cache,
        IOptionsMonitor<ApiSettings> settings)
    {
        _httpClientFactory = httpClientFactory;
        _cache = cache;
        _settings = settings;
    }

    public async Task<string> GetTokenAsync(bool forceRefresh = false, CancellationToken cancellationToken = default)
    {
        if (!forceRefresh && _cache.TryGetValue(TokenCacheKey, out string? cachedToken) && !string.IsNullOrWhiteSpace(cachedToken))
        {
            return cachedToken;
        }

        var config = _settings.CurrentValue;
        if (string.IsNullOrWhiteSpace(config.UserName) || string.IsNullOrWhiteSpace(config.Password))
        {
            throw new InvalidOperationException(
                "API credentials are missing. Please fill in ApiSettings:UserName and ApiSettings:Password in appsettings.Local.json.");
        }

        var client = _httpClientFactory.CreateClient("JwtTokenClient");
        var url = $"/api/JWTToken/Post?UserName={Uri.EscapeDataString(config.UserName)}&Password={Uri.EscapeDataString(config.Password)}";

        var response = await client.PostAsync(url, content: null, cancellationToken);
        var rawBody = (await response.Content.ReadAsStringAsync(cancellationToken)).Trim();

        if (!response.IsSuccessStatusCode || string.IsNullOrWhiteSpace(rawBody))
        {
            throw new InvalidOperationException(
                $"Failed to get JWT token from API (HTTP {(int)response.StatusCode}). Please check your credentials in appsettings.Local.json.");
        }

        var (token, tokenMinutes) = ExtractToken(rawBody);
        if (string.IsNullOrWhiteSpace(token))
        {
            throw new InvalidOperationException(
                "API returned an empty JWT token. Please verify the API credentials in appsettings.Local.json.");
        }

        // Cache token in memory using TokenMinutes (with a small safety buffer); JwtAuthHandler refreshes on 401
        var cacheMinutes = tokenMinutes.HasValue && tokenMinutes.Value > 2
            ? tokenMinutes.Value - 2
            : 50;
        _cache.Set(TokenCacheKey, token, TimeSpan.FromMinutes(cacheMinutes));
        return token;
    }

    private static (string Token, int? TokenMinutes) ExtractToken(string rawBody)
    {
        // Handle JSON string ("eyJ...") or JSON object ({ "SuccessToken": "eyJ...", "TokenMinutes": 60 }) or plain text token
        if (rawBody.StartsWith('"') && rawBody.EndsWith('"'))
        {
            return (JsonSerializer.Deserialize<string>(rawBody) ?? rawBody.Trim('"'), null);
        }

        if (rawBody.StartsWith('{'))
        {
            using var doc = JsonDocument.Parse(rawBody);
            int? tokenMinutes = null;
            foreach (var prop in doc.RootElement.EnumerateObject())
            {
                if (prop.Name.Equals("TokenMinutes", StringComparison.OrdinalIgnoreCase))
                {
                    if (prop.Value.ValueKind == JsonValueKind.Number && prop.Value.TryGetInt32(out var mins))
                    {
                        tokenMinutes = mins;
                    }
                    else if (prop.Value.ValueKind == JsonValueKind.String && int.TryParse(prop.Value.GetString(), out var parsedMins))
                    {
                        tokenMinutes = parsedMins;
                    }
                }
            }

            var candidateKeys = new[] { "SuccessToken", "token", "access_token", "jwtToken" };
            foreach (var candidate in candidateKeys)
            {
                foreach (var prop in doc.RootElement.EnumerateObject())
                {
                    if (prop.Name.Equals(candidate, StringComparison.OrdinalIgnoreCase) &&
                        prop.Value.ValueKind == JsonValueKind.String)
                    {
                        return (prop.Value.GetString() ?? string.Empty, tokenMinutes);
                    }
                }
            }
        }

        return (rawBody, null);
    }
}
