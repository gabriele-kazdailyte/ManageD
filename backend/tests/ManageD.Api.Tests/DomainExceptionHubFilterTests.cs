using System.Security.Claims;
using ManageD.Api.Common;
using ManageD.Api.Hubs;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Testing;

namespace ManageD.Api.Tests;

public class DomainExceptionHubFilterTests
{
    private readonly FakeLogger<DomainExceptionHubFilter> _logger = new();

    [Fact]
    public async Task Domain_exception_becomes_hub_exception_with_same_message()
    {
        var filter = new DomainExceptionHubFilter(_logger);

        var thrown = await Assert.ThrowsAsync<HubException>(async () =>
            await filter.InvokeMethodAsync(Invocation(), _ => throw new InvalidDeltaException("bad delta")));

        Assert.Equal("bad delta", thrown.Message);
    }

    [Fact]
    public async Task Rejected_hub_call_is_logged_as_a_warning()
    {
        var filter = new DomainExceptionHubFilter(_logger);

        await Assert.ThrowsAsync<HubException>(async () =>
            await filter.InvokeMethodAsync(Invocation(), _ => throw new InvalidDeltaException("bad delta")));

        var log = _logger.LatestRecord;
        Assert.Equal(LogLevel.Warning, log.Level);
        Assert.Equal("Hub method Ping was rejected: bad delta", log.Message);
    }

    [Fact]
    public async Task Other_exceptions_pass_through_unchanged()
    {
        var filter = new DomainExceptionHubFilter(_logger);

        await Assert.ThrowsAsync<InvalidOperationException>(async () =>
            await filter.InvokeMethodAsync(Invocation(), _ => throw new InvalidOperationException()));

        Assert.Equal(0, _logger.Collector.Count);
    }

    private static HubInvocationContext Invocation()
    {
        var hub = new TestHub();
        return new HubInvocationContext(new TestCallerContext(), null!, hub, typeof(TestHub).GetMethod(nameof(TestHub.Ping))!, []);
    }

    private sealed class TestHub : Hub
    {
        public void Ping()
        {
        }
    }

    private sealed class TestCallerContext : HubCallerContext
    {
        public override string ConnectionId => "connection";
        public override string? UserIdentifier => null;
        public override ClaimsPrincipal? User => null;
        public override IDictionary<object, object?> Items { get; } = new Dictionary<object, object?>();
        public override IFeatureCollection Features { get; } = new FeatureCollection();
        public override CancellationToken ConnectionAborted => CancellationToken.None;

        public override void Abort()
        {
        }
    }
}
