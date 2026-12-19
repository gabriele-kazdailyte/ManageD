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

    private async Task<(Guid AliceId, Guid BobId, Guid WorkspaceId)> ArrangeAsync()
    {
        var aliceId = await _factory.CreateUserAsync("Alice");
        var bobId = await _factory.CreateUserAsync("Bob");
        var workspaceId = await _factory.CreateWorkspaceAsync(aliceId);
        await _factory.AddMemberAsync(workspaceId, bobId);

        return (aliceId, bobId, workspaceId);
    }

    [Fact]
    public async Task Join_create_update_delete_and_leave_are_seen_by_the_other_viewer()
    {
        var (aliceId, bobId, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection();
        await using var bob = _factory.CreateHubConnection();
        await alice.StartAsync();
        await bob.StartAsync();

        var aliceState = await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);
        Assert.Empty(aliceState.Assets);
        Assert.Single(aliceState.Viewers);

        var bobJoined = NextEvent<ViewerSummary>(alice, "UserJoined");
        var bobState = await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, bobId);
        Assert.Equal(2, bobState.Viewers.Count);
        Assert.Equal(bobId, (await bobJoined).UserId);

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
        Assert.Equal(bobId, (await bobLeft).UserId);
    }

    [Fact]
    public async Task CreateAssetAt_stores_the_given_position_and_CreateAsset_means_the_origin()
    {
        var (aliceId, bobId, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection();
        await using var bob = _factory.CreateHubConnection();
        await alice.StartAsync();
        await bob.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);
        await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, bobId);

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
        await _factory.AddMemberAsync(workspaceId, carol);
        await using var late = _factory.CreateHubConnection();
        await late.StartAsync();
        var state = await late.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, carol);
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
        var (aliceId, bobId, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection();
        await using var bob = _factory.CreateHubConnection();
        await alice.StartAsync();
        await bob.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);
        await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, bobId);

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

        var joined = await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);
        var saved = Assert.Single(joined.Assets);
        Assert.Equal(400f, saved.SizeX);
        Assert.Equal(300f, saved.SizeY);
        Assert.Equal(5, saved.ZPos);
    }

    [Fact]
    public async Task A_new_viewer_joining_later_gets_the_existing_assets()
    {
        var (aliceId, bobId, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection();
        await alice.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);
        await alice.InvokeAsync("CreateAsset", workspaceId, "Saved", TemplateType.Todo, (string?)null);

        await using var bob = _factory.CreateHubConnection();
        await bob.StartAsync();
        var state = await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, bobId);

        Assert.Equal("Saved", Assert.Single(state.Assets).Title);
    }

    [Fact]
    public async Task Sticky_note_markdown_is_persisted_and_shared_through_hub_events()
    {
        var (aliceId, bobId, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection();
        await using var bob = _factory.CreateHubConnection();
        await alice.StartAsync();
        await bob.StartAsync();
        await alice.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, aliceId);
        await bob.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, bobId);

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

        var charlieId = await _factory.CreateUserAsync("Charlie");
        await _factory.AddMemberAsync(workspaceId, charlieId);
        await using var charlie = _factory.CreateHubConnection();
        await charlie.StartAsync();
        var state = await charlie.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, charlieId);

        Assert.Equal(markdown, Assert.Single(state.Assets).NoteContent);
    }

    [Fact]
    public async Task A_user_who_is_not_a_member_cannot_join()
    {
        var (_, _, workspaceId) = await ArrangeAsync();
        var strangerId = await _factory.CreateUserAsync("Stranger");
        await using var stranger = _factory.CreateHubConnection();
        await stranger.StartAsync();

        var error = await Assert.ThrowsAsync<HubException>(() =>
            stranger.InvokeAsync<WorkspaceState>("JoinWorkspace", workspaceId, strangerId));

        Assert.Contains("not a member", error.Message);
    }

    [Fact]
    public async Task Creating_an_asset_without_joining_is_rejected()
    {
        var (_, _, workspaceId) = await ArrangeAsync();
        await using var alice = _factory.CreateHubConnection();
        await alice.StartAsync();

        var error = await Assert.ThrowsAsync<HubException>(() =>
            alice.InvokeAsync("CreateAsset", workspaceId, "Nope", TemplateType.Todo, (string?)null));

        Assert.Contains("not joined", error.Message);
    }

    [Fact]
    public async Task Updating_an_unknown_asset_is_rejected()
    {
        await using var alice = _factory.CreateHubConnection();
        await alice.StartAsync();

        var delta = new AssetDelta(null, null, null, "New title");

        await Assert.ThrowsAsync<HubException>(() =>
            alice.InvokeAsync("UpdateAsset", Guid.NewGuid(), delta));
    }

    [Fact]
    public async Task Presets_endpoint_lists_presets_and_the_removed_asset_endpoints_are_gone()
    {
        var client = _factory.CreateClient();

        var presets = await client.GetAsync("/api/assets/presets");
        Assert.Equal(HttpStatusCode.OK, presets.StatusCode);
        Assert.Contains("Daily standup", await presets.Content.ReadAsStringAsync());

        var removed = await client.GetAsync($"/api/assets/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, removed.StatusCode);
    }
}
