using System.Net;
using Microsoft.AspNetCore.Hosting;

namespace ManageD.Api.Tests;

public class HealthTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;

    public HealthTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    [Theory]
    [InlineData("/health/live")]
    [InlineData("/health/ready")]
    public async Task Health_endpoints_report_healthy_when_everything_works(string url)
    {
        var response = await _factory.CreateClient().GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Without_a_database_the_app_is_live_but_not_ready()
    {
        using var factory = new ManageDFactory();
        using var withoutDatabase = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Database:MigrateOnStartup", "false");
            builder.UseSetting("ConnectionStrings:DefaultConnection", "Data Source=missing.db;Mode=ReadOnly");
        });
        var client = withoutDatabase.CreateClient();

        var live = await client.GetAsync("/health/live");
        var ready = await client.GetAsync("/health/ready");

        Assert.Equal(HttpStatusCode.OK, live.StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, ready.StatusCode);
        Assert.Equal("Unhealthy", await ready.Content.ReadAsStringAsync());
    }
}
