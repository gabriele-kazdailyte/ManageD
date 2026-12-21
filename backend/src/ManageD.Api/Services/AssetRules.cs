namespace ManageD.Api.Services;

public static class AssetRules
{
    public const int MaxTitleLength = 200;

    public static string? PositionError(float? x, float? y)
    {
        return x is float xValue && !float.IsFinite(xValue) || y is float yValue && !float.IsFinite(yValue)
            ? "Asset coordinates must be finite numbers."
            : null;
    }

    public static string? TitleError(string title)
    {
        var trimmedTitle = title.Trim();

        if (trimmedTitle.Length == 0)
        {
            return "Title can't be empty.";
        }

        return trimmedTitle.Length > MaxTitleLength
            ? $"Title can't be longer than {MaxTitleLength} characters."
            : null;
    }
}
