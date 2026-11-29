// The commands a player can give and their handlers (IKI-34-R9). Every handler loads one room, calls one method on
// it, saves it, and then publishes what happened; the room is saved before anything is sent (IKI-15-R7).
using System.Collections.Concurrent;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;

namespace Ikigai.Application;

/// <summary>Where the application gets the time, so that tests can supply a fixed one (IKI-34-R12).</summary>
public interface IClock
{
    DateTimeOffset Now { get; }
}

/// <summary>
/// The store could not be reached, or did not answer in time. Nothing was changed. The infrastructure layer throws
/// it, and the caller is told to try again (IKI-27-R11).
/// </summary>
public sealed class StoreUnavailableException(Exception? cause = null) : Exception("The store cannot be reached.", cause);

/// <summary>Sends the contract's events to a room or to one player. The infrastructure layer implements it.</summary>
public interface IEventPublisher
{
    Task ToRoom(RoomCode room, string name, object payload);
    Task ToPlayer(PlayerId player, string name, object payload);
}

/// <summary>The words that go with each error code (IKI-16-R4). The client has its own for the screens.</summary>
public static class Refusals
{
    private static readonly Dictionary<ErrorCode, string> Words = new()
    {
        [ErrorCode.RoomNotFound] = "There is no room with that code.",
        [ErrorCode.RoomFull] = "That room is full, or has too many players for this game.",
        [ErrorCode.NameTaken] = "Someone in the room already has that name.",
        [ErrorCode.NameInvalid] = "A name needs 1 to 20 characters.",
        [ErrorCode.NotHost] = "Only the host can do that.",
        [ErrorCode.WrongPhase] = "That cannot be done at this point in the match.",
        [ErrorCode.NotYourSlot] = "That card is not yours to write.",
        [ErrorCode.NotYourCard] = "That card was not written about you.",
        [ErrorCode.TextInvalid] = "A card needs 1 to 80 characters.",
        [ErrorCode.CircleInvalid] = "That is not one of the four circles.",
        [ErrorCode.ChoiceLimitReached] = "You have used all your choices.",
        [ErrorCode.OwnCardVote] = "You cannot vote for a card you wrote.",
        [ErrorCode.CardNotOnBoard] = "That card is not on this board.",
        [ErrorCode.TooFewPlayers] = "There are too few players to start. A match needs at least 2.",
        [ErrorCode.RateLimited] = "Too many requests. Wait a moment.",
        [ErrorCode.TryAgain] = "That did not go through. Try again.",
        [ErrorCode.IntroductionsOff] = "Introductions are turned off in this room.",
    };

    public static CommandResult Command(ErrorCode code) => new(false, code.ToString(), Words[code]);

    public static RoomResult Room(ErrorCode code) => new(false, null, code.ToString(), Words[code]);
}

/// <summary>
/// What every handler shares: one room at a time is loaded, changed, saved and published. Commands for the same
/// room wait for each other, so that each sees the room the last one left.
/// </summary>
public sealed class RoomCommandPipeline(IRoomRepository rooms, IEventPublisher publisher, IClock clock, IRandomSource random, IRuleSets? ruleSets = null)
{
    private readonly ConcurrentDictionary<string, SemaphoreSlim> _locks = new();

    public IRoomRepository Rooms => rooms;
    public IClock Clock => clock;
    public IRandomSource Random => random;

    /// <summary>The rule sets a new room is given (IKI-50-R2).</summary>
    public IRuleSets RuleSets { get; } = ruleSets ?? ShippedRules.All;

