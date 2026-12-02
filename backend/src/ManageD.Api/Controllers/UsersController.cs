using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using ManageD.Api.Common;
using ManageD.Api.Dtos;
using ManageD.Api.Models;
using ManageD.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ManageD.Api.Controllers;

public class RegisterUserRequest
{
    public const int PasswordMinLength = 8;

    // Capped so nobody can make the server hash a huge input.
    public const int PasswordMaxLength = 128;

    // ASCII letters, digits and underscores only, so look-alike characters can't imitate someone else's username.
    [Required]
    [StringLength(User.UsernameMaxLength, MinimumLength = User.UsernameMinLength)]
    [RegularExpression("^[A-Za-z0-9_]+$", ErrorMessage = "The username can only contain letters, digits and underscores.")]
    public string Username { get; set; } = string.Empty;

    // Not trimmed: spaces in a password are part of it.
    [Required]
    [StringLength(PasswordMaxLength, MinimumLength = PasswordMinLength)]
    public string Password { get; set; } = string.Empty;

    // [Required] also rejects a name that is only spaces.
    [Required]
    [StringLength(User.DisplayNameMaxLength)]
    public string DisplayName { get; set; } = string.Empty;
}

public class LoginRequest
{
    // Only length-checked: a wrong username or password gets the same 401 whatever it contains.
    [Required]
    [MaxLength(User.UsernameMaxLength)]
    public string Username { get; set; } = string.Empty;

    [Required]
    [MaxLength(RegisterUserRequest.PasswordMaxLength)]
    public string Password { get; set; } = string.Empty;
}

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
    public async Task<IActionResult> LogoutAsync()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetCurrentUserAsync(CancellationToken cancellationToken)
    {
        if (CurrentUserId is not { } userId)
        {
            return Unauthorized();
        }

        var result = await _userService.GetAsync(userId, cancellationToken);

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
