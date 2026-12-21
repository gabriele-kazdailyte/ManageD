# Deployment (Azure App Service)

Every push to `main` builds the app and deploys it to Azure App Service ([`deploy-azure.yaml`](../.github/workflows/deploy-azure.yaml)). The workflow can also be started by hand from the Actions tab.

## How it works

- The frontend is built with Vite and copied into the backend's `wwwroot`, so one App Service serves both the app and the API on the same origin. This keeps the `SameSite=Strict` session cookie working and needs no CORS setup.
- Backend tests run before every deploy; a failing test stops the deploy.
- After deploying, the workflow calls `/health/ready` until the app answers. If it never gets healthy, the run fails.
- Database migrations run on startup (`Database:MigrateOnStartup`).
- Data is stored in SQLite under `/home`, which App Service keeps across restarts and deploys.

## One-time Azure setup

1. Create a **Resource group** and a **Web App**:
   - Publish: Code
   - Runtime stack: **.NET 10**
   - Operating system: **Linux**
   - Pricing plan: **B1** or higher (Always On is not available on Free)
2. Web App → **Settings → Configuration → General settings**:
   - **Web sockets**: On (SignalR needs them)
   - **Always on**: On
   - **SCM Basic Auth Publishing Credentials**: On (needed for the publish profile)
   - **Startup command**: `dotnet ManageD.Api.dll`
3. Web App → **Settings → Environment variables → App settings**, add:

   | Name | Value |
   |---|---|
   | `ConnectionStrings__DefaultConnection` | `Data Source=/home/manageD.db` |
   | `ASPNETCORE_FORWARDEDHEADERS_ENABLED` | `true` |
   | `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` |
   | `OTEL_EXPORTER_OTLP_ENDPOINT` | your Grafana Cloud OTLP endpoint |
   | `OTEL_EXPORTER_OTLP_HEADERS` | `Authorization=Basic <your value>` |
   | `OTEL_METRIC_EXPORT_INTERVAL` | `15000` |

   `ASPNETCORE_FORWARDEDHEADERS_ENABLED` makes the backend read the user's real address and `https` from Azure's proxy. Without it every user shares one login rate limit, and the session cookie is not marked `Secure`.

   The `OTEL_` settings send the live site's metrics, traces and logs to Grafana Cloud (see *Monitoring* in the README). The first three are the same values as in your user secrets. The header value is the Grafana token: keep it only here, never in the repository. `OTEL_METRIC_EXPORT_INTERVAL` sends metrics every 15 seconds, so the dashboard and the alert, which look at 1-minute windows, always have data. Without these settings the app runs the same, it just sends no telemetry.

4. Web App → **Monitoring → Health check**: enable it with path `/health/ready`.
5. Web App → **Overview → Download publish profile**.

## Custom domain

The app is served at `my-managed.dev` and `www.my-managed.dev`. DNS is at name.com:

| Type | Host | Value |
|---|---|---|
| A | `@` | The Web App's IP address (`dig +short <app>.azurewebsites.net`) |
| TXT | `asuid` | The Web App's *Custom Domain Verification ID* (Settings → Custom domains) |
| CNAME | `www` | The Web App's default domain |
| TXT | `asuid.www` | Same verification ID |

Each hostname has a free App Service managed certificate bound with SNI. `.dev` domains only open over HTTPS, so the certificate is required. Azure renews it on its own as long as the DNS records stay in place.

## One-time GitHub setup

Repository → **Settings → Secrets and variables → Actions** (needs admin rights on the repository):

| Kind | Name | Value |
|---|---|---|
| Secret | `AZURE_WEBAPP_PUBLISH_PROFILE` | The whole contents of the downloaded publish profile |
| Variable | `AZURE_WEBAPP_NAME` | The Web App's name |

Then push to `main`, or run **Deploy to Azure** from the Actions tab.

## Limits

- **One instance only.** SQLite is a single file, so do not scale the Web App out to more than one instance. Scaling out needs a server database (Azure SQL or PostgreSQL).
- **Backups.** The database is the file `/home/manageD.db`. App Service backups (Standard plan and up) include `/home`; on Basic, download it from the Kudu console (`https://<app>.scm.azurewebsites.net`).
