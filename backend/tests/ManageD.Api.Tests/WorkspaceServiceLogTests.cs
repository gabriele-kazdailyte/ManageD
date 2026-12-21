using ManageD.Api.Models;
using ManageD.Api.Services;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Testing;

namespace ManageD.Api.Tests;

public class WorkspaceServiceLogTests : IDisposable
{
    private readonly SqliteTestDb _db = new();
    private readonly FakeLogger<WorkspaceService> _logger = new();

    public void Dispose() => _db.Dispose();

    private async Task<(WorkspaceService Service, User Owner, User Member)> ArrangeAsync()
    {
        var context = _db.CreateContext();
        var owner = NewUser("owner");
        var member = NewUser("member");
        context.Users.AddRange(owner, member);
        await context.SaveChangesAsync();
        return (new WorkspaceService(context, _logger), owner, member);
    }

    private static User NewUser(string username) => new()
    {
        Id = Guid.NewGuid(),
        Username = username,
        NormalizedUsername = User.NormalizeUsername(username),
        DisplayName = username,
        PasswordHash = "hash",
    };

    private List<(LogLevel Level, string Message)> Logs() =>
        _logger.Collector.GetSnapshot().Select(record => (record.Level, record.Message)).ToList();

    [Fact]
    public async Task Creating_adding_a_member_and_deleting_are_logged()
    {
        var (service, owner, member) = await ArrangeAsync();

        var workspaceId = (await service.CreateAsync("Plan", owner.Id, CancellationToken.None)).Value!.Id;
        await service.AddMemberAsync(workspaceId, owner.Id, member.Username, CancellationToken.None);
        await service.DeleteAsync(workspaceId, owner.Id, CancellationToken.None);

        Assert.Equal(
            [
                (LogLevel.Information, $"User {owner.Id} created workspace {workspaceId}"),
                (LogLevel.Information, $"User {owner.Id} added user {member.Id} to workspace {workspaceId}"),
                (LogLevel.Information, $"User {owner.Id} deleted workspace {workspaceId}"),
            ],
            Logs());
    }

    [Fact]
    public async Task A_member_trying_owner_only_actions_is_logged_as_a_warning()
    {
        var (service, owner, member) = await ArrangeAsync();
        var workspaceId = (await service.CreateAsync("Plan", owner.Id, CancellationToken.None)).Value!.Id;
        await service.AddMemberAsync(workspaceId, owner.Id, member.Username, CancellationToken.None);
        _logger.Collector.Clear();

        await service.AddMemberAsync(workspaceId, member.Id, owner.Username, CancellationToken.None);
        await service.DeleteAsync(workspaceId, member.Id, CancellationToken.None);

        Assert.Equal(
            [
                (LogLevel.Warning, $"User {member.Id} is not the owner of workspace {workspaceId} and can't add members"),
                (LogLevel.Warning, $"User {member.Id} is not the owner of workspace {workspaceId} and can't delete it"),
            ],
            Logs());
    }
}
