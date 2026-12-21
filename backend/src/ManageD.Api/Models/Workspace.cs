namespace ManageD.Api.Models;

public class Workspace
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }

    // The creator, who alone can delete the workspace or add members. Null for workspaces made before owners
    // existed (nobody recorded the creator then): any member can manage those.
    public Guid? OwnerId { get; set; }

    public ICollection<User> Users { get; set; } = new List<User>();
    public ICollection<Asset> Assets { get; set; } = new List<Asset>();
}
