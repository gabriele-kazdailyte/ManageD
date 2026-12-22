using System.Diagnostics.Metrics;

namespace ManageD.Api.Services;

public sealed class AppMetrics : IAppMetrics
{
    public const string MeterName = "ManageD.Api";

    private readonly UpDownCounter<int> _connections;
    private readonly Counter<int> _edits;

    public AppMetrics(IMeterFactory meterFactory)
    {
        var meter = meterFactory.Create(MeterName);
        _connections = meter.CreateUpDownCounter<int>("managed.hub.connections", description: "Open hub connections");
        _edits = meter.CreateCounter<int>("managed.asset.edits", description: "Saved card edits");
    }

    public void ConnectionOpened() => _connections.Add(1);

    public void ConnectionClosed() => _connections.Add(-1);

    public void EditSaved() => _edits.Add(1);
}
