using System.Diagnostics.Metrics;
using ManageD.Api.Services;
using Microsoft.Extensions.DependencyInjection;

namespace ManageD.Api.Tests;

public class AppMetricsTests
{
    [Fact]
    public void Connections_and_edits_are_counted()
    {
        using var provider = new ServiceCollection().AddMetrics().BuildServiceProvider();
        var factory = provider.GetRequiredService<IMeterFactory>();
        var metrics = new AppMetrics(factory);
        var totals = new Dictionary<string, int>();

        using var listener = new MeterListener();
        listener.InstrumentPublished = (instrument, meterListener) =>
        {
            if (instrument.Meter.Scope == factory && instrument.Meter.Name == AppMetrics.MeterName)
            {
                meterListener.EnableMeasurementEvents(instrument);
            }
        };
        listener.SetMeasurementEventCallback<int>((instrument, value, _, _) =>
            totals[instrument.Name] = totals.GetValueOrDefault(instrument.Name) + value);
        listener.Start();

        metrics.ConnectionOpened();
        metrics.ConnectionOpened();
        metrics.ConnectionClosed();
        metrics.EditSaved();

        Assert.Equal(1, totals["managed.hub.connections"]);
        Assert.Equal(1, totals["managed.asset.edits"]);
    }
}
