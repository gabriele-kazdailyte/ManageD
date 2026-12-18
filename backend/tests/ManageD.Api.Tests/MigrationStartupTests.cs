using ManageD.Api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ManageD.Api.Tests;

public class MigrationStartupTests
{
    [Fact]
    public async Task Startup_applies_every_migration_by_default()
    {
        using var factory = new ManageDFactory();
        using var scope = factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<ManageDDbContext>();

        Assert.NotEmpty(await dbContext.Database.GetAppliedMigrationsAsync());
        Assert.Empty(await dbContext.Database.GetPendingMigrationsAsync());
    }

    [Fact]
    public async Task Startup_skips_migrations_when_the_setting_is_off()
    {
        using var factory = new ManageDFactory();
        using var withoutMigrations = factory.WithWebHostBuilder(builder =>
            builder.UseSetting("Database:MigrateOnStartup", "false"));
        using var scope = withoutMigrations.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<ManageDDbContext>();

        Assert.Empty(await dbContext.Database.GetAppliedMigrationsAsync());
    }
}
