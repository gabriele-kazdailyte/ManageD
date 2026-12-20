using System.Net;
using System.Net.Http.Json;
using ManageD.Api.Dtos;

namespace ManageD.Api.Tests;

public class WorkspacesApiTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;
    private readonly HttpClient _client;

    public WorkspacesApiTests(ManageDFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    private async Task<List<WorkspaceSummary>> ListAsync(Guid userId)
    {
        return (await _client.GetFromJsonAsync<List<WorkspaceSummary>>($"/api/workspaces?userId={userId}"))!;
    }

    [Fact]
    public async Task Create_returns_201_with_the_trimmed_name()
    {
        var aliceId = await _factory.CreateUserAsync("Alice");

        var response = await _client.PostAsJsonAsync("/api/workspaces", new { name = "  Roadmap  ", creatorUserId = aliceId });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var workspace = await response.Content.ReadFromJsonAsync<WorkspaceSummary>();
        Assert.Equal("Roadmap", workspace!.Name);
        Assert.Equal(workspace, Assert.Single(await ListAsync(aliceId)));
    }

    [Fact]
    public async Task Create_for_an_unknown_user_returns_404()
    {
        var response = await _client.PostAsJsonAsync("/api/workspaces", new { name = "Roadmap", creatorUserId = Guid.NewGuid() });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task List_returns_created_and_shared_workspaces_but_not_other_peoples()
    {
        var aliceId = await _factory.CreateUserAsync("Alice");
        var bobId = await _factory.CreateUserAsync("Bob");
        var bobsOwn = await _factory.CreateWorkspaceAsync(bobId);
        var shared = await _factory.CreateWorkspaceAsync(aliceId);
        await _factory.AddMemberAsync(shared, bobId);
        await _factory.CreateWorkspaceAsync(aliceId);

        var workspaces = await ListAsync(bobId);

        Assert.Equal(new HashSet<Guid> { bobsOwn, shared }, workspaces.Select(workspace => workspace.Id).ToHashSet());
    }

    [Fact]
    public async Task List_is_empty_for_a_new_user()
    {
        var aliceId = await _factory.CreateUserAsync("Alice");

        Assert.Empty(await ListAsync(aliceId));
    }

    [Fact]
    public async Task List_for_an_unknown_user_returns_404()
    {
        var response = await _client.GetAsync($"/api/workspaces?userId={Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Members_of_an_unknown_workspace_return_404()
    {
        var response = await _client.GetAsync($"/api/workspaces/{Guid.NewGuid()}/members");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Delete_removes_only_that_workspace()
    {
        var aliceId = await _factory.CreateUserAsync("Alice");
        var deleted = await _factory.CreateWorkspaceAsync(aliceId);
        var kept = await _factory.CreateWorkspaceAsync(aliceId);

        var response = await _client.DeleteAsync($"/api/workspaces/{deleted}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(kept, Assert.Single(await ListAsync(aliceId)).Id);
    }

    [Fact]
    public async Task Delete_of_an_unknown_workspace_returns_404()
    {
        var response = await _client.DeleteAsync($"/api/workspaces/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
