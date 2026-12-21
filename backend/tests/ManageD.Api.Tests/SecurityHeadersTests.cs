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

    [Fact]
    public async Task Images_may_come_from_any_https_site_but_scripts_only_from_this_one()
    {
        var response = await _factory.CreateClient().GetAsync("/health/live");
        var directives = Header(response, "Content-Security-Policy")
            .Split(';', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);

        // Sticky notes are Markdown, so a note can show a picture from the web.
        Assert.Contains("img-src 'self' data: https:", directives);
        // Scripts fall back to default-src, which allows only this site.
        Assert.Contains("default-src 'self'", directives);
        Assert.DoesNotContain(directives, directive => directive.StartsWith("script-src", StringComparison.Ordinal));
    }

    private static string Header(HttpResponseMessage response, string name)
    {
        return Assert.Single(response.Headers.GetValues(name));
    }
}
