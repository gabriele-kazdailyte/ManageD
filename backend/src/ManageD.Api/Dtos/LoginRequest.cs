using System.ComponentModel.DataAnnotations;
using ManageD.Api.Models;

namespace ManageD.Api.Dtos;

public class LoginRequest
{
    // Only length-checked: a wrong username or password gets the same 401 whatever it contains.
    [Required]
    [MaxLength(User.UsernameMaxLength)]
    public string Username { get; set; } = string.Empty;

    [Required]
    [MaxLength(RegisterUserRequest.PasswordMaxLength)]
    public string Password { get; set; } = string.Empty;
}
