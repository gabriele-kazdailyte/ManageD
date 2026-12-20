using System.Net;
using ManageD.Api.Dtos;
using ManageD.Api.Models;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;

namespace ManageD.Api.Tests;

public class HubIntegrationTests : IClassFixture<ManageDFactory>
{
    private readonly ManageDFactory _factory;

    public HubIntegrationTests(ManageDFactory factory)
    {
        _factory = factory;
    }

    private static Task<T> NextEvent<T>(HubConnection connection, string method)
    {
        var received = new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously);
        connection.On<T>(method, value => received.TrySetResult(value));

        return received.Task.WaitAsync(TimeSpan.FromSeconds(10));
    }

    private async Task<(TestUser Alice, TestUser Bob, Guid WorkspaceId)> ArrangeAsync()
    {
        var alice = await _factory.CreateUserAsync("Alice");
        var bob = await _factory.CreateUserAsync("Bob");
        var workspaceId = await _factory.CreateWorkspaceAsync(alice);
        await _factory.AddMemberAsync(workspaceId, alice, bob);

        return (alice, bob, workspaceId);
    }

    [Fact]
    public async Task Join_create_update_delete_and_leave_are_seen_by_the_other_viewer()
    {
        var (aliceUser, bobUser, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await using var bob = _factory.CreateHubConnection(bobUser);
        await alice.StartAsync();
        await bob.StartAsync();

        var aliceState = await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        Assert.Empty(aliceState.Assets);
        Assert.Single(aliceState.Viewers);

        var bobJoined = NextEvent<ViewerSummary>(alice, "UserJoined");
        var bobState = await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        Assert.Equal(2, bobState.Viewers.Count);
        Assert.Equal(bobUser.Id, (await bobJoined).UserId);

        var created = NextEvent<AssetCreatedEvent>(bob, "AssetCreated");
        await alice.InvokeAsync("CreateAsset", workspaceId, "Groceries", TemplateType.Todo, "Daily standup");
        var asset = (await created).Asset;
        Assert.Equal("Groceries", asset.Title);
        Assert.Equal(4, asset.Items.Count);

        var updated = NextEvent<AssetUpdatedEvent>(bob, "AssetUpdated");
        var delta = new AssetDelta(null, [new TodoItemChange(asset.Items[0].Id, null, true, null)], null);
        await alice.InvokeAsync("UpdateAsset", asset.Id, delta);
        var updateEvent = await updated;
        Assert.Equal(asset.Id, updateEvent.AssetId);
        Assert.True(Assert.Single(updateEvent.Delta.Updated!).IsDone);

        var deleted = NextEvent<AssetDeletedEvent>(bob, "AssetDeleted");
        await alice.InvokeAsync("DeleteAsset", asset.Id);
        Assert.Equal(asset.Id, (await deleted).AssetId);

        var bobLeft = NextEvent<UserLeftNotice>(alice, "UserLeft");
        await bob.StopAsync();
        Assert.Equal(bobUser.Id, (await bobLeft).UserId);
    }

    [Fact]
    public async Task CreateAssetAt_stores_the_given_position_and_CreateAsset_means_the_origin()
    {
        var (aliceUser, bobUser, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await using var bob = _factory.CreateHubConnection(bobUser);
        await alice.StartAsync();
        await bob.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);

        var placed = NextEvent<AssetCreatedEvent>(bob, "AssetCreated");
        await alice.InvokeAsync("CreateAssetAt", workspaceId, "Placed", TemplateType.Todo, (string?)null, -120.5f, 300f);
        var placedAsset = (await placed).Asset;
        Assert.Equal(-120.5f, placedAsset.X);
        Assert.Equal(300f, placedAsset.Y);
        Assert.Equal(0f, placedAsset.SizeX);
        Assert.Equal(0, placedAsset.ZPos);

        // The original four-argument CreateAsset keeps working and places the asset at the origin
        var plain = NextEvent<AssetCreatedEvent>(bob, "AssetCreated");
        await alice.InvokeAsync("CreateAsset", workspaceId, "Plain", TemplateType.Todo, (string?)null);
        var plainAsset = (await plain).Asset;
        Assert.Equal(0f, plainAsset.X);
        Assert.Equal(0f, plainAsset.Y);

        var carol = await _factory.CreateUserAsync("Carol");
        await _factory.AddMemberAsync(workspaceId, aliceUser, carol);
        await using var late = _factory.CreateHubConnection(carol);
        await late.StartAsync();
        var state = await late.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        Assert.Equal(-120.5f, state.Assets.Single(a => a.Title == "Placed").X);
    }

    [Fact]
    public async Task Flow_chart_can_be_created_at_a_position_and_updated_through_the_hub()
    {
        var (aliceId, _, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection();
        await alice.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);

        var created = NextEvent<AssetCreatedEvent>(alice, "AssetCreated");
        await alice.InvokeAsync("CreateAssetAt", workspaceId, "Flow Chart", TemplateType.FlowChart, (string?)null, 100f, 200f);
        var chart = (await created).Asset;

        Assert.Equal(TemplateType.FlowChart, chart.TemplateType);
        Assert.Equal(100f, chart.X);
        Assert.Equal(200f, chart.Y);
        Assert.Empty(chart.Items);

        const string diagram = """{"shapes":[],"lines":[]}""";
        await alice.InvokeAsync("UpdateAsset", chart.Id, new AssetDelta(null, null, null, NoteContent: diagram));
        var state = await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);
        Assert.Equal(diagram, Assert.Single(state.Assets).NoteContent);
    }

    [Fact]
    public async Task Maximum_length_flow_chart_can_be_updated_through_the_hub()
    {
        var (aliceId, _, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection();
        await alice.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);

        var created = NextEvent<AssetCreatedEvent>(alice, "AssetCreated");
        await alice.InvokeAsync("CreateAsset", workspaceId, "Large Flow Chart", TemplateType.FlowChart, (string?)null);
        var chart = (await created).Asset;

        const string prefix = "{\"shapes\":[],\"lines\":[],\"padding\":\"";
        const string suffix = "\"}";
        var diagram = $"{prefix}{new string('x', 50000 - prefix.Length - suffix.Length)}{suffix}";
        Assert.Equal(50000, diagram.Length);

        await alice.InvokeAsync("UpdateAsset", chart.Id, new AssetDelta(null, null, null, NoteContent: diagram));
        var state = await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);

        Assert.Equal(diagram, Assert.Single(state.Assets).NoteContent);
    }

    [Fact]
    public async Task Size_and_z_order_are_persisted_and_broadcast()
    {
        var (aliceUser, bobUser, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await using var bob = _factory.CreateHubConnection(bobUser);
        await alice.StartAsync();
        await bob.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);

        var created = NextEvent<AssetCreatedEvent>(bob, "AssetCreated");
        await alice.InvokeAsync("CreateAsset", workspaceId, "Card", TemplateType.Todo, (string?)null);
        var asset = (await created).Asset;

        var updated = NextEvent<AssetUpdatedEvent>(bob, "AssetUpdated");
        await alice.InvokeAsync("UpdateAsset", asset.Id, new AssetDelta(null, null, null, SizeX: 400f, SizeY: 300f, ZPos: 5));
        var delta = (await updated).Delta;
        Assert.Equal(400f, delta.SizeX);
        Assert.Equal(300f, delta.SizeY);
        Assert.Equal(5, delta.ZPos);

        await Assert.ThrowsAsync<HubException>(() =>
            alice.InvokeAsync("UpdateAsset", asset.Id, new AssetDelta(null, null, null, SizeX: 50f)));

        var joined = await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        var saved = Assert.Single(joined.Assets);
        Assert.Equal(400f, saved.SizeX);
        Assert.Equal(300f, saved.SizeY);
        Assert.Equal(5, saved.ZPos);
    }

    [Fact]
    public async Task A_new_viewer_joining_later_gets_the_existing_assets()
    {
        var (aliceUser, bobUser, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await alice.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        await alice.InvokeAsync("CreateAsset", workspaceId, "Saved", TemplateType.Todo, (string?)null);

        await using var bob = _factory.CreateHubConnection(bobUser);
        await bob.StartAsync();
        var state = await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);

        Assert.Equal("Saved", Assert.Single(state.Assets).Title);
    }

    [Fact]
    public async Task Sticky_note_markdown_is_persisted_and_shared_through_hub_events()
    {
        var (aliceUser, bobUser, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await using var bob = _factory.CreateHubConnection(bobUser);
        await alice.StartAsync();
        await bob.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);

        var created = NextEvent<AssetCreatedEvent>(bob, "AssetCreated");
        await alice.InvokeAsync("CreateAsset", workspaceId, "Sticky Note", TemplateType.Note, (string?)null);
        var note = (await created).Asset;
        Assert.Equal(TemplateType.Note, note.TemplateType);
        Assert.Empty(note.Items);
        Assert.Empty(note.NoteContent);

        const string markdown = "# Shared note\n\n**Remember this**";
        var updated = NextEvent<AssetUpdatedEvent>(bob, "AssetUpdated");
        await alice.InvokeAsync(
            "UpdateAsset",
            note.Id,
            new AssetDelta(null, null, null, NoteContent: markdown));
        Assert.Equal(markdown, (await updated).Delta.NoteContent);

        var charlieUser = await _factory.CreateUserAsync("Charlie");
        await _factory.AddMemberAsync(workspaceId, aliceUser, charlieUser);
        await using var charlie = _factory.CreateHubConnection(charlieUser);
        await charlie.StartAsync();
        var state = await charlie.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);

        Assert.Equal(markdown, Assert.Single(state.Assets).NoteContent);
    }

    [Fact]
    public async Task A_user_who_is_not_a_member_cannot_join()
    {
        var (_, _, workspaceId) = await ArrangeAsync();
        var strangerUser = await _factory.CreateUserAsync("Stranger");
        await using var stranger = _factory.CreateHubConnection(strangerUser);
        await stranger.StartAsync();

        var error = await Assert.ThrowsAsync<HubException>(() =>
            stranger.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId));

        Assert.Contains("not a member", error.Message);
    }

    [Fact]
    public async Task A_connection_without_a_session_is_refused()
    {
        await using var anonymous = _factory.CreateHubConnection();

        var error = await Assert.ThrowsAsync<HttpRequestException>(() => anonymous.StartAsync());

        Assert.Equal(HttpStatusCode.Unauthorized, error.StatusCode);
    }

    [Fact]
    public async Task Naming_another_user_when_joining_does_not_work()
    {
        var (aliceUser, _, workspaceId) = await ArrangeAsync();
        var strangerUser = await _factory.CreateUserAsync("Stranger");
        await using var stranger = _factory.CreateHubConnection(strangerUser);
        await stranger.StartAsync();

        // Before sessions, JoinWorkspace took the user's ID, so this joined as Alice. Now there is nothing to pass.
        await Assert.ThrowsAsync<HubException>(() =>
            stranger.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceUser.Id));
        var error = await Assert.ThrowsAsync<HubException>(() =>
            stranger.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId));

        Assert.Contains("not a member", error.Message);
    }

    [Fact]
    public async Task Creating_an_asset_without_joining_is_rejected()
    {
        var (aliceUser, _, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await alice.StartAsync();

        var error = await Assert.ThrowsAsync<HubException>(() =>
            alice.InvokeAsync("CreateAsset", workspaceId, "Nope", TemplateType.Todo, (string?)null));

        Assert.Contains("not joined", error.Message);
    }

    [Fact]
    public async Task Updating_an_unknown_asset_is_rejected()
    {
        var aliceUser = await _factory.CreateUserAsync("Alice");
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await alice.StartAsync();

        var delta = new AssetDelta(null, null, null, "New title");

        await Assert.ThrowsAsync<HubException>(() =>
            alice.InvokeAsync("UpdateAsset", Guid.NewGuid(), delta));
    }

    [Fact]
    public async Task Deleting_an_unknown_asset_is_rejected()
    {
        var aliceUser = await _factory.CreateUserAsync("Alice");
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await alice.StartAsync();

        var error = await Assert.ThrowsAsync<HubException>(() => alice.InvokeAsync("DeleteAsset", Guid.NewGuid()));

        Assert.Contains("was not found", error.Message);
    }

    [Theory]
    [InlineData("   ", TemplateType.Todo, null, "Title can't be empty.")]
    [InlineData("Groceries", TemplateType.Todo, "No such preset", "Unknown preset 'No such preset'.")]
    [InlineData("Memo", TemplateType.Note, "Daily standup", "can't be filled from a to-do preset")]
    public async Task Creating_an_invalid_asset_is_rejected_with_the_reason(
        string title,
        TemplateType templateType,
        string? presetName,
        string reason)
    {
        var (aliceUser, _, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await alice.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);

        var error = await Assert.ThrowsAsync<HubException>(() =>
            alice.InvokeAsync("CreateAsset", workspaceId, title, templateType, presetName));

        Assert.Contains(reason, error.Message);
        var state = await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        Assert.Empty(state.Assets);
    }

    [Fact]
    public async Task An_asset_title_can_be_200_characters_but_not_longer()
    {
        var (aliceUser, _, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await alice.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        var longest = new string('a', 200);

        await alice.InvokeAsync("CreateAsset", workspaceId, longest, TemplateType.Todo, (string?)null);
        var error = await Assert.ThrowsAsync<HubException>(() =>
            alice.InvokeAsync("CreateAsset", workspaceId, longest + "a", TemplateType.Todo, (string?)null));

        Assert.Contains("longer than 200", error.Message);
        var state = await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        Assert.Equal(longest, Assert.Single(state.Assets).Title);
    }

    [Fact]
    public async Task Others_see_a_user_leave_only_when_their_last_tab_leaves()
    {
        var (aliceUser, bobUser, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await using var firstTab = _factory.CreateHubConnection(bobUser);
        await using var secondTab = _factory.CreateHubConnection(bobUser);
        await alice.StartAsync();
        await firstTab.StartAsync();
        await secondTab.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        await firstTab.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        await secondTab.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);
        var bobLeft = NextEvent<UserLeftNotice>(alice, "UserLeft");

        await firstTab.InvokeAsync("LeaveWorkspace", workspaceId);
        var nextEvent = NextEvent<AssetCreatedEvent>(alice, "AssetCreated");
        await secondTab.InvokeAsync("CreateAsset", workspaceId, "Still here", TemplateType.Todo, (string?)null);
        await nextEvent;
        Assert.False(bobLeft.IsCompleted);

        await secondTab.InvokeAsync("LeaveWorkspace", workspaceId);
        Assert.Equal(bobUser.Id, (await bobLeft).UserId);
    }

    [Fact]
    public async Task After_leaving_a_workspace_its_assets_cannot_be_changed()
    {
        var (aliceUser, _, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection(aliceUser);
        await alice.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId);

        await alice.InvokeAsync("LeaveWorkspace", workspaceId);

        var error = await Assert.ThrowsAsync<HubException>(() =>
            alice.InvokeAsync("CreateAsset", workspaceId, "Too late", TemplateType.Todo, (string?)null));
        Assert.Contains("not joined", error.Message);
    }

    [Fact]
    public async Task Presets_endpoint_lists_presets_and_the_removed_asset_endpoints_are_gone()
    {
        var client = (await _factory.CreateUserAsync("Alice")).Client;

        var presets = await client.GetAsync("/api/assets/presets");
        Assert.Equal(HttpStatusCode.OK, presets.StatusCode);
        Assert.Contains("Daily standup", await presets.Content.ReadAsStringAsync());

        var removed = await client.GetAsync($"/api/assets/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, removed.StatusCode);
    }
}
