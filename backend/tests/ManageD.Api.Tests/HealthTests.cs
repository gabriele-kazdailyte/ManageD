using System.Net;

namespace ManageD.Api.Tests;

public class HealthTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;

    public HealthTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Health_reports_healthy_when_the_database_works()
    {
        var response = await _factory.CreateClient().GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }
}
