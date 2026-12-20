using System.Net;
using System.Net.Http.Json;
using ManageD.Api.Data;
using ManageD.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ManageD.Api.Tests;

public class WorkspacesApiTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;

    public WorkspacesApiTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    private static async Task<List<WorkspaceSummary>> ListAsync(TestUser user)
    {
        return (await user.Client.GetFromJsonAsync<List<WorkspaceSummary>>("/api/workspaces"))!;
    }

    [Fact]
    public async Task Create_returns_201_with_the_trimmed_name()
    {
        var alice = await _factory.CreateUserAsync("Alice");

        var response = await alice.Client.PostAsJsonAsync("/api/workspaces", new { name = "  Roadmap  " });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var workspace = await response.Content.ReadFromJsonAsync<WorkspaceSummary>();
        Assert.Equal("Roadmap", workspace!.Name);
        Assert.Equal(workspace, Assert.Single(await ListAsync(alice)));
    }

    [Fact]
    public async Task Create_is_for_the_logged_in_user_whatever_the_body_says()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");

        // creatorUserId was how the client named the creator before sessions; it's now ignored.
        var response = await alice.Client.PostAsJsonAsync("/api/workspaces", new { name = "Roadmap", creatorUserId = bob.Id });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Single(await ListAsync(alice));
        Assert.Empty(await ListAsync(bob));
    }

    [Fact]
    public async Task Create_for_a_session_whose_user_was_deleted_returns_404()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        using (var scope = _factory.Services.CreateScope())
        {
            await scope.ServiceProvider.GetRequiredService<ManageDDbContext>()
                .Users.Where(user => user.Id == alice.Id).ExecuteDeleteAsync();
        }

        var response = await alice.Client.PostAsJsonAsync("/api/workspaces", new { name = "Roadmap" });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task List_returns_created_and_shared_workspaces_but_not_other_peoples()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");
        var bobsOwn = await _factory.CreateWorkspaceAsync(bob);
        var shared = await _factory.CreateWorkspaceAsync(alice);
        await _factory.AddMemberAsync(shared, alice, bob);
        await _factory.CreateWorkspaceAsync(alice);

        var workspaces = await ListAsync(bob);

        Assert.Equal(new HashSet<Guid> { bobsOwn, shared }, workspaces.Select(workspace => workspace.Id).ToHashSet());
    }

    [Fact]
    public async Task List_is_empty_for_a_new_user()
    {
        var alice = await _factory.CreateUserAsync("Alice");

        Assert.Empty(await ListAsync(alice));
    }

    [Fact]
    public async Task List_ignores_a_userId_in_the_query()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");
        await _factory.CreateWorkspaceAsync(alice);

        var workspaces = await bob.Client.GetFromJsonAsync<List<WorkspaceSummary>>($"/api/workspaces?userId={alice.Id}");

        Assert.Empty(workspaces!);
    }

    [Fact]
    public async Task Members_lists_everyone_in_the_workspace_for_a_member()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);
        await _factory.AddMemberAsync(workspaceId, alice, bob);

        var members = await bob.Client.GetFromJsonAsync<List<MemberSummary>>($"/api/workspaces/{workspaceId}/members");

        Assert.Equal(new HashSet<Guid> { alice.Id, bob.Id }, members!.Select(member => member.Id).ToHashSet());
    }

    [Fact]
    public async Task Members_of_an_unknown_workspace_return_404()
    {
        var alice = await _factory.CreateUserAsync("Alice");

        var response = await alice.Client.GetAsync($"/api/workspaces/{Guid.NewGuid()}/members");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Members_of_someone_elses_workspace_return_the_same_404()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var mallory = await _factory.CreateUserAsync("Mallory");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);

        var response = await mallory.Client.GetAsync($"/api/workspaces/{workspaceId}/members");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Delete_removes_only_that_workspace()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var deleted = await _factory.CreateWorkspaceAsync(alice);
        var kept = await _factory.CreateWorkspaceAsync(alice);

        var response = await alice.Client.DeleteAsync($"/api/workspaces/{deleted}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(kept, Assert.Single(await ListAsync(alice)).Id);
    }

    [Fact]
    public async Task Any_member_can_delete_the_workspace()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);
        await _factory.AddMemberAsync(workspaceId, alice, bob);

        var response = await bob.Client.DeleteAsync($"/api/workspaces/{workspaceId}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await ListAsync(alice));
    }

    [Fact]
    public async Task Delete_of_an_unknown_workspace_returns_404()
    {
        var alice = await _factory.CreateUserAsync("Alice");

        var response = await alice.Client.DeleteAsync($"/api/workspaces/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Delete_of_someone_elses_workspace_returns_404_and_keeps_it()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var mallory = await _factory.CreateUserAsync("Mallory");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);

        var response = await mallory.Client.DeleteAsync($"/api/workspaces/{workspaceId}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(workspaceId, Assert.Single(await ListAsync(alice)).Id);
    }
}
