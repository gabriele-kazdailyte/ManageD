using System.ComponentModel.DataAnnotations;
using ManageD.Api.Common;
using ManageD.Api.Models;
using ManageD.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace ManageD.Api.Controllers;

public class CreateWorkspaceRequest
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;
}

public class AddMemberRequest
{
    // Only length-checked, like login: an unknown username gets a 404 from the service.
    [Required]
    [MaxLength(User.UsernameMaxLength)]
    public string Username { get; set; } = string.Empty;
}

[ApiController]
[Route("api/workspaces")]
public class WorkspacesController : ApiControllerBase
{
    private readonly IWorkspaceService _workspaceService;

    public WorkspacesController(IWorkspaceService workspaceService)
    {
        _workspaceService = workspaceService;
    }

    // Every endpoint here acts as the logged-in user. The client never says who it is: the session cookie does.

    [HttpPost]
    public async Task<IActionResult> CreateWorkspaceAsync(
        CreateWorkspaceRequest request,
        CancellationToken cancellationToken)
    {
        return ToActionResult(await _workspaceService.CreateAsync(request.Name, CurrentUserId, cancellationToken));
    }

    [HttpGet]
    public async Task<IActionResult> GetWorkspacesAsync(CancellationToken cancellationToken)
    {
        return ToActionResult(await _workspaceService.ListForUserAsync(CurrentUserId, cancellationToken));
    }

    // Non-members get the same 404 as a workspace that doesn't exist, so a guessed ID reveals nothing.
    [HttpGet("{id}/members")]
    public async Task<IActionResult> GetMembersAsync(Guid id, CancellationToken cancellationToken)
    {
        return ToActionResult(await _workspaceService.ListMembersAsync(id, CurrentUserId, cancellationToken));
    }

    // Only the owner can add members; other members get 403.
    [HttpPost("{id}/members")]
    public async Task<IActionResult> AddMemberAsync(Guid id, AddMemberRequest request, CancellationToken cancellationToken)
    {
        return ToActionResult(await _workspaceService.AddMemberAsync(id, CurrentUserId, request.Username, cancellationToken));
    }

    // Only the owner can delete; other members get 403.
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteWorkspaceAsync(Guid id, CancellationToken cancellationToken)
    {
        var result = await _workspaceService.DeleteAsync(id, CurrentUserId, cancellationToken);

        return result.Status == ResultStatus.Ok ? NoContent() : ToActionResult(result);
    }
}
