namespace ManageD.Api.Models;

public sealed record TemplateTypeDefinition(
    bool SupportsItems,
    bool SupportsContent,
    int MaxContentLength,
    bool SupportsPresets)
{
    private static readonly IReadOnlyDictionary<TemplateType, TemplateTypeDefinition> Definitions =
        new Dictionary<TemplateType, TemplateTypeDefinition>
        {
            [TemplateType.Todo] = new(true, false, 0, true),
            [TemplateType.Note] = new(false, true, 5000, false),
            [TemplateType.FlowChart] = new(false, true, 50000, false),
            [TemplateType.Table] = new(false, true, 50000, false),
        };

    public static TemplateTypeDefinition For(TemplateType templateType)
    {
        return Definitions.TryGetValue(templateType, out var definition)
            ? definition
            : throw new NotSupportedException($"Template type '{templateType}' is not supported yet.");
    }
}
