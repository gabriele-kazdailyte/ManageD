namespace ManageD.Api.Services;

public interface IAppMetrics
{
    void ConnectionOpened();

    void ConnectionClosed();

    void EditSaved();
}