    /// <summary>
    /// Runs one change to one room. `change` gives back the rule that refused it, or null. `afterwards` adds messages
    /// that are not events of the room, such as a snapshot for the player who has just joined. If another server
    /// instance saved the room first, the room is loaded again and the change is made once more; if that fails too,
    /// the caller is told to try again (IKI-32-R5). The same answer is given while the store cannot be reached: the
    /// command changed nothing and nothing is sent (IKI-27-R11).
    /// </summary>
    public async Task<CommandResult> Run(RoomCode code, Func<Room, RuleViolation?> change, Func<Room, IEnumerable<Outgoing>>? afterwards = null)
    {
        var gate = _locks.GetOrAdd(code.Value, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync();
        try
        {
            Room? room = null;
            IReadOnlyList<DomainEvent> events = [];
            for (var attempt = 0; attempt < 2; attempt++)
            {
                room = await rooms.Get(code);
                if (room is null) return Refusals.Command(ErrorCode.RoomNotFound);
                var expected = room.Version;
                var refused = change(room);
                if (refused is not null) return Refusals.Command(refused.Code);
                events = room.TakeEvents();
                try
                {
                    if (room.Version != expected) await rooms.Save(room, expected);
                    break;
                }
                catch (RoomChangedElsewhereException)
                {
                    room = null;
                }
            }
            if (room is null) return Refusals.Command(ErrorCode.TryAgain);
            var messages = ViewBuilder.Translate(room, events).Concat(afterwards?.Invoke(room) ?? []).ToList();
            foreach (var message in messages)
            {
                if (message.To is { } player) await publisher.ToPlayer(player, message.Name, message.Payload);
                else await publisher.ToRoom(room.Code, message.Name, message.Payload);
            }
            if (room.IsClosed)
            {
                await rooms.Remove(code);
                _locks.TryRemove(code.Value, out _);
            }
            return CommandResult.Accepted;
        }
        catch (StoreUnavailableException)
        {
            return Refusals.Command(ErrorCode.TryAgain);
        }
        finally
        {
            gate.Release();
        }
    }

    public Outgoing SnapshotFor(Room room, PlayerId viewer) =>
        new(viewer, "RoomSnapshot", new RoomSnapshotEvent(room.Version, ViewBuilder.SnapshotFor(room, viewer, clock.Now)));
}

public sealed record CreateRoomCommand(PlayerId Caller, string DisplayName);
public sealed record JoinRoomCommand(string RoomCode, PlayerId Caller, string DisplayName);
public sealed record RejoinCommand(string RoomCode, PlayerId Caller);
public sealed record LeaveRoomCommand(RoomCode Room, PlayerId Caller);
public sealed record UpdateSettingsCommand(RoomCode Room, PlayerId Caller, SettingsDto Settings);
public sealed record RemovePlayerCommand(RoomCode Room, PlayerId Caller, string PlayerId);
public sealed record SaveIntroductionCommand(RoomCode Room, PlayerId Caller, string QuestionId, string Text);
public sealed record StartMatchCommand(RoomCode Room, PlayerId Caller);
public sealed record SaveSlotCommand(RoomCode Room, PlayerId Caller, string SlotId, string Text);
public sealed record SetReadyCommand(RoomCode Room, PlayerId Caller, bool Ready);
public sealed record PlaceCardCommand(RoomCode Room, PlayerId Caller, string CardId, IReadOnlyList<string> Circles);
public sealed record SubmitBoardCommand(RoomCode Room, PlayerId Caller);
public sealed record CastVoteCommand(RoomCode Room, PlayerId Caller, string SubjectId, string Category, string CardId);
public sealed record NextRevealCommand(RoomCode Room, PlayerId Caller);
public sealed record PauseRevealCommand(RoomCode Room, PlayerId Caller, bool Paused);
public sealed record RemoveCardCommand(RoomCode Room, PlayerId Caller, string CardId);
public sealed record PlayAgainCommand(RoomCode Room, PlayerId Caller);
public sealed record MarkConnectionCommand(RoomCode Room, PlayerId Player, bool Connected);
public sealed record AdvanceIfDueCommand(RoomCode Room);
public sealed record MarkEveryoneGoneCommand(RoomCode Room);

public sealed class CreateRoomHandler(RoomCommandPipeline pipeline, IEventPublisher publisher)
{
    /// <summary>Makes a room with a code no live room has, and seats the caller as host (IKI-17-R1).</summary>
    public async Task<RoomResult> Handle(CreateRoomCommand command)
    {
        if (!DisplayName.TryCreate(command.DisplayName, out var name)) return Refusals.Room(ErrorCode.NameInvalid);
        try
        {
            for (var attempt = 0; attempt < 50; attempt++)
            {
                var room = Room.Create(RoomCode.Generate(pipeline.Random), command.Caller, name, pipeline.Clock.Now, pipeline.RuleSets);
                if (!await pipeline.Rooms.Add(room)) continue;
                var snapshot = pipeline.SnapshotFor(room, command.Caller);
                await publisher.ToPlayer(command.Caller, snapshot.Name, snapshot.Payload);
                return new RoomResult(true, room.Code.Value);
            }
        }
        catch (StoreUnavailableException)
        {
            return Refusals.Room(ErrorCode.TryAgain);
        }
        return Refusals.Room(ErrorCode.RateLimited);
    }
}

public sealed class JoinRoomHandler(RoomCommandPipeline pipeline)
{
    /// <summary>Seats the caller, as a spectator once a match has started, and sends them the room (IKI-17-R5).</summary>
    public async Task<RoomResult> Handle(JoinRoomCommand command)
    {
        if (!RoomCode.TryCreate(command.RoomCode, out var code)) return Refusals.Room(ErrorCode.RoomNotFound);
        if (!DisplayName.TryCreate(command.DisplayName, out var name)) return Refusals.Room(ErrorCode.NameInvalid);
        var result = await pipeline.Run(
            code,
            room =>
            {
                var refused = room.Seat(command.Caller, name, pipeline.Clock.Now);
                if (refused is null) room.MarkConnection(command.Caller, true, pipeline.Random, pipeline.Clock.Now);
                return refused;
            },
            room => [pipeline.SnapshotFor(room, command.Caller)]);
        return result.Ok ? new RoomResult(true, code.Value) : new RoomResult(false, null, result.ErrorCode, result.Message);
    }
}

public sealed class RejoinHandler(RoomCommandPipeline pipeline)
{
    /// <summary>Sends a seated player the room again, and marks them connected (IKI-16-R5).</summary>
    public async Task<CommandResult> Handle(RejoinCommand command)
    {
        if (!RoomCode.TryCreate(command.RoomCode, out var code)) return Refusals.Command(ErrorCode.RoomNotFound);
        return await pipeline.Run(
            code,
            room =>
            {
                if (room.Player(command.Caller) is null) return new RuleViolation(ErrorCode.RoomNotFound);
                room.MarkConnection(command.Caller, true, pipeline.Random, pipeline.Clock.Now);
                return null;
            },
            room => [pipeline.SnapshotFor(room, command.Caller)]);
    }
}

public sealed class LeaveRoomHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(LeaveRoomCommand command) => pipeline.Run(command.Room, room => room.Leave(command.Caller, pipeline.Clock.Now));
}

