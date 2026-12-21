using System.Text.Json.Serialization;
using ManageD.Api.Data;
using ManageD.Api.Hubs;
using ManageD.Api.Models;
using ManageD.Api.Services;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

// The API contract sends enums (e.g. templateType) as their names ("Todo"), never their numbers,
// so numeric values are rejected with a 400 instead of being accepted.
builder.Services.AddControllers()
    .AddJsonOptions(options => options.JsonSerializerOptions.Converters.Add(
        new JsonStringEnumConverter(allowIntegerValues: false)));

builder.Services.AddDbContext<ManageDDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.Configure<DatabaseOptions>(builder.Configuration.GetSection(DatabaseOptions.SectionName));
builder.Services.AddHealthChecks()
    .AddDbContextCheck<ManageDDbContext>("database", tags: ["ready"]);
builder.Services.AddSingleton<AppMetrics>();
builder.Services.AddMonitoring(builder.Configuration);

builder.Services.AddScoped<IAssetStore, EfAssetStore>();
builder.Services.AddScoped<IAssetService, AssetService>();
builder.Services.AddScoped<IWorkspaceService, WorkspaceService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddAuthRateLimits(builder.Configuration);
builder.Services.AddSessionCookie();
builder.Services.AddSingleton<IPresetCatalog, PresetCatalog>();
builder.Services.AddSingleton<IAssetLocks, AssetLocks>();

builder.Services.AddSignalR(options =>
    {
        options.MaximumReceiveMessageSize = 256 * 1024;
        options.AddFilter<DomainExceptionHubFilter>();
    })
    .AddJsonProtocol(options => options.PayloadSerializerOptions.Converters.Add(
        new JsonStringEnumConverter(allowIntegerValues: false)));

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

builder.Services.AddCors(options => options.AddPolicy("Frontend", policy => policy
    .WithOrigins(allowedOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials()));

builder.Services.AddSingleton<IPresenceService, PresenceService>();

var app = builder.Build();

if (app.Services.GetRequiredService<IOptions<DatabaseOptions>>().Value.MigrateOnStartup)
{
    await using var scope = app.Services.CreateAsyncScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<ManageDDbContext>();
    app.Logger.LogInformation("Applying database migrations");
    await dbContext.Database.MigrateAsync();
}
else
{
    app.Logger.LogInformation("Automatic database migrations are turned off");
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
}

if (!app.Environment.IsDevelopment())
{
    // Tells browsers to use https for this site from now on, so the session cookie never travels in plain text.
    app.UseHsts();
}

app.UseHttpsRedirection();

// Security headers on every response, including the frontend's own files. Scripts may only come from this site;
// inline styles are allowed because React Flow positions cards with them, and images from any https site because
// sticky notes are Markdown and can show pictures from the web.
app.Use(async (context, next) =>
{
    var headers = context.Response.Headers;
    headers["X-Content-Type-Options"] = "nosniff";
    headers["X-Frame-Options"] = "DENY";
    headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    headers["Content-Security-Policy"] =
        "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'";
    await next();
});

// In production the built frontend is copied into wwwroot, so the app and its API share one origin
// (the session cookie is SameSite=Strict). In development wwwroot is empty and Vite serves the frontend.
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

// Everything needs a login by default (SessionCookie). The health checks are for the host's probes, and the
// frontend's pages must load before anyone can log in, so those stay open.
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false }).AllowAnonymous();
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") })
    .AllowAnonymous();
app.MapControllers();
app.MapHub<WorkspaceHub>("/hubs/workspace");

// Client-side routes (e.g. /workspaces/{id}) load the frontend, but unknown API paths stay a 404.
app.MapFallback("/api/{**path}", () => Results.NotFound()).AllowAnonymous();
app.MapFallbackToFile("index.html").AllowAnonymous();

await app.RunAsync();

public partial class Program { }
