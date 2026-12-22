using System.ComponentModel.DataAnnotations;
using ManageD.Api.Models;

namespace ManageD.Api.Dtos;

public class RegisterUserRequest
{
    public const int PasswordMinLength = 8;

    // Capped so nobody can make the server hash a huge input.
    public const int PasswordMaxLength = 128;

    // ASCII letters, digits and underscores only, so look-alike characters can't imitate someone else's username.
    [Required]
    [StringLength(User.UsernameMaxLength, MinimumLength = User.UsernameMinLength)]
    [RegularExpression("^[A-Za-z0-9_]+$", ErrorMessage = "The username can only contain letters, digits and underscores.")]
    public string Username { get; set; } = string.Empty;

    // Not trimmed: spaces in a password are part of it.
    [Required]
    [StringLength(PasswordMaxLength, MinimumLength = PasswordMinLength)]
    public string Password { get; set; } = string.Empty;

    // [Required] also rejects a name that is only spaces.
    [Required]
    [StringLength(User.DisplayNameMaxLength)]
    public string DisplayName { get; set; } = string.Empty;
}
