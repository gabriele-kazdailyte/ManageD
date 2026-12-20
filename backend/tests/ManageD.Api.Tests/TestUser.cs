namespace ManageD.Api.Tests;

/// <summary>A registered user, with a client that sends their session cookie.</summary>
public sealed record TestUser(Guid Id, string Username, string DisplayName, string SessionCookie, HttpClient Client);