public sealed class UpdateSettingsHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(UpdateSettingsCommand command) =>
        pipeline.Run(command.Room, room => room.ChangeSettings(command.Caller, ViewBuilder.Settings(command.Settings), pipeline.Clock.Now, pipeline.Random));
}

public sealed class SaveIntroductionHandler(RoomCommandPipeline pipeline)
{
    /// <summary>A player answers one of the room's introduction questions in the lobby (IKI-57-R5).</summary>
    public Task<CommandResult> Handle(SaveIntroductionCommand command) =>
        pipeline.Run(command.Room, room => room.SaveIntroduction(command.Caller, command.QuestionId, command.Text, pipeline.Clock.Now));
}

public sealed class RemovePlayerHandler(RoomCommandPipeline pipeline, IEventPublisher publisher)
{
    /// <summary>Removes a player from the lobby. The removed player is told too, since they are no longer in the room's group (IKI-18-R6).</summary>
    public async Task<CommandResult> Handle(RemovePlayerCommand command)
    {
        var target = new PlayerId(command.PlayerId);
        var version = 0;
        var result = await pipeline.Run(command.Room, room =>
        {
            var refused = room.RemovePlayer(command.Caller, target, pipeline.Clock.Now);
            version = room.Version;
            return refused;
        });
        if (result.Ok) await publisher.ToPlayer(target, "PlayerLeft", new PlayerLeftEvent(version, target.Value));
        return result;
    }
}

public sealed class StartMatchHandler(RoomCommandPipeline pipeline)
{
    /// <summary>The random source decides who sits next to whom for writing in a large group (IKI-40-R11).</summary>
    public Task<CommandResult> Handle(StartMatchCommand command) =>
        pipeline.Run(command.Room, room => room.StartMatch(command.Caller, pipeline.Clock.Now, pipeline.Random));
}

