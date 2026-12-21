using System.ComponentModel.DataAnnotations;

namespace ManageD.Api.Dtos;

public class CreateWorkspaceRequest
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;
}
