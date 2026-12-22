using ManageD.Api.Common;
using ManageD.Api.Dtos;
using ManageD.Api.Models;

namespace ManageD.Api.Services;

public class AssetService : IAssetService
{
    private const int MaxSaveAttempts = 2;

    private readonly IAssetStore _store;
    private readonly IPresetCatalog _presets;
    private readonly ILogger<AssetService> _logger;

    public AssetService(IAssetStore store, IPresetCatalog presets, ILogger<AssetService> logger)
    {
        _store = store;
        _presets = presets;
        _logger = logger;
    }

    /// <exception cref="InvalidRequestException">The title, position or preset is not allowed</exception>
    /// <exception cref="UnknownPresetException">No preset has that name</exception>
    /// <exception cref="WorkspaceNotFoundException">The workspace does not exist</exception>
    public async Task<AssetSnapshot> CreateAsync(
        string title,
        Guid workspaceId,
        TemplateType templateType = TemplateType.Todo,
        string? presetName = null,
        float x = 0,
        float y = 0,
        CancellationToken cancellationToken = default)
    {
        if (AssetRules.PositionError(x, y) is { } positionError)
        {
            throw new InvalidRequestException(positionError);
        }

        if (AssetRules.TitleError(title) is { } titleError)
        {
            throw new InvalidRequestException(titleError);
        }

        var initialItems = await FindPresetItemsAsync(templateType, presetName, cancellationToken);

        if (!await _store.WorkspaceExistsAsync(workspaceId, cancellationToken))
        {
            throw new WorkspaceNotFoundException(workspaceId);
        }

        var now = DateTime.UtcNow;
        var asset = new Asset
        {
            Id = Guid.NewGuid(),
            Title = title.Trim(),
            TemplateType = templateType,
            WorkspaceId = workspaceId,
            X = x,
            Y = y,
            CreatedAt = now,
            UpdatedAt = now,

            Items = TemplateTypeDefinition.For(templateType).SupportsItems ? BuildItems(initialItems) : [],
        };

        var created = await _store.AddAsync(asset, cancellationToken);
        _logger.LogInformation(
            "Created {TemplateType} card {AssetId} in workspace {WorkspaceId}",
            templateType,
            created.Id,
            workspaceId);
        return created;
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var deleted = await _store.RemoveAsync(id, cancellationToken);

        if (deleted)
        {
            _logger.LogInformation("Deleted card {AssetId}", id);
        }

        return deleted;
    }

    public Task<IReadOnlyList<AssetSnapshot>> GetWorkspaceAssetsAsync(Guid workspaceId, CancellationToken cancellationToken)
    {
        return _store.GetWorkspaceAssetsAsync(workspaceId, cancellationToken);
    }

    /// <summary>Applies a delta and returns what was actually applied (skipped entries removed)</summary>
    public async Task<AssetDelta> ApplyDeltaAsync(Guid assetId, AssetDelta delta, CancellationToken cancellationToken)
    {
        for (var attempt = 1; ; attempt++)
        {
            var asset = await _store.GetForUpdateAsync(assetId, cancellationToken)
                ?? throw new AssetNotFoundException(assetId);

            var applied = DeltaApplier.Apply(asset, delta);
            if (applied.IsEmpty)
            {
                return applied;
            }

            try
            {
                await _store.SaveAsync(asset, cancellationToken);
                return applied;
            }
            catch (ConcurrencyConflictException) when (attempt < MaxSaveAttempts)
            {
                // The store dropped its stale copy, the next loop iteration reloads fresh data and re-applies.
            }
        }
    }

    private async Task<IReadOnlyList<string>> FindPresetItemsAsync(
        TemplateType templateType,
        string? presetName,
        CancellationToken cancellationToken)
    {
        if (presetName is null)
        {
            return [];
        }

        if (!TemplateTypeDefinition.For(templateType).SupportsPresets)
        {
            throw new InvalidRequestException("This card type can't be filled from a to-do preset.");
        }

        var preset = await _presets.FindAsync(presetName, cancellationToken)
            ?? throw new UnknownPresetException(presetName);
        return preset.ItemTexts;
    }

    private static List<TodoItem> BuildItems(IReadOnlyList<string> texts)
    {
        var items = new List<TodoItem>();

        for (var i = 0; i < texts.Count; i++)
        {
            items.Add(new TodoItem { Id = Guid.NewGuid(), Text = texts[i], Order = i });
        }

        return items;
    }

    public Task<Guid?> GetWorkspaceIdAsync(Guid assetId, CancellationToken cancellationToken)
    {
        return _store.GetWorkspaceIdAsync(assetId, cancellationToken);
    }
}
