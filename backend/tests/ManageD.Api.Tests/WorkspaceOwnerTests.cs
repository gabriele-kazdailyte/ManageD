using System.Net;
using System.Net.Http.Json;
using ManageD.Api.Data;
using ManageD.Api.Dtos;
using ManageD.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ManageD.Api.Tests;

/// <summary>The creator owns a workspace: only they can delete it or add members. Other members get 403.</summary>
public class WorkspaceOwnerTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;

    public WorkspaceOwnerTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    // Alice creates the workspace and adds Bob, so Alice is the owner and Bob a plain member.
    private async Task<(TestUser Owner, TestUser Member, Guid WorkspaceId)> ArrangeAsync()
    {
        var owner = await _factory.CreateUserAsync("Alice");
        var member = await _factory.CreateUserAsync("Bob");
        var workspaceId = await _factory.CreateWorkspaceAsync(owner);
        await _factory.AddMemberAsync(workspaceId, owner, member);

        return (owner, member, workspaceId);
    }

    private static Task<HttpResponseMessage> AddMemberAsync(TestUser addedBy, Guid workspaceId, string username)
    {
        return addedBy.Client.PostAsJsonAsync($"/api/workspaces/{workspaceId}/members", new { username });
    }

    private static async Task<List<MemberSummary>> MembersAsync(TestUser user, Guid workspaceId)
    {
        return (await user.Client.GetFromJsonAsync<List<MemberSummary>>($"/api/workspaces/{workspaceId}/members"))!;
    }

    [Fact]
    public async Task The_creator_is_the_owner()
    {
        var alice = await _factory.CreateUserAsync("Alice");

        var response = await alice.Client.PostAsJsonAsync("/api/workspaces", new { name = "Roadmap" });
        var created = await response.Content.ReadFromJsonAsync<WorkspaceSummary>();
        var listed = await alice.Client.GetFromJsonAsync<List<WorkspaceSummary>>("/api/workspaces");

        Assert.Equal(alice.Id, created!.OwnerId);
        Assert.Equal(alice.Id, Assert.Single(listed!).OwnerId);
    }

    [Fact]
    public async Task The_member_list_marks_only_the_owner()
    {
        var (owner, member, workspaceId) = await ArrangeAsync();

        var members = await MembersAsync(member, workspaceId);

        Assert.True(members.Single(m => m.Id == owner.Id).IsOwner);
        Assert.False(members.Single(m => m.Id == member.Id).IsOwner);
    }

    [Fact]
    public async Task A_member_who_is_not_the_owner_gets_403_when_deleting_and_the_workspace_stays()
    {
        var (owner, member, workspaceId) = await ArrangeAsync();

        var response = await member.Client.DeleteAsync($"/api/workspaces/{workspaceId}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal(WorkspaceService.OwnerOnlyError, problem!.Detail);
        Assert.Equal(2, (await MembersAsync(owner, workspaceId)).Count);
    }

    [Fact]
    public async Task A_member_who_is_not_the_owner_gets_403_when_adding_and_nobody_is_added()
    {
        var (owner, member, workspaceId) = await ArrangeAsync();
        var carol = await _factory.CreateUserAsync("Carol");

        var response = await AddMemberAsync(member, workspaceId, carol.Username);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal(WorkspaceService.OwnerOnlyError, problem!.Detail);
        Assert.DoesNotContain(await MembersAsync(owner, workspaceId), m => m.Id == carol.Id);
    }

    [Fact]
    public async Task The_owner_can_add_members_and_delete_the_workspace()
    {
        var (owner, member, workspaceId) = await ArrangeAsync();
        var carol = await _factory.CreateUserAsync("Carol");

        var added = await AddMemberAsync(owner, workspaceId, carol.Username);
        var deleted = await owner.Client.DeleteAsync($"/api/workspaces/{workspaceId}");

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Empty((await member.Client.GetFromJsonAsync<List<WorkspaceSummary>>("/api/workspaces"))!);
    }

    [Fact]
    public async Task A_non_member_still_gets_404_not_403()
    {
        var (_, _, workspaceId) = await ArrangeAsync();
        var mallory = await _factory.CreateUserAsync("Mallory");

        var deleted = await mallory.Client.DeleteAsync($"/api/workspaces/{workspaceId}");
        var added = await AddMemberAsync(mallory, workspaceId, mallory.Username);

        Assert.Equal(HttpStatusCode.NotFound, deleted.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, added.StatusCode);
    }

    [Fact]
    public async Task Any_member_can_manage_a_workspace_from_before_owners_existed()
    {
        var (owner, member, workspaceId) = await ArrangeAsync();
        using (var scope = _factory.Services.CreateScope())
        {
            // Workspaces created before the owner column have no owner.
            await scope.ServiceProvider.GetRequiredService<ManageDDbContext>().Workspaces
                .Where(w => w.Id == workspaceId)
                .ExecuteUpdateAsync(setters => setters.SetProperty(w => w.OwnerId, (Guid?)null));
        }

        var carol = await _factory.CreateUserAsync("Carol");
        var added = await AddMemberAsync(member, workspaceId, carol.Username);
        var members = await MembersAsync(owner, workspaceId);
        var deleted = await member.Client.DeleteAsync($"/api/workspaces/{workspaceId}");

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        Assert.All(members, m => Assert.False(m.IsOwner));
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
    }
}
