using System.Net;
using System.Net.Http.Json;
using ManageD.Api.Dtos;
using Microsoft.AspNetCore.Mvc;

namespace ManageD.Api.Tests;

public class WorkspaceMembersApiTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;

    public WorkspaceMembersApiTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    private static Task<HttpResponseMessage> AddMemberAsync(TestUser addedBy, Guid workspaceId, string username)
    {
        return addedBy.Client.PostAsJsonAsync($"/api/workspaces/{workspaceId}/members", new { username });
    }

    [Fact]
    public async Task Add_member_by_username_returns_201_and_the_member()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);

        var response = await AddMemberAsync(alice, workspaceId, bob.Username);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var member = await response.Content.ReadFromJsonAsync<MemberSummary>();
        Assert.Equal(new MemberSummary(bob.Id, "Bob", IsOwner: false), member);

        var members = await alice.Client
            .GetFromJsonAsync<List<MemberSummary>>($"/api/workspaces/{workspaceId}/members");
        Assert.Contains(members!, m => m.Id == bob.Id);
    }

    [Fact]
    public async Task Add_member_ignores_case_and_surrounding_spaces()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);

        var response = await AddMemberAsync(alice, workspaceId, $"  {bob.Username.ToUpperInvariant()}  ");

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var member = await response.Content.ReadFromJsonAsync<MemberSummary>();
        Assert.Equal(bob.Id, member!.Id);
    }

    [Fact]
    public async Task Adding_an_existing_member_again_returns_200()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);
        await AddMemberAsync(alice, workspaceId, bob.Username);

        var response = await AddMemberAsync(alice, workspaceId, bob.Username);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var member = await response.Content.ReadFromJsonAsync<MemberSummary>();
        Assert.Equal(bob.Id, member!.Id);
    }

    [Fact]
    public async Task Add_member_with_an_unknown_username_returns_404_with_a_reason()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);

        var response = await AddMemberAsync(alice, workspaceId, "nobody_by_this_name");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal("No user with that username exists.", problem!.Detail);
    }

    [Fact]
    public async Task Add_member_to_an_unknown_workspace_returns_404_with_a_reason()
    {
        var bob = await _factory.CreateUserAsync("Bob");

        var response = await AddMemberAsync(bob, Guid.NewGuid(), bob.Username);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal("Workspace not found.", problem!.Detail);
    }

    [Fact]
    public async Task A_non_member_cannot_add_anyone_and_gets_the_same_404_as_a_missing_workspace()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var mallory = await _factory.CreateUserAsync("Mallory");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);

        var response = await AddMemberAsync(mallory, workspaceId, mallory.Username);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal("Workspace not found.", problem!.Detail);
        var members = await alice.Client.GetFromJsonAsync<List<MemberSummary>>($"/api/workspaces/{workspaceId}/members");
        Assert.DoesNotContain(members!, member => member.Id == mallory.Id);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Add_member_without_a_username_returns_400(string username)
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);

        var response = await AddMemberAsync(alice, workspaceId, username);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Add_member_with_a_too_long_username_returns_400()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);

        var response = await AddMemberAsync(alice, workspaceId, new string('a', 33));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
