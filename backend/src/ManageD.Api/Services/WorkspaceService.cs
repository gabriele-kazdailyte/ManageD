using ManageD.Api.Common;
using ManageD.Api.Data;
using ManageD.Api.Dtos;
using ManageD.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace ManageD.Api.Services;

public class WorkspaceService : IWorkspaceService
{
    public const string OwnerOnlyError = "Only the workspace owner can do that.";

    private readonly ManageDDbContext _dbContext;
    private readonly ILogger<WorkspaceService> _logger;

    public WorkspaceService(ManageDDbContext dbContext, ILogger<WorkspaceService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<Result<WorkspaceSummary>> CreateAsync(string name, Guid creatorUserId, CancellationToken cancellationToken)
    {
        var creator = await _dbContext.Users.FirstOrDefaultAsync(user => user.Id == creatorUserId, cancellationToken);

        if (creator is null)
        {
            return Result<WorkspaceSummary>.NotFound();
        }

        var workspace = new Workspace
        {
            Id = Guid.NewGuid(),
            Name = name.Trim(),
            CreatedAt = DateTime.UtcNow,
            OwnerId = creator.Id,
        };
        workspace.Users.Add(creator);

        _dbContext.Workspaces.Add(workspace);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("User {UserId} created workspace {WorkspaceId}", creator.Id, workspace.Id);

        return Result<WorkspaceSummary>.Created(new WorkspaceSummary(workspace.Id, workspace.Name, workspace.OwnerId));
    }

    // Returns NotFound when the user doesn't exist.
    public async Task<Result<IReadOnlyList<WorkspaceSummary>>> ListForUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (!await _dbContext.Users.AnyAsync(user => user.Id == userId, cancellationToken))
        {
            return Result<IReadOnlyList<WorkspaceSummary>>.NotFound();
        }

        var workspaces = await _dbContext.Workspaces.AsNoTracking()
            .Where(workspace => workspace.Users.Any(user => user.Id == userId))
            .Select(workspace => new WorkspaceSummary(workspace.Id, workspace.Name, workspace.OwnerId))
            .ToListAsync(cancellationToken);

        return Result<IReadOnlyList<WorkspaceSummary>>.Ok(workspaces);
    }

    // The methods that take a requesterId act on behalf of that user, and treat a workspace they aren't a member of
    // exactly like one that doesn't exist, so outsiders can't learn which workspace IDs are real. Members who may see
    // the workspace but not manage it get Forbidden (403) instead.

    public async Task<Result<IReadOnlyList<MemberSummary>>> ListMembersAsync(
        Guid workspaceId,
        Guid requesterId,
        CancellationToken cancellationToken)
    {
        var workspace = await _dbContext.Workspaces.AsNoTracking()
            .Where(w => w.Id == workspaceId && w.Users.Any(user => user.Id == requesterId))
            .Select(w => new { w.OwnerId })
            .FirstOrDefaultAsync(cancellationToken);

        if (workspace is null)
        {
            return Result<IReadOnlyList<MemberSummary>>.NotFound();
        }

        var ownerId = workspace.OwnerId;
        var members = await _dbContext.Users
            .AsNoTracking()
            .Where(user => user.Workspaces.Any(w => w.Id == workspaceId))
            .OrderBy(user => user.DisplayName)
            .Select(user => new MemberSummary(user.Id, user.DisplayName, user.Id == ownerId))
            .ToListAsync(cancellationToken);

        return Result<IReadOnlyList<MemberSummary>>.Ok(members);
    }

    public async Task<Result<MemberSummary>> AddMemberAsync(
        Guid workspaceId,
        Guid requesterId,
        string username,
        CancellationToken cancellationToken)
    {
        var workspace = await _dbContext.Workspaces.Include(w => w.Users).FirstOrDefaultAsync(w => w.Id == workspaceId, cancellationToken);

        if (workspace is null || workspace.Users.All(member => member.Id != requesterId))
        {
            return Result<MemberSummary>.NotFound("Workspace not found.");
        }

        if (!CanManage(workspace, requesterId))
        {
            LogOwnerOnlyRefused(requesterId, workspaceId, "add members");
            return Result<MemberSummary>.Forbidden(OwnerOnlyError);
        }

        // Same normalizing as login, so "Marius" and "marius" find the same user.
        var normalizedUsername = User.NormalizeUsername(username);
        var user = await _dbContext.Users.FirstOrDefaultAsync(u => u.NormalizedUsername == normalizedUsername, cancellationToken);

        if (user is null)
        {
            return Result<MemberSummary>.NotFound("No user with that username exists.");
        }

        var member = new MemberSummary(user.Id, user.DisplayName, user.Id == workspace.OwnerId);

        if (workspace.Users.Any(existing => existing.Id == user.Id))
        {
            return Result<MemberSummary>.Ok(member);
        }

        workspace.Users.Add(user);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation(
            "User {RequesterId} added user {UserId} to workspace {WorkspaceId}",
            requesterId,
            user.Id,
            workspaceId);

        return Result<MemberSummary>.Created(member);
    }

    public async Task<Result<WorkspaceSummary>> DeleteAsync(Guid workspaceId, Guid requesterId, CancellationToken cancellationToken)
    {
        var workspace = await _dbContext.Workspaces.FirstOrDefaultAsync(
            w => w.Id == workspaceId && w.Users.Any(user => user.Id == requesterId),
            cancellationToken);

        if (workspace is null)
        {
            return Result<WorkspaceSummary>.NotFound();
        }

        if (!CanManage(workspace, requesterId))
        {
            LogOwnerOnlyRefused(requesterId, workspaceId, "delete it");
            return Result<WorkspaceSummary>.Forbidden(OwnerOnlyError);
        }

        _dbContext.Workspaces.Remove(workspace);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("User {UserId} deleted workspace {WorkspaceId}", requesterId, workspaceId);
        return Result<WorkspaceSummary>.Ok(new WorkspaceSummary(workspace.Id, workspace.Name, workspace.OwnerId));
    }

    // Deleting and adding members are for the owner. A workspace from before owners existed has none, so any member
    // keeps managing it as before.
    private static bool CanManage(Workspace workspace, Guid requesterId)
    {
        return workspace.OwnerId is null || workspace.OwnerId == requesterId;
    }

    private void LogOwnerOnlyRefused(Guid requesterId, Guid workspaceId, string action)
    {
        _logger.LogWarning(
            "User {UserId} is not the owner of workspace {WorkspaceId} and can't {Action}",
            requesterId,
            workspaceId,
            action);
    }

    public Task<bool> IsMemberAsync(Guid workspaceId, Guid userId, CancellationToken cancellationToken)
    {
        return _dbContext.Workspaces.AnyAsync(
            workspace => workspace.Id == workspaceId && workspace.Users.Any(user => user.Id == userId),
            cancellationToken);
    }
}
