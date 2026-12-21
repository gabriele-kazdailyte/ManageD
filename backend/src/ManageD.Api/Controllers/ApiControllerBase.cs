using System.Security.Claims;
using ManageD.Api.Common;
using ManageD.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace ManageD.Api.Controllers;

public abstract class ApiControllerBase : ControllerBase
{
    // The user the session cookie belongs to. Only endpoints marked [AllowAnonymous] run without a session, and
    // they don't read it, so a missing one is a bug in the endpoint rather than a bad request.
    protected Guid CurrentUserId =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)
            ? userId
            : throw new InvalidOperationException("This endpoint needs a logged-in user, but the request has none.");

    protected IActionResult ToActionResult<T>(Result<T> result)
    {
        return result.Status switch
        {
            ResultStatus.Ok => Ok(result.Value),
            ResultStatus.Created => StatusCode(StatusCodes.Status201Created, result.Value),
            ResultStatus.NotFound when result.Error is null => NotFound(),
            ResultStatus.NotFound => Problem(detail: result.Error, statusCode: StatusCodes.Status404NotFound),
            ResultStatus.Conflict => Problem(detail: result.Error, statusCode: StatusCodes.Status409Conflict),
            ResultStatus.Unauthorized => Problem(detail: result.Error, statusCode: StatusCodes.Status401Unauthorized),
            ResultStatus.Forbidden => Problem(detail: result.Error, statusCode: StatusCodes.Status403Forbidden),
            _ => throw new NotSupportedException($"Unexpected result status '{result.Status}'."),
        };
    }
}
