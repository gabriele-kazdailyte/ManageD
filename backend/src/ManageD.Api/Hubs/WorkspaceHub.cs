using ManageD.Api.Common;
using ManageD.Api.Dtos;
using ManageD.Api.Models;
using ManageD.Api.Services;
using Microsoft.AspNetCore.SignalR;

namespace ManageD.Api.Hubs;

public class WorkspaceHub : Hub
{
    private readonly IWorkspaceService _workspaceService;
    private readonly IUserService _userService;
    private readonly IAssetService _assetService;
    private readonly IPresenceService _presenceService;
    private readonly IAssetLocks _locks;
    private readonly IAppMetrics _metrics;
    private readonly ILogger<WorkspaceHub> _logger;

    public WorkspaceHub(
        IWorkspaceService workspaceService,
        IUserService userService,
        IAssetService assetService,
        IPresenceService presenceService,
        IAssetLocks locks,
        IAppMetrics metrics,
        ILogger<WorkspaceHub> logger)
    {
        _workspaceService = workspaceService;
        _userService = userService;
        _assetService = assetService;
        _presenceService = presenceService;
        _locks = locks;
        _metrics = metrics;
        _logger = logger;
    }

    public override async Task OnConnectedAsync()
    {
        _metrics.ConnectionOpened();
        await base.OnConnectedAsync();
    }

    // Joins as the logged-in user: the client doesn't say who it is, so it can't join as someone else.
    public async Task<WorkspaceState> JoinWorkspace(Guid workspaceId)
    {
        var cancellationToken = Context.ConnectionAborted;
        var userId = CurrentUserId;

        if (!await _workspaceService.IsMemberAsync(workspaceId, userId, cancellationToken))
        {
            throw new HubException("You are not a member of this workspace.");
        }

        var user = await _userService.GetAsync(userId, cancellationToken);
        var displayName = user.Value!.DisplayName;

        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(workspaceId), cancellationToken);

        var join = await _presenceService.JoinAsync(Context.ConnectionId, workspaceId, userId, displayName);
        var assets = await _assetService.GetWorkspaceAssetsAsync(workspaceId, cancellationToken);
        _logger.LogInformation("User {UserId} joined workspace {WorkspaceId}", userId, workspaceId);

        if (join.IsFirstConnectionForUser)
        {
            await Clients.Group(GroupName(workspaceId))
                .SendAsync("UserJoined", new ViewerSummary(userId, displayName), cancellationToken);
        }

        return new WorkspaceState(assets, join.Viewers);
    }

    public async Task LeaveWorkspace(Guid workspaceId)
    {
        var left = await _presenceService.LeaveAsync(Context.ConnectionId, workspaceId);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName(workspaceId));

        if (left is null)
        {
            return;
        }

        LogLeft(left);

        if (left.WasLastConnectionForUser)
        {
            await Clients.Group(GroupName(workspaceId)).SendAsync("UserLeft", new UserLeftNotice(left.UserId));
        }
    }

    public Task<Guid> CreateAsset(Guid workspaceId, string title, TemplateType? templateType, string? presetName)
    {
        return CreateAssetAt(workspaceId, title, templateType, presetName, null, null);
    }

    // SignalR matches hub methods by name and exact argument count (no optional parameters, no overloads),
    // so the position can't be added to CreateAsset without breaking clients that still send four arguments.
    public async Task<Guid> CreateAssetAt(Guid workspaceId, string title, TemplateType? templateType, string? presetName, float? x, float? y)
    {
        EnsureJoined(workspaceId);

        var asset = await _assetService.CreateAsync(
            title ?? string.Empty,
            workspaceId,
            templateType ?? TemplateType.Todo,
            presetName,
            x ?? 0,
            y ?? 0,
            Context.ConnectionAborted);

        await Clients.Group(GroupName(workspaceId)).SendAsync("AssetCreated", new AssetCreatedEvent(asset));
        return asset.Id;
    }

    public async Task UpdateAsset(Guid assetId, AssetDelta delta)
    {
        var workspaceId = await _assetService.GetWorkspaceIdAsync(assetId, Context.ConnectionAborted)
            ?? throw new AssetNotFoundException(assetId);
        EnsureJoined(workspaceId);

        await _locks.RunAsync(assetId, async () =>
        {
            // Not cancellable once started: a half-finished save-and-broadcast would leave clients out of sync
            var applied = await _assetService.ApplyDeltaAsync(assetId, delta, CancellationToken.None);

            if (!applied.IsEmpty)
            {
                _metrics.EditSaved();
                await Clients.Group(GroupName(workspaceId)).SendAsync("AssetUpdated", new AssetUpdatedEvent(assetId, applied));
            }
        }, Context.ConnectionAborted);
    }

    public async Task DeleteAsset(Guid assetId)
    {
        var workspaceId = await _assetService.GetWorkspaceIdAsync(assetId, Context.ConnectionAborted)
            ?? throw new AssetNotFoundException(assetId);
        EnsureJoined(workspaceId);

        await _locks.RunAndForgetAsync(assetId, async () =>
        {
            // The existence check is inside the lock: if a concurrent delete won, this one finds nothing
            if (!await _assetService.DeleteAsync(assetId, CancellationToken.None))
            {
                throw new AssetNotFoundException(assetId);
            }

            await Clients.Group(GroupName(workspaceId)).SendAsync("AssetDeleted", new AssetDeletedEvent(assetId));
        }, Context.ConnectionAborted);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        _metrics.ConnectionClosed();

        var leftWorkspaces = await _presenceService.LeaveAllAsync(Context.ConnectionId);

        foreach (var left in leftWorkspaces)
        {
            LogLeft(left);

            if (left.WasLastConnectionForUser)
            {
                await Clients.Group(GroupName(left.WorkspaceId)).SendAsync("UserLeft", new UserLeftNotice(left.UserId));
            }
        }

        await base.OnDisconnectedAsync(exception);
    }

    private void LogLeft(PresenceLeaveResult left)
    {
        _logger.LogInformation("User {UserId} left workspace {WorkspaceId}", left.UserId, left.WorkspaceId);
    }

    private void EnsureJoined(Guid workspaceId)
    {
        if (!_presenceService.HasJoined(Context.ConnectionId, workspaceId))
        {
            throw new HubException("You have not joined this workspace.");
        }
    }

    // The login policy only lets connections with a session in, and SignalR fills UserIdentifier from the session's
    // NameIdentifier claim. The cookie is checked once, when the connection opens.
    private Guid CurrentUserId =>
        Guid.TryParse(Context.UserIdentifier, out var userId)
            ? userId
            : throw new HubException("You are not logged in.");

    private static string GroupName(Guid workspaceId)
    {
        return $"workspace-{workspaceId}";
    }
}
