namespace ManageD.Api.Tests;

public class SecurityHeadersTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;

    public SecurityHeadersTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    [Theory]
    [InlineData("/health/live")]
    [InlineData("/api/users/me")]
    [InlineData("/api/does-not-exist")]
    public async Task Every_response_carries_the_security_headers(string url)
    {
        var response = await _factory.CreateClient().GetAsync(url);

        Assert.Equal("nosniff", Header(response, "X-Content-Type-Options"));
        Assert.Equal("DENY", Header(response, "X-Frame-Options"));
        Assert.Equal("strict-origin-when-cross-origin", Header(response, "Referrer-Policy"));
        Assert.Contains("camera=()", Header(response, "Permissions-Policy"));
        Assert.StartsWith("default-src 'self'", Header(response, "Content-Security-Policy"));
        Assert.Contains("frame-ancestors 'none'", Header(response, "Content-Security-Policy"));
    }

    private static string Header(HttpResponseMessage response, string name)
    {
        return Assert.Single(response.Headers.GetValues(name));
    }
}
