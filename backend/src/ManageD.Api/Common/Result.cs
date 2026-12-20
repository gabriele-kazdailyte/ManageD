namespace ManageD.Api.Common;

public sealed class Result<T>
{
    private Result(ResultStatus status, T? value, string? error)
    {
        Status = status;
        Value = value;
        Error = error;
    }

    public ResultStatus Status { get; }
    public T? Value { get; }
    public string? Error { get; }

    public static Result<T> Ok(T value) => new(ResultStatus.Ok, value, null);

    public static Result<T> Created(T value) => new(ResultStatus.Created, value, null);

    public static Result<T> NotFound(string? error = null) => new(ResultStatus.NotFound, default, error);

    public static Result<T> Conflict(string error) => new(ResultStatus.Conflict, default, error);

    public static Result<T> Unauthorized(string error) => new(ResultStatus.Unauthorized, default, error);

    // Logged in and allowed to see the thing, but not to do this to it (for example, a member who isn't the owner).
    public static Result<T> Forbidden(string error) => new(ResultStatus.Forbidden, default, error);

    // Converts the value if there is one, a failure is passed on unchanged.
    public Result<TOut> Map<TOut>(Func<T, TOut> convert)
    {
        return Status switch
        {
            ResultStatus.Ok => Result<TOut>.Ok(convert(Value!)),
            ResultStatus.Created => Result<TOut>.Created(convert(Value!)),
            _ => Result<TOut>.Failure(Status, Error),
        };
    }

    private static Result<T> Failure(ResultStatus status, string? error) => new(status, default, error);
}
