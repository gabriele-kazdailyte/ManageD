using ManageD.Api.Common;
using ManageD.Api.Dtos;
using ManageD.Api.Models;

namespace ManageD.Api.Services;

public static class DeltaApplier
{
    public const int MaxTextLength = 200;
    public const int MaxTitleLength = 200;
    public const int MaxNoteContentLength = 5000;
    public const int MaxFlowChartContentLength = 50000;
    public const float MinSize = 160;
    public const float MaxSize = 1200;

    /// <summary>
    /// Applies the delta to the asset and returns what was really applied
    /// (entries for items that no longer exist are dropped).
    /// Throws InvalidDeltaException before changing anything if the delta breaks the contract.
    /// </summary>
    public static AssetDelta Apply(Asset asset, AssetDelta delta)
    {
        var added = delta.Added ?? [];
        var updated = delta.Updated ?? [];
        var deleted = delta.Deleted ?? [];

        Validate(asset, added, updated, delta.Title, delta.X, delta.Y, delta.NoteContent, delta.SizeX, delta.SizeY);

        // 1. Deletes first: an edit of an item deleted in the same delta is skipped
        var appliedDeleted = new List<Guid>();
        foreach (var id in deleted.Distinct())
        {
            var item = asset.Items.FirstOrDefault(i => i.Id == id);
            if (item is null)
            {
                continue;
            }

            asset.Items.Remove(item);
            appliedDeleted.Add(id);
        }

        // 2. Updates: only the fields that were sent, only for items that still exist
        var appliedUpdated = new List<TodoItemChange>();
        foreach (var change in updated)
        {
            var item = asset.Items.FirstOrDefault(i => i.Id == change.Id);
            if (item is null)
            {
                continue;
            }

            if (change.Text is not null)
            {
                item.Text = change.Text.Trim();
            }

            if (change.IsDone is not null)
            {
                if (change.IsDone.Value && (!item.IsDone || item.CompletedDate is null))
                {
                    item.CompletedDate = DateOnly.FromDateTime(DateTime.UtcNow);
                }
                else if (!change.IsDone.Value)
                {
                    item.CompletedDate = null;
                }

                item.IsDone = change.IsDone.Value;
            }

            if (change.Order is not null)
            {
                item.Order = change.Order.Value;
            }

            if (change.ClearDeadline)
            {
                item.DeadlineDate = null;
            }
            else if (change.DeadlineDate is not null)
            {
                item.DeadlineDate = change.DeadlineDate;
            }

            appliedUpdated.Add(change.IsDone is not null
                ? change with
                {
                    CompletedDate = item.CompletedDate,
                    ClearCompletedDate = item.CompletedDate is null,
                }
                : change with { CompletedDate = null, ClearCompletedDate = false });
        }

        var appliedAdded = new List<TodoItemDto>();
        foreach (var dto in added)
        {
            DateOnly? completedDate = dto.IsDone ? DateOnly.FromDateTime(DateTime.UtcNow) : null;
            asset.Items.Add(new TodoItem
            {
                Id = dto.Id,
                AssetId = asset.Id,
                Text = dto.Text.Trim(),
                IsDone = dto.IsDone,
                Order = dto.Order,
                DeadlineDate = dto.DeadlineDate,
                CompletedDate = completedDate,
            });
            appliedAdded.Add(dto with { Text = dto.Text.Trim(), CompletedDate = completedDate });
        }

        string? appliedTitle = null;
        if (delta.Title is not null)
        {
            asset.Title = delta.Title.Trim();
            appliedTitle = asset.Title;
        }

        if (delta.X is not null)
        {
            asset.X = delta.X.Value;
        }

        if (delta.Y is not null)
        {
            asset.Y = delta.Y.Value;
        }

        if (delta.SizeX is not null)
        {
            asset.SizeX = delta.SizeX.Value;
        }

        if (delta.SizeY is not null)
        {
            asset.SizeY = delta.SizeY.Value;
        }

        if (delta.ZPos is not null)
        {
            asset.ZPos = delta.ZPos.Value;
        }

        var appliedNoteContent = delta.NoteContent;
        if (appliedNoteContent is not null)
        {
            asset.NoteContent = appliedNoteContent;
        }

        return new AssetDelta(
            appliedAdded,
            appliedUpdated,
            appliedDeleted,
            appliedTitle,
            delta.X,
            delta.Y,
            appliedNoteContent,
            delta.SizeX,
            delta.SizeY,
            delta.ZPos);
    }

