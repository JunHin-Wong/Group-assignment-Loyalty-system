using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace LoyaltySystem.User.Services;

/// <summary>
/// Fetches and caches the app-level JWT token from POST /api/JWTToken/Post.
/// </summary>
public class JwtTokenService
{
    private const string TokenCacheKey = "LoyaltyApi_JwtToken";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IMemoryCache _cache;
    private readonly IConfiguration _config;

    public JwtTokenService(
        IHttpClientFactory httpClientFactory,
        IMemoryCache cache,
        IConfiguration config)
    {
        _httpClientFactory = httpClientFactory;
        _cache = cache;
        _config = config;
    }

    public async Task<string> GetTokenAsync()
    {
        // Return the cached token if we already have one.
        if (_cache.TryGetValue(TokenCacheKey, out string? cachedToken) &&
            !string.IsNullOrWhiteSpace(cachedToken))
        {
            return cachedToken;
        }

        return await RefreshTokenAsync();
    }

    public async Task<string> RefreshTokenAsync()
    {
        _cache.Remove(TokenCacheKey);

        string baseUrl = _config["LoyaltyApi:BaseUrl"] ?? "https://xcodeappapi.xcode.com.my";
        string userName = _config["LoyaltyApi:UserName"] ?? string.Empty;
        string password = _config["LoyaltyApi:Password"] ?? string.Empty;

        if (string.IsNullOrWhiteSpace(userName) || string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException(
                "API credentials are missing. Add LoyaltyApi:UserName and LoyaltyApi:Password in appsettings.Local.json.");
        }

        // Request a new JWT token using query parameters as required by Swagger.
        string url = $"{baseUrl.TrimEnd('/')}/api/JWTToken/Post" +
                     $"?UserName={Uri.EscapeDataString(userName)}&Password={Uri.EscapeDataString(password)}";

        HttpClient client = _httpClientFactory.CreateClient();
        HttpResponseMessage response = await client.PostAsync(url, content: null);
        response.EnsureSuccessStatusCode();

        string json = await response.Content.ReadAsStringAsync();
        using JsonDocument doc = JsonDocument.Parse(json);

        string? token = doc.RootElement.TryGetProperty("SuccessToken", out JsonElement tokenProp)
            ? tokenProp.GetString()
            : null;

        if (string.IsNullOrWhiteSpace(token))
        {
            throw new InvalidOperationException("JWT token endpoint did not return SuccessToken.");
        }

        // Cache the token in memory so we do not request a new one on every API call.
        _cache.Set(TokenCacheKey, token, TimeSpan.FromMinutes(50));
        return token;
    }
}
