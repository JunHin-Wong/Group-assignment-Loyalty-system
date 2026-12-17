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

        var token = ExtractToken(rawBody);

        // Cache token in memory; if it expires early, JwtAuthHandler will refresh on 401
        _cache.Set(TokenCacheKey, token, TimeSpan.FromMinutes(50));
        return token;
    }

    private static string ExtractToken(string rawBody)
    {
        // Handle JSON string ("eyJ...") or JSON object ({ "token": "eyJ..." }) or plain text token
        if (rawBody.StartsWith('"') && rawBody.EndsWith('"'))
        {
            return JsonSerializer.Deserialize<string>(rawBody) ?? rawBody.Trim('"');
        }

        if (rawBody.StartsWith('{'))
        {
            using var doc = JsonDocument.Parse(rawBody);
            foreach (var name in new[] { "token", "Token", "access_token", "jwtToken" })
            {
                if (doc.RootElement.TryGetProperty(name, out var prop) && prop.ValueKind == JsonValueKind.String)
                {
                    return prop.GetString() ?? string.Empty;
                }
            }
        }

        return rawBody;
    }
}
