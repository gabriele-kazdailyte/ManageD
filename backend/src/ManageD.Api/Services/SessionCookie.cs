using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;

namespace ManageD.Api.Services;

// After login the browser holds a signed, encrypted cookie that says who the user is, and sends it with every request.
// The frontend reaches the API through the Vite proxy, so the cookie never has to work across sites.
public static class SessionCookie
{
    public const string Name = "manageD.session";

    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);

    public static IServiceCollection AddSessionCookie(this IServiceCollection services)
    {
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
            .AddCookie(options =>
            {
                options.Cookie.Name = Name;
                // Page scripts can't read it, so an XSS bug can't steal the session.
                options.Cookie.HttpOnly = true;
                // The browser won't attach it to requests that start on another site (CSRF protection).
                options.Cookie.SameSite = SameSiteMode.Strict;
                // Dev runs on plain http; over https the cookie is marked Secure.
                options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
                options.ExpireTimeSpan = Lifetime;
                // Using the app renews the cookie, so only a week of inactivity logs you out.
                options.SlidingExpiration = true;

                // Cookie auth is built for websites and redirects to a login page. An API answers with a status code instead.
                options.Events.OnRedirectToLogin = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    return Task.CompletedTask;
                };
                options.Events.OnRedirectToAccessDenied = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return Task.CompletedTask;
                };
            });

        // Every endpoint and the hub need a logged-in user unless marked [AllowAnonymous] or .AllowAnonymous(),
        // so a new endpoint is protected by default instead of open by mistake.
        return services.AddAuthorization(options => options.FallbackPolicy = new AuthorizationPolicyBuilder()
            .RequireAuthenticatedUser()
            .Build());
    }
}
