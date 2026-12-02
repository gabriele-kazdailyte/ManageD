using System.Net;
using System.Net.Http.Json;
using ManageD.Api.Data;
using ManageD.Api.Dtos;
using ManageD.Api.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ManageD.Api.Tests;

public class SessionApiTests : IClassFixture<ManageDFactory>
{
    private const string Password = "correct horse battery";

    private readonly ManageDFactory _factory;

    public SessionApiTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    private static string NewUsername() => $"session_{Guid.NewGuid():N}"[..20];

    // A client that keeps cookies between requests, like a browser.
    private HttpClient NewBrowser() => _factory.CreateClient();

    // A client that ignores cookies, so a test can read Set-Cookie or send a cookie by hand.
    private HttpClient NewRawClient() => _factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });

    private static Task<HttpResponseMessage> RegisterAsync(HttpClient client, string username)
    {
        return client.PostAsJsonAsync("/api/users", new { username, password = Password, displayName = "Alice" });
    }

    private static string SessionCookieHeader(HttpResponseMessage response)
    {
        var cookies = response.Headers.TryGetValues("Set-Cookie", out var values) ? values : [];
        return Assert.Single(cookies, cookie => cookie.StartsWith($"{SessionCookie.Name}=", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Me_without_a_session_returns_401()
    {
        var response = await NewBrowser().GetAsync("/api/users/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Register_logs_the_new_user_in()
    {
        var browser = NewBrowser();
        var registered = await RegisterAsync(browser, NewUsername());
        var user = await registered.Content.ReadFromJsonAsync<UserSummary>();

        var me = await browser.GetFromJsonAsync<UserSummary>("/api/users/me");

        Assert.Equal(user, me);
    }

    [Fact]
    public async Task Session_cookie_is_http_only_same_site_strict_and_persistent()
    {
        var response = await RegisterAsync(NewRawClient(), NewUsername());

        var cookie = SessionCookieHeader(response).ToLowerInvariant();
        Assert.Contains("httponly", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.Contains("expires=", cookie);
    }

    [Fact]
    public async Task Login_starts_a_session_for_that_user()
    {
        var username = NewUsername();
        var registered = await RegisterAsync(NewRawClient(), username);
        var user = await registered.Content.ReadFromJsonAsync<UserSummary>();
        var browser = NewBrowser();

        var login = await browser.PostAsJsonAsync("/api/users/login", new { username = username.ToUpperInvariant(), password = Password });
        var me = await browser.GetFromJsonAsync<UserSummary>("/api/users/me");

        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        Assert.Equal(user, me);
    }

    [Fact]
    public async Task Failed_login_sets_no_cookie()
    {
        var username = NewUsername();
        await RegisterAsync(NewRawClient(), username);

        var response = await NewRawClient().PostAsJsonAsync("/api/users/login", new { username, password = "wrong password" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Logout_ends_the_session()
    {
        var browser = NewBrowser();
        await RegisterAsync(browser, NewUsername());

        var logout = await browser.PostAsync("/api/users/logout", null);
        var me = await browser.GetAsync("/api/users/me");

        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, me.StatusCode);
    }

    [Fact]
    public async Task Logout_without_a_session_still_succeeds()
    {
        var response = await NewBrowser().PostAsync("/api/users/logout", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Me_rejects_a_forged_cookie()
    {
        var client = NewRawClient();
        client.DefaultRequestHeaders.Add("Cookie", $"{SessionCookie.Name}=not-a-real-session");

        var response = await client.GetAsync("/api/users/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_ends_the_session_of_a_deleted_user()
    {
        var registered = await RegisterAsync(NewRawClient(), NewUsername());
        var cookie = SessionCookieHeader(registered).Split(';')[0];
        var user = await registered.Content.ReadFromJsonAsync<UserSummary>();

        using (var scope = _factory.Services.CreateScope())
        {
            var dbContext = scope.ServiceProvider.GetRequiredService<ManageDDbContext>();
            await dbContext.Users.Where(u => u.Id == user!.Id).ExecuteDeleteAsync();
        }

        var client = NewRawClient();
        client.DefaultRequestHeaders.Add("Cookie", cookie);
        var response = await client.GetAsync("/api/users/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        // The server tells the browser to drop the cookie by giving it an expiry date in the past.
        Assert.Contains("expires=Thu, 01 Jan 1970", SessionCookieHeader(response), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task User_route_only_matches_ids()
    {
        var response = await NewBrowser().GetAsync("/api/users/not-an-id");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
