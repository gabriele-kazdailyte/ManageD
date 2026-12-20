using ManageD.Api.Common;
using ManageD.Api.Dtos;

namespace ManageD.Api.Services;

public interface IWorkspaceService
{
    Task<Result<WorkspaceSummary>> CreateAsync(string name, Guid creatorUserId, CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<WorkspaceSummary>>> ListForUserAsync(Guid userId, CancellationToken cancellationToken);

    // NotFound also when requesterId isn't a member, so outsiders can't tell the workspace exists.
    Task<Result<IReadOnlyList<MemberSummary>>> ListMembersAsync(
        Guid workspaceId,
        Guid requesterId,
        CancellationToken cancellationToken);

    // NotFound("Workspace not found.") also when requesterId isn't a member; Forbidden when they are a member but not
    // the owner.
    Task<Result<MemberSummary>> AddMemberAsync(
        Guid workspaceId,
        Guid requesterId,
        string username,
        CancellationToken cancellationToken);

    // Returns the deleted workspace. NotFound when it doesn't exist or requesterId isn't a member; Forbidden when they
    // are a member but not the owner.
    Task<Result<WorkspaceSummary>> DeleteAsync(Guid workspaceId, Guid requesterId, CancellationToken cancellationToken);

    Task<bool> IsMemberAsync(Guid workspaceId, Guid userId, CancellationToken cancellationToken);
}
