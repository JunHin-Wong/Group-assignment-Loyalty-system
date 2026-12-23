using System.Net;
using System.Net.Http.Headers;

namespace LoyaltySystem.User.Services;

/// <summary>
/// Automatically attaches "Authorization: Bearer <TOKEN>" to every outgoing API request.
/// If the API returns 401 Unauthorized, it fetches a fresh token and retries once.
/// </summary>
public class JwtAuthHandler : DelegatingHandler
{
    private readonly JwtTokenService _tokenService;

    public JwtAuthHandler(JwtTokenService tokenService)
    {
        _tokenService = tokenService;
    }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        // Save the request body bytes in case we need to retry after a 401.
        byte[]? bodyBytes = request.Content != null
            ? await request.Content.ReadAsByteArrayAsync(cancellationToken)
            : null;
        string? contentType = request.Content?.Headers.ContentType?.ToString();

        string token = await _tokenService.GetTokenAsync();
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        HttpResponseMessage response = await base.SendAsync(request, cancellationToken);

        // If the token expired (401), get a fresh token and retry once.
        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            response.Dispose();

            string freshToken = await _tokenService.RefreshTokenAsync();
            using HttpRequestMessage retryRequest = CloneRequest(request, bodyBytes, contentType, freshToken);
            return await base.SendAsync(retryRequest, cancellationToken);
        }

        return response;
    }

    private static HttpRequestMessage CloneRequest(
        HttpRequestMessage original,
        byte[]? bodyBytes,
        string? contentType,
        string freshToken)
    {
        var clone = new HttpRequestMessage(original.Method, original.RequestUri);
        clone.Headers.Authorization = new AuthenticationHeaderValue("Bearer", freshToken);

        if (bodyBytes != null)
        {
            clone.Content = new ByteArrayContent(bodyBytes);
            if (!string.IsNullOrWhiteSpace(contentType))
            {
                clone.Content.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
            }
        }

        return clone;
    }
}
