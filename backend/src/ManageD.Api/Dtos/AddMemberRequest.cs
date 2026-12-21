using System.ComponentModel.DataAnnotations;
using ManageD.Api.Models;

namespace ManageD.Api.Dtos;

public class AddMemberRequest
{
    // Only length-checked, like login: an unknown username gets a 404 from the service.
    [Required]
    [MaxLength(User.UsernameMaxLength)]
    public string Username { get; set; } = string.Empty;
}