public sealed class SaveSlotHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(SaveSlotCommand command) =>
        pipeline.Run(command.Room, room => room.SaveSlot(command.Caller, command.SlotId, command.Text, pipeline.Clock.Now));
}

public sealed class SetReadyHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(SetReadyCommand command) =>
        pipeline.Run(command.Room, room => room.SetReady(command.Caller, command.Ready, pipeline.Random, pipeline.Clock.Now));
}

public sealed class PlaceCardHandler(RoomCommandPipeline pipeline)
{
    /// <summary>A circle the server does not know is passed on as it is, so that the room refuses it in its proper turn (IKI-16).</summary>
    public Task<CommandResult> Handle(PlaceCardCommand command)
    {
        var circles = command.Circles.Select(name => Enum.TryParse<Circle>(name, ignoreCase: true, out var circle) && Enum.IsDefined(circle) ? circle : (Circle)(-1)).ToList();
        return pipeline.Run(command.Room, room => room.PlaceCard(command.Caller, command.CardId, circles, pipeline.Clock.Now));
    }
}

public sealed class SubmitBoardHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(SubmitBoardCommand command) => pipeline.Run(command.Room, room => room.SubmitBoard(command.Caller, pipeline.Clock.Now));
}

public sealed class CastVoteHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(CastVoteCommand command)
    {
        var category = Enum.TryParse<VoteCategory>(command.Category, ignoreCase: true, out var parsed) && Enum.IsDefined(parsed) ? parsed : (VoteCategory)(-1);
        return pipeline.Run(command.Room, room => room.CastVote(command.Caller, new PlayerId(command.SubjectId), category, command.CardId, pipeline.Clock.Now));
    }
}

public sealed class NextRevealHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(NextRevealCommand command) => pipeline.Run(command.Room, room => room.NextReveal(command.Caller, pipeline.Clock.Now));
}

public sealed class PauseRevealHandler(RoomCommandPipeline pipeline)
{
    /// <summary>The host of a large group pauses the reveal, or lets it carry on (IKI-40-R16).</summary>
    public Task<CommandResult> Handle(PauseRevealCommand command) =>
        pipeline.Run(command.Room, room => room.PauseReveal(command.Caller, command.Paused, pipeline.Clock.Now));
}

public sealed class RemoveCardHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(RemoveCardCommand command) =>
        pipeline.Run(command.Room, room => room.RemoveCard(command.Caller, command.CardId, pipeline.Clock.Now));
}

public sealed class PlayAgainHandler(RoomCommandPipeline pipeline)
{
    public Task<CommandResult> Handle(PlayAgainCommand command) => pipeline.Run(command.Room, room => room.PlayAgain(command.Caller, pipeline.Clock.Now));
}

public sealed class MarkConnectionHandler(RoomCommandPipeline pipeline)
{
    /// <summary>Records that a player's connection came or went. Not a command of a player: the hub reports it.</summary>
    public Task<CommandResult> Handle(MarkConnectionCommand command) => pipeline.Run(command.Room, room =>
    {
        room.MarkConnection(command.Player, command.Connected, pipeline.Random, pipeline.Clock.Now);
        return null;
    });
}

public sealed class AdvanceIfDueHandler(RoomCommandPipeline pipeline)
{
    /// <summary>Moves a room on when its phase timer has run out (IKI-14-R6). The deadline service asks for this.</summary>
    public Task<CommandResult> Handle(AdvanceIfDueCommand command) => pipeline.Run(command.Room, room =>
    {
        room.AdvanceIfDue(pipeline.Random, pipeline.Clock.Now);
        return null;
    });
}

public sealed class MarkEveryoneGoneHandler(RoomCommandPipeline pipeline)
{
    /// <summary>
    /// Marks every player of a room as not connected. The server asks for this for each stored room when it starts:
    /// it holds every connection itself (IKI-15-R8), so after a restart nobody is connected until they come back,
    /// and the grace periods run from now (IKI-24-R7, IKI-24-R9).
    /// </summary>
    public Task<CommandResult> Handle(MarkEveryoneGoneCommand command) => pipeline.Run(command.Room, room =>
    {
        foreach (var player in room.Players.ToList()) room.MarkConnection(player.Id, false, pipeline.Random, pipeline.Clock.Now);
        return null;
    });
}
