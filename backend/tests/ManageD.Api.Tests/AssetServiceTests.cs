using ManageD.Api.Common;
using ManageD.Api.Data;
using ManageD.Api.Dtos;
using ManageD.Api.Models;
using ManageD.Api.Services;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Testing;

namespace ManageD.Api.Tests;

public class AssetServiceTests : IDisposable
{
    private readonly SqliteTestDb _db = new();
    private readonly FakeLogger<AssetService> _logger = new();

    public void Dispose() => _db.Dispose();

    private sealed class FlakyStore : IAssetStore
    {
        private readonly IAssetStore _inner;
        private readonly ManageDDbContext _context;
        private int _failuresLeft;

        public FlakyStore(IAssetStore inner, ManageDDbContext context, int failures)
        {
            _inner = inner;
            _context = context;
            _failuresLeft = failures;
        }

        public int SaveCalls { get; private set; }

        public Task<AssetSnapshot> AddAsync(Asset asset, CancellationToken ct) => _inner.AddAsync(asset, ct);
        public Task<IReadOnlyList<AssetSnapshot>> GetWorkspaceAssetsAsync(Guid id, CancellationToken ct) => _inner.GetWorkspaceAssetsAsync(id, ct);
        public Task<AssetSnapshot?> GetAsync(Guid id, CancellationToken ct) => _inner.GetAsync(id, ct);
        public Task<bool> RemoveAsync(Guid id, CancellationToken ct) => _inner.RemoveAsync(id, ct);
        public Task<Asset?> GetForUpdateAsync(Guid id, CancellationToken ct) => _inner.GetForUpdateAsync(id, ct);
        public Task<Guid?> GetWorkspaceIdAsync(Guid id, CancellationToken ct) => _inner.GetWorkspaceIdAsync(id, ct);
        public Task<bool> WorkspaceExistsAsync(Guid id, CancellationToken ct) => _inner.WorkspaceExistsAsync(id, ct);

        public Task SaveAsync(Asset asset, CancellationToken ct)
        {
            SaveCalls++;
            if (_failuresLeft-- > 0)
            {
                // Same as the real store: drop the stale tracked copy before reporting the conflict.
                _context.ChangeTracker.Clear();
                throw new ConcurrencyConflictException();
            }

            return _inner.SaveAsync(asset, ct);
        }
    }

    private sealed class FakePresets : IPresetCatalog
    {
        public Task<List<PresetInfo>> GetInfosAsync(CancellationToken cancellationToken) =>
            Task.FromResult(new List<PresetInfo> { new("Standup", 2) });

        public Task<TodoPreset?> FindAsync(string name, CancellationToken cancellationToken) =>
            Task.FromResult(name == "Standup" ? new TodoPreset("Standup", ["Yesterday", "Today"]) : null);
    }

    private AssetService CreateService(IAssetStore store) => new(store, new FakePresets(), _logger);

    private async Task<(AssetService Service, Guid WorkspaceId)> ArrangeEmptyWorkspaceAsync()
    {
        var context = _db.CreateContext();
        var workspace = new Workspace { Id = Guid.NewGuid(), Name = "w", CreatedAt = DateTime.UtcNow };
        context.Workspaces.Add(workspace);
        await context.SaveChangesAsync();
        return (CreateService(new EfAssetStore(context)), workspace.Id);
    }

    private async Task<(AssetService Service, FlakyStore Store, Guid AssetId)> ArrangeAsync(int failures)
    {
        var context = _db.CreateContext();
        var workspace = new Workspace { Id = Guid.NewGuid(), Name = "w", CreatedAt = DateTime.UtcNow };
        context.Workspaces.Add(workspace);
        await context.SaveChangesAsync();

        var store = new FlakyStore(new EfAssetStore(context), context, failures);
        var service = CreateService(store);
        var created = await service.CreateAsync("t", workspace.Id, cancellationToken: CancellationToken.None);
        return (service, store, created.Id);
    }

    [Fact]
    public async Task Retries_once_after_a_conflict_and_succeeds()
    {
        var (service, store, assetId) = await ArrangeAsync(failures: 1);
        var delta = new AssetDelta([new TodoItemDto(Guid.NewGuid(), "x", false, 0)], null, null);

        var applied = await service.ApplyDeltaAsync(assetId, delta, CancellationToken.None);

        Assert.Single(applied.Added!);
        Assert.Equal(2, store.SaveCalls);
    }

    [Fact]
    public async Task Gives_up_after_the_second_conflict()
    {
        var (service, _, assetId) = await ArrangeAsync(failures: 2);
        var delta = new AssetDelta([new TodoItemDto(Guid.NewGuid(), "x", false, 0)], null, null);

        await Assert.ThrowsAsync<ConcurrencyConflictException>(() =>
            service.ApplyDeltaAsync(assetId, delta, CancellationToken.None));
    }

    [Fact]
    public async Task Unknown_asset_throws_AssetNotFound()
    {
        var (service, _, _) = await ArrangeAsync(failures: 0);

        await Assert.ThrowsAsync<AssetNotFoundException>(() =>
            service.ApplyDeltaAsync(Guid.NewGuid(), new AssetDelta(null, null, null), CancellationToken.None));
    }

    [Fact]
    public async Task Creating_in_an_unknown_workspace_throws_WorkspaceNotFound()
    {
        var (service, _, _) = await ArrangeAsync(failures: 0);

        await Assert.ThrowsAsync<WorkspaceNotFoundException>(() =>
            service.CreateAsync("t", Guid.NewGuid(), cancellationToken: CancellationToken.None));
    }

