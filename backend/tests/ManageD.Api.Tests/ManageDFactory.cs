using System.Net.Http.Json;
using System.Text.Json.Serialization;
using ManageD.Api.Dtos;
using ManageD.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.DependencyInjection;

namespace ManageD.Api.Tests;

/// <summary>The real app running in memory, with its own in-memory SQLite database.</summary>
public sealed class ManageDFactory : WebApplicationFactory<Program>
{
    // A named in-memory database that every connection of the app can see while the keeper stays open
    private readonly string _connectionString = $"Data Source=test-{Guid.NewGuid():N};Mode=Memory;Cache=Shared";
    private readonly SqliteConnection _keeper;

    public ManageDFactory()
    {
        _keeper = new SqliteConnection(_connectionString);
        _keeper.Open();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:DefaultConnection", _connectionString);
        // Every test request comes from the same address, so the normal per-IP limits would trip across tests.
        builder.UseSetting("RateLimits:Login:PermitLimit", "10000");
        builder.UseSetting("RateLimits:Register:PermitLimit", "10000");
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);

        if (disposing)
        {
            _keeper.Dispose();
        }
    }

    // Passing a user connects with their session cookie; leaving it out connects without one, which the hub refuses.
    public HubConnection CreateHubConnection(TestUser? user = null)
    {
        var server = Server;

        return new HubConnectionBuilder()
            .WithUrl(new Uri(server.BaseAddress, "/hubs/workspace"), options =>
            {
                options.HttpMessageHandlerFactory = _ => server.CreateHandler();
                options.Transports = HttpTransportType.LongPolling;

                if (user is not null)
                {
                    options.Headers["Cookie"] = user.SessionCookie;
                }
            })
            .AddJsonProtocol(options => options.PayloadSerializerOptions.Converters.Add(
                new JsonStringEnumConverter(allowIntegerValues: false)))
            .Build();
    }

    public const string TestPassword = "correct horse battery";

    // A client with no session that never stores cookies, so a test can read Set-Cookie or check what needs a login.
    public HttpClient CreateAnonymousClient()
    {
        return CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });
    }

    // The "name=value" part of the session cookie a response sets, ready to send back in a Cookie header.
    public static string ReadSessionCookie(HttpResponseMessage response)
    {
        var cookies = response.Headers.TryGetValues("Set-Cookie", out var values) ? values : [];
        var cookie = cookies.Single(value => value.StartsWith($"{SessionCookie.Name}=", StringComparison.Ordinal));

        return cookie.Split(';')[0];
    }

    // Registers a user with a unique generated username, so tests can reuse display names like "Alice".
    // The returned user's Client is logged in as them.
    public async Task<TestUser> CreateUserAsync(string displayName)
    {
        // Below the 32-character limit, so tests can still pad it with spaces or capitalize it.
        var username = $"user_{Guid.NewGuid():N}"[..24];
        var response = await CreateAnonymousClient()
            .PostAsJsonAsync("/api/users", new { username, password = TestPassword, displayName });
        response.EnsureSuccessStatusCode();

        var user = (await response.Content.ReadFromJsonAsync<UserSummary>())!;
        var sessionCookie = ReadSessionCookie(response);
        var client = CreateAnonymousClient();
        client.DefaultRequestHeaders.Add("Cookie", sessionCookie);

        return new TestUser(user.Id, user.Username, user.DisplayName, sessionCookie, client);
    }

    public async Task<Guid> CreateWorkspaceAsync(TestUser creator)
    {
        var response = await creator.Client.PostAsJsonAsync("/api/workspaces", new { name = "Test workspace" });
        response.EnsureSuccessStatusCode();

        var workspace = await response.Content.ReadFromJsonAsync<WorkspaceSummary>();
        return workspace!.Id;
    }

    // Only members can add members, so addedBy must already be one.
    public async Task AddMemberAsync(Guid workspaceId, TestUser addedBy, TestUser member)
    {
        var response = await addedBy.Client.PostAsJsonAsync(
            $"/api/workspaces/{workspaceId}/members",
            new { username = member.Username });
        response.EnsureSuccessStatusCode();
    }
}
