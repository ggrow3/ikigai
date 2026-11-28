// What the server says about itself (IKI-27): a record of each command, and the measures the dashboard shows.
// Nothing here ever holds a display name or a card's text (IKI-25-R10): a command's arguments are never read.
using System.Diagnostics;
using System.Diagnostics.Metrics;
using Ikigai.Application;
using Ikigai.Infrastructure;
using Microsoft.AspNetCore.SignalR;

namespace Ikigai.Api;

/// <summary>
/// The measures of IKI-27-R9: active rooms, connected players, command rate, error rate, latency and the store's
/// request units. They are sent on to Application Insights where that is set up, and cost nothing where it is not.
/// </summary>
public sealed class ServerMetrics : IDisposable
{
    public const string MeterName = "Ikigai";

    private readonly Meter _meter = new(MeterName);
    private readonly Counter<long> _commands;
    private readonly Histogram<double> _duration;
    private readonly Histogram<double> _requestUnits;

    public ServerMetrics(ConnectionRegistry connections)
    {
        _commands = _meter.CreateCounter<long>("ikigai.commands", description: "Commands handled, by name and result.");
        _duration = _meter.CreateHistogram<double>("ikigai.command.duration", "ms", "Time from a command arriving to its events having been sent.");
        _requestUnits = _meter.CreateHistogram<double>("ikigai.store.request_units", description: "Request units the store charged for one command.");
        _meter.CreateObservableGauge("ikigai.connections", () => connections.Connections, description: "Connections seated in a room.");
        _meter.CreateObservableGauge("ikigai.rooms.active", () => connections.Rooms, description: "Rooms with at least one connection.");
    }

    public void Command(string name, string result, double milliseconds, double requestUnits)
    {
        var tags = new TagList { { "command", name }, { "result", result } };
        _commands.Add(1, tags);
        _duration.Record(milliseconds, tags);
        _requestUnits.Record(requestUnits, tags);
    }

    public void Dispose() => _meter.Dispose();
}

/// <summary>
/// Records each command: its name, room code, duration, result code and the request units it used (IKI-27-R8).
/// It is the outermost filter, so a command refused for coming too fast is recorded too.
/// </summary>
public sealed class CommandLogFilter(ILoggerFactory loggers, ServerMetrics metrics) : IHubFilter
{
    public const string Category = "Ikigai.Commands";
    private readonly ILogger _log = loggers.CreateLogger(Category);

    public async ValueTask<object?> InvokeMethodAsync(HubInvocationContext context, Func<HubInvocationContext, ValueTask<object?>> next)
    {
        var usage = StoreUsage.Begin();
        var started = Stopwatch.GetTimestamp();
        var result = "Failed";
        string? roomCode = null;
        try
        {
            var answer = await next(context);
            (result, roomCode) = answer switch
            {
                RoomResult room => (room.Ok ? "Ok" : room.ErrorCode ?? "Refused", room.RoomCode),
                CommandResult command => (command.Ok ? "Ok" : command.ErrorCode ?? "Refused", null),
                _ => ("Ok", null),
            };
            return answer;
        }
        finally
        {
            roomCode ??= context.Context.Items.TryGetValue(MatchHub.RoomKey, out var room) ? room?.ToString() : null;
            var milliseconds = Math.Round(Stopwatch.GetElapsedTime(started).TotalMilliseconds, 1);
            var requestUnits = Math.Round(usage.RequestUnits, 2);
            metrics.Command(context.HubMethodName, result, milliseconds, requestUnits);
            _log.LogInformation("{Command} in room {RoomCode}: {Result} in {DurationMs} ms, {RequestUnits} request units",
                context.HubMethodName, roomCode, result, milliseconds, requestUnits);
        }
    }
}