    [Fact]
    public async Task Flow_chart_assets_start_with_empty_content_and_no_items()
    {
        var context = _db.CreateContext();
        var workspace = new Workspace { Id = Guid.NewGuid(), Name = "w", CreatedAt = DateTime.UtcNow };
        context.Workspaces.Add(workspace);
        await context.SaveChangesAsync();
        var service = CreateService(new EfAssetStore(context));

        var chart = await service.CreateAsync("Flow Chart", workspace.Id, TemplateType.FlowChart, cancellationToken: CancellationToken.None);

        Assert.Equal(TemplateType.FlowChart, chart.TemplateType);
        Assert.Empty(chart.NoteContent);
        Assert.Empty(chart.Items);
    }

    [Fact]
    public async Task New_assets_are_created_on_top_of_their_workspace()
    {
        var context = _db.CreateContext();
        var workspace = new Workspace { Id = Guid.NewGuid(), Name = "w", CreatedAt = DateTime.UtcNow };
        var other = new Workspace { Id = Guid.NewGuid(), Name = "o", CreatedAt = DateTime.UtcNow };
        context.Workspaces.AddRange(workspace, other);
        await context.SaveChangesAsync();
        var service = CreateService(new EfAssetStore(context));

        var first = await service.CreateAsync("a", workspace.Id, cancellationToken: CancellationToken.None);
        var second = await service.CreateAsync("b", workspace.Id, cancellationToken: CancellationToken.None);
        await service.ApplyDeltaAsync(first.Id, new AssetDelta(null, null, null, ZPos: 7), CancellationToken.None);
        var third = await service.CreateAsync("c", workspace.Id, cancellationToken: CancellationToken.None);
        var elsewhere = await service.CreateAsync("d", other.Id, cancellationToken: CancellationToken.None);

        Assert.Equal(0, first.ZPos);
        Assert.Equal(1, second.ZPos);
        Assert.Equal(8, third.ZPos);
        Assert.Equal(0, elsewhere.ZPos);
    }

    [Theory]
    [InlineData("   ", 0f, "Title can't be empty.")]
    [InlineData("ok", float.NaN, "Asset coordinates must be finite numbers.")]
    [InlineData("ok", float.PositiveInfinity, "Asset coordinates must be finite numbers.")]
    public async Task Invalid_new_assets_are_rejected_and_not_saved(string title, float x, string reason)
    {
        var (service, workspaceId) = await ArrangeEmptyWorkspaceAsync();

        var error = await Assert.ThrowsAsync<InvalidRequestException>(() =>
            service.CreateAsync(title, workspaceId, x: x, cancellationToken: CancellationToken.None));

        Assert.Equal(reason, error.Message);
        Assert.Empty(await service.GetWorkspaceAssetsAsync(workspaceId, CancellationToken.None));
    }

    [Fact]
    public async Task A_title_can_be_200_characters_but_not_longer()
    {
        var (service, workspaceId) = await ArrangeEmptyWorkspaceAsync();

        await service.CreateAsync(new string('a', AssetRules.MaxTitleLength), workspaceId, cancellationToken: CancellationToken.None);
        var error = await Assert.ThrowsAsync<InvalidRequestException>(() =>
            service.CreateAsync(new string('a', AssetRules.MaxTitleLength + 1), workspaceId, cancellationToken: CancellationToken.None));

        Assert.Equal("Title can't be longer than 200 characters.", error.Message);
    }

    [Fact]
    public async Task A_preset_fills_a_new_todo_list_in_order()
    {
        var (service, workspaceId) = await ArrangeEmptyWorkspaceAsync();

        var list = await service.CreateAsync("Standup", workspaceId, TemplateType.Todo, "Standup", cancellationToken: CancellationToken.None);

        Assert.Equal(["Yesterday", "Today"], list.Items.OrderBy(item => item.Order).Select(item => item.Text));
    }

    [Fact]
    public async Task A_preset_is_refused_for_card_types_without_presets()
    {
        var (service, workspaceId) = await ArrangeEmptyWorkspaceAsync();

        var error = await Assert.ThrowsAsync<InvalidRequestException>(() =>
            service.CreateAsync("Memo", workspaceId, TemplateType.Note, "Standup", cancellationToken: CancellationToken.None));

        Assert.Equal("This card type can't be filled from a to-do preset.", error.Message);
    }

    [Fact]
    public async Task An_unknown_preset_is_rejected()
    {
        var (service, workspaceId) = await ArrangeEmptyWorkspaceAsync();

        await Assert.ThrowsAsync<UnknownPresetException>(() =>
            service.CreateAsync("List", workspaceId, TemplateType.Todo, "Nope", cancellationToken: CancellationToken.None));
    }

    [Fact]
    public async Task Creating_and_deleting_a_card_is_logged()
    {
        var (service, workspaceId) = await ArrangeEmptyWorkspaceAsync();

        var created = await service.CreateAsync("Memo", workspaceId, TemplateType.Note, cancellationToken: CancellationToken.None);
        await service.DeleteAsync(created.Id, CancellationToken.None);
        await service.DeleteAsync(created.Id, CancellationToken.None);

        var messages = _logger.Collector.GetSnapshot().Select(record => (record.Level, record.Message)).ToList();
        Assert.Equal(
            [
                (LogLevel.Information, $"Created Note card {created.Id} in workspace {workspaceId}"),
                (LogLevel.Information, $"Deleted card {created.Id}"),
            ],
            messages);
    }
}
