using System.Net;
using Microsoft.AspNetCore.Hosting;

namespace ManageD.Api.Tests;

/// <summary>The built frontend is served from wwwroot, as it is in production.</summary>
public sealed class FrontendHostingTests : IDisposable
{
    private const string IndexHtml = "<!doctype html><title>ManageD</title>";

    private readonly string _webRoot = Directory.CreateTempSubdirectory("manageD-wwwroot-").FullName;
    private readonly ManageDFactory _factory = new();
    private readonly HttpClient _client;

    public FrontendHostingTests()
    {
        File.WriteAllText(Path.Combine(_webRoot, "index.html"), IndexHtml);
        Directory.CreateDirectory(Path.Combine(_webRoot, "assets"));
        File.WriteAllText(Path.Combine(_webRoot, "assets", "app.js"), "console.log('app')");

        _client = _factory
            .WithWebHostBuilder(builder => builder.UseSetting(WebHostDefaults.WebRootKey, _webRoot))
            .CreateClient();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
        Directory.Delete(_webRoot, recursive: true);
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/workspaces/3f2a")]
    public async Task Frontend_routes_return_the_index_page(string url)
    {
        var response = await _client.GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(IndexHtml, await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Static_assets_are_served()
    {
        var response = await _client.GetAsync("/assets/app.js");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("console.log('app')", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Unknown_api_paths_are_not_found_instead_of_the_index_page()
    {
        var response = await _client.GetAsync("/api/does-not-exist");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Api_endpoints_still_work_next_to_the_frontend()
    {
        var response = await _client.GetAsync("/health/live");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }
}
