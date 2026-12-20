namespace ManageD.Api.Dtos;

// OwnerId is null for workspaces made before owners existed.
public record WorkspaceSummary(Guid Id, string Name, Guid? OwnerId);
