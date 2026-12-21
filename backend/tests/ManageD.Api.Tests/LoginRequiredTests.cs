using System.Net;
using System.Net.Http.Json;

namespace ManageD.Api.Tests;

/// <summary>Everything needs a session except what someone has to reach before logging in.</summary>
public class LoginRequiredTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;

    public LoginRequiredTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    [Theory]
    [InlineData("GET", "/api/workspaces")]
    [InlineData("POST", "/api/workspaces")]
    [InlineData("GET", "/api/workspaces/00000000-0000-0000-0000-000000000001/members")]
    [InlineData("POST", "/api/workspaces/00000000-0000-0000-0000-000000000001/members")]
    [InlineData("DELETE", "/api/workspaces/00000000-0000-0000-0000-000000000001")]
    [InlineData("GET", "/api/assets/presets")]
    [InlineData("GET", "/api/users/me")]
    [InlineData("GET", "/api/users/00000000-0000-0000-0000-000000000001")]
    [InlineData("POST", "/hubs/workspace/negotiate?negotiateVersion=1")]
    public async Task Without_a_session_the_answer_is_401(string method, string url)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), url);
        if (method == "POST")
        {
            request.Content = JsonContent.Create(new { name = "Roadmap", username = "alice" });
        }

        var response = await _factory.CreateAnonymousClient().SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Register_login_and_logout_work_without_a_session()
    {
        var client = _factory.CreateAnonymousClient();
        var username = $"open_{Guid.NewGuid():N}"[..20];
        var credentials = new { username, password = ManageDFactory.TestPassword };

        var register = await client.PostAsJsonAsync("/api/users", new { username, password = ManageDFactory.TestPassword, displayName = "Alice" });
        var login = await client.PostAsJsonAsync("/api/users/login", credentials);
        var logout = await client.PostAsync("/api/users/logout", null);

        Assert.Equal(HttpStatusCode.Created, register.StatusCode);
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
    }

    [Theory]
    [InlineData("/health/live")]
    [InlineData("/health/ready")]
    public async Task Health_checks_work_without_a_session(string url)
    {
        var response = await _factory.CreateAnonymousClient().GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_api_paths_are_404_not_401()
    {
        var response = await _factory.CreateAnonymousClient().GetAsync("/api/does-not-exist");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
