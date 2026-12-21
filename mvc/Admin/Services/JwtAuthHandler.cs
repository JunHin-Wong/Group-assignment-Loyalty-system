using System.Net;
using System.Net.Http.Headers;

namespace LoyaltySystem.Admin.Services;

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
        // Buffer request body so we can safely retry once if the API returns 401
        byte[]? bodyBytes = null;
        string? mediaType = null;
        if (request.Content != null)
        {
            bodyBytes = await request.Content.ReadAsByteArrayAsync(cancellationToken);
            mediaType = request.Content.Headers.ContentType?.MediaType;
        }

        var token = await _tokenService.GetTokenAsync(forceRefresh: false, cancellationToken);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var response = await base.SendAsync(request, cancellationToken);

        // If token expired (401), fetch a fresh token and retry once
        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            response.Dispose();

            var freshToken = await _tokenService.GetTokenAsync(forceRefresh: true, cancellationToken);
            using var retryRequest = CloneRequest(request, bodyBytes, mediaType, freshToken);
            response = await base.SendAsync(retryRequest, cancellationToken);
        }

        return response;
    }

    private static HttpRequestMessage CloneRequest(
        HttpRequestMessage original,
        byte[]? bodyBytes,
        string? mediaType,
        string bearerToken)
    {
        var clone = new HttpRequestMessage(original.Method, original.RequestUri);

        foreach (var header in original.Headers)
        {
            if (!string.Equals(header.Key, "Authorization", StringComparison.OrdinalIgnoreCase))
            {
                clone.Headers.TryAddWithoutValidation(header.Key, header.Value);
            }
        }

        clone.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);

        if (bodyBytes != null)
        {
            var content = new ByteArrayContent(bodyBytes);
            if (!string.IsNullOrEmpty(mediaType))
            {
                content.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
            }
            clone.Content = content;
        }

        return clone;
    }
}
