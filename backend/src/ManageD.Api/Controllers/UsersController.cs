using System.Security.Claims;
using ManageD.Api.Common;
using ManageD.Api.Dtos;
using ManageD.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ManageD.Api.Controllers;

[ApiController]
[Route("api/users")]
public class UsersController : ApiControllerBase
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    // Registering also logs the new user in, so the frontend doesn't need a second request.
    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Register)]
    public async Task<IActionResult> RegisterAsync(RegisterUserRequest request, CancellationToken cancellationToken)
    {
        var result = await _userService.RegisterAsync(request.Username, request.Password, request.DisplayName, cancellationToken);

        if (result.Value is not { } user)
        {
            return ToActionResult(result);
        }

        await SignInAsync(user);
        return CreatedAtRoute("GetUserById", new { id = user.Id }, user);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Login)]
    public async Task<IActionResult> LoginAsync(LoginRequest request, CancellationToken cancellationToken)
    {
        var result = await _userService.LoginAsync(request.Username, request.Password, cancellationToken);

        if (result.Value is { } user)
        {
            await SignInAsync(user);
        }

        return ToActionResult(result);
    }

    // Works with or without a session, so logging out twice or after the cookie expired isn't an error.
    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> LogoutAsync()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [HttpGet("me")]
    public async Task<IActionResult> GetCurrentUserAsync(CancellationToken cancellationToken)
    {
        var result = await _userService.GetAsync(CurrentUserId, cancellationToken);

        // The cookie is still valid but its user was deleted, so the session is over.
        if (result.Status == ResultStatus.NotFound)
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Unauthorized();
        }

        return ToActionResult(result);
    }

    // :guid keeps "me" and other words from being read as an ID.
    [HttpGet("{id:guid}", Name = "GetUserById")]
    public async Task<IActionResult> GetUserAsync(Guid id, CancellationToken cancellationToken)
    {
        return ToActionResult(await _userService.GetAsync(id, cancellationToken));
    }

    // The cookie holds only the user ID. Names are read from the database, so a rename never leaves a stale cookie.
    private Task SignInAsync(UserSummary user)
    {
        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, user.Id.ToString())],
            CookieAuthenticationDefaults.AuthenticationScheme);

        // Persistent gives the cookie an expiry date, so the login survives closing the browser.
        var properties = new AuthenticationProperties { IsPersistent = true };

        return HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity), properties);
    }
}
