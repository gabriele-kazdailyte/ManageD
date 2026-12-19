using ManageD.Api.Common;
using Microsoft.AspNetCore.SignalR;

namespace ManageD.Api.Hubs;

/// <summary>Turns expected business failures into HubExceptions so clients receive the message</summary>
public class DomainExceptionHubFilter : IHubFilter
{
    private readonly ILogger<DomainExceptionHubFilter> _logger;

    public DomainExceptionHubFilter(ILogger<DomainExceptionHubFilter> logger)
    {
        _logger = logger;
    }

    public async ValueTask<object?> InvokeMethodAsync(
        HubInvocationContext invocationContext,
        Func<HubInvocationContext, ValueTask<object?>> next)
    {
        try
        {
            return await next(invocationContext);
        }
        catch (DomainException ex)
        {
            _logger.LogWarning("Hub method {HubMethod} was rejected: {Reason}", invocationContext.HubMethodName, ex.Message);

            throw new HubException(ex.Message);
        }
    }
}