    private static void Validate(
        Asset asset,
        IReadOnlyList<TodoItemDto> added,
        IReadOnlyList<TodoItemChange> updated,
        string? title,
        float? x,
        float? y,
        string? noteContent,
        float? sizeX,
        float? sizeY)
    {
        if (x is float xValue && !float.IsFinite(xValue) || y is float yValue && !float.IsFinite(yValue))
        {
            throw new InvalidDeltaException("Asset coordinates must be finite numbers.");
        }

        ValidateSize(sizeX, "width");
        ValidateSize(sizeY, "height");

        if (asset.TemplateType != TemplateType.Todo && (added.Count > 0 || updated.Count > 0))
        {
            throw new InvalidDeltaException("Only to-do lists can be updated with items.");
        }

        if (noteContent is not null)
        {
            if (asset.TemplateType is not (TemplateType.Note or TemplateType.FlowChart))
            {
                throw new InvalidDeltaException("Only sticky notes and flow charts can be updated with note content.");
            }

            var maxLength = asset.TemplateType == TemplateType.FlowChart ? MaxFlowChartContentLength : MaxNoteContentLength;
            if (noteContent.Length > maxLength)
            {
                throw new InvalidDeltaException($"Content can't be longer than {maxLength} characters.");
            }
        }

        if (title is not null)
        {
            var trimmedTitle = title.Trim();
            if (trimmedTitle.Length == 0)
            {
                throw new InvalidDeltaException("Title can't be empty.");
            }

            if (trimmedTitle.Length > MaxTitleLength)
            {
                throw new InvalidDeltaException($"Title can't be longer than {MaxTitleLength} characters.");
            }
        }

        var seen = new HashSet<Guid>();
        foreach (var dto in added)
        {
            ValidateText(dto.Text);

            if (!seen.Add(dto.Id) || asset.Items.Any(i => i.Id == dto.Id))
            {
                throw new InvalidDeltaException($"Item {dto.Id} already exists.");
            }
        }

        foreach (var change in updated)
        {
            if (change.ClearDeadline && change.DeadlineDate is not null)
            {
                throw new InvalidDeltaException("A deadline can't be set and cleared in the same change.");
            }

            if (change.IsDone is null && (change.CompletedDate is not null || change.ClearCompletedDate))
            {
                throw new InvalidDeltaException("A completion date can only change with the done state.");
            }

            if (change.ClearCompletedDate && change.CompletedDate is not null)
            {
                throw new InvalidDeltaException("A completion date can't be set and cleared in the same change.");
            }

            if (change.Text is not null)
            {
                ValidateText(change.Text);
            }
        }
    }

    // 0 means "auto size"; anything else must be a finite number within the allowed range
    private static void ValidateSize(float? size, string name)
    {
        if (size is float value && value != 0 && !(float.IsFinite(value) && value >= MinSize && value <= MaxSize))
        {
            throw new InvalidDeltaException($"Asset {name} must be 0 (auto) or between {MinSize} and {MaxSize}.");
        }
    }

    private static void ValidateText(string text)
    {
        var trimmed = text.Trim();
        if (trimmed.Length == 0)
        {
            throw new InvalidDeltaException("Item text can't be empty.");
        }

        if (trimmed.Length > MaxTextLength)
        {
            throw new InvalidDeltaException($"Item text can't be longer than {MaxTextLength} characters.");
        }
    }
}
