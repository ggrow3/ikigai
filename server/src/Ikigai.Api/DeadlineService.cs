using Ikigai.Application;
using Ikigai.Domain.Matches;

namespace Ikigai.Api;

/// <summary>
/// Moves rooms on when their phase timer has run out (IKI-14-R6). It asks the store which rooms are due and gives
/// each to the handler; it keeps nothing itself, so a restart loses no timer (IKI-15-R11).
/// </summary>
public sealed class DeadlineService(IRoomRepository rooms, AdvanceIfDueHandler handler, IClock clock, ILogger<DeadlineService> logger) : BackgroundService
{
    public static readonly TimeSpan Every = TimeSpan.FromMilliseconds(250);

    protected override async Task ExecuteAsync(CancellationToken stopping)
    {
        using var timer = new PeriodicTimer(Every);
        while (await timer.WaitForNextTickAsync(stopping).ConfigureAwait(false))
        {
            try
            {
                foreach (var code in await rooms.FindDue(clock.Now)) await handler.Handle(new AdvanceIfDueCommand(code));
            }
            catch (Exception problem) when (problem is not OperationCanceledException)
            {
                // No display name or card text is logged (IKI-25-R10): only the kind of problem.
                logger.LogError("A room's phase timer could not be handled: {Kind}", problem.GetType().Name);
            }
        }
    }
}
