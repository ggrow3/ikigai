using System.Collections.Concurrent;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Ikigai.Api;

/// <summary>Which connections belong to which player in which room, so that the server knows when a player has gone.</summary>
public sealed class ConnectionRegistry
{
    private readonly ConcurrentDictionary<string, (PlayerId Player, RoomCode Room)> _connections = new();

    public void Add(string connectionId, PlayerId player, RoomCode room) => _connections[connectionId] = (player, room);

    /// <summary>Forgets a connection. Says which player and room it was, and whether it was that player's last one there.</summary>
    public (PlayerId Player, RoomCode Room, bool Last)? Remove(string connectionId)
    {
        if (!_connections.TryRemove(connectionId, out var entry)) return null;
        return (entry.Player, entry.Room, !_connections.Values.Any(other => other == entry));
    }

    public bool Has(string connectionId) => _connections.ContainsKey(connectionId);

    /// <summary>How many connections are seated in a room, and in how many rooms (IKI-27-R9).</summary>
    public int Connections => _connections.Count;
    public int Rooms => _connections.Values.Select(c => c.Room).Distinct().Count();

    public IReadOnlyList<string> ConnectionsOf(PlayerId player, RoomCode room) =>
        _connections.Where(c => c.Value == (player, room)).Select(c => c.Key).ToList();
}

/// <summary>Sends the contract's events through the hub: to a room's group, or to one player's connections (IKI-15-R5, IKI-15-R6).</summary>
public sealed class SignalREventPublisher(IHubContext<MatchHub> hub) : IEventPublisher
{
    public Task ToRoom(RoomCode room, string name, object payload) => hub.Clients.Group(room.Value).SendAsync(name, payload);

    public Task ToPlayer(PlayerId player, string name, object payload) => hub.Clients.User(player.Value).SendAsync(name, payload);
}

/// <summary>The hub's user identifier is the player identifier from the token, and nothing else (IKI-33-R3).</summary>
public sealed class PlayerIdProvider : IUserIdProvider
{
    public string? GetUserId(HubConnectionContext connection) => connection.User.FindFirst("sub")?.Value;
}

/// <summary>Refuses a connection's commands beyond 10 in one second with RateLimited (IKI-25-R7).</summary>
public sealed class RateLimitFilter : IHubFilter
{
    public const int PerSecond = 10;
    private const string Key = "commandTimes";

    public async ValueTask<object?> InvokeMethodAsync(HubInvocationContext context, Func<HubInvocationContext, ValueTask<object?>> next)
    {
        var times = (Queue<long>)(context.Context.Items[Key] ??= new Queue<long>());
        bool allowed;
        lock (times)
        {
            var now = Environment.TickCount64;
            while (times.Count > 0 && now - times.Peek() >= 1000) times.Dequeue();
            allowed = times.Count < PerSecond;
            if (allowed) times.Enqueue(now);
        }
        if (allowed) return await next(context);
        return context.HubMethod.ReturnType == typeof(Task<RoomResult>) ? Refusals.Room(ErrorCode.RateLimited) : Refusals.Command(ErrorCode.RateLimited);
    }
}

/// <summary>
/// The match hub (IKI-15-R1). A thin adapter: each method names the caller from the connection, never from the
/// payload (IKI-25-R1), makes the command and calls its handler (IKI-15-R4). It holds no rule of the game.
/// </summary>
[Authorize]
public sealed class MatchHub(
    ConnectionRegistry connections, CreateRoomHandler createRoom, JoinRoomHandler joinRoom, RejoinHandler rejoin, LeaveRoomHandler leaveRoom,
    UpdateSettingsHandler updateSettings, RemovePlayerHandler removePlayer, StartMatchHandler startMatch, SaveSlotHandler saveSlot,
    SetReadyHandler setReady, PlaceCardHandler placeCard, SubmitBoardHandler submitBoard, CastVoteHandler castVote, NextRevealHandler nextReveal,
    RemoveCardHandler removeCard, PlayAgainHandler playAgain, MarkConnectionHandler markConnection, PauseRevealHandler pauseReveal, IRoomRepository rooms,
    SaveIntroductionHandler saveIntroduction) : Hub
{
    internal const string RoomKey = "room";

    private PlayerId Caller => new(Context.UserIdentifier ?? throw new HubException("No player."));
    /// <summary>The room this connection is in. A connection whose seat has moved to a newer one is in no room (IKI-24-R12).</summary>
    private RoomCode? Room => Context.Items.TryGetValue(RoomKey, out var room) && connections.Has(Context.ConnectionId) ? (RoomCode?)room : null;

    private static readonly Task<CommandResult> NoRoom = Task.FromResult(Refusals.Command(ErrorCode.RoomNotFound));

    public async Task<RoomResult> CreateRoom(string displayName)
    {
        var result = await createRoom.Handle(new CreateRoomCommand(Caller, displayName));
        if (result.Ok) await Enter(result.RoomCode!);
        return result;
    }

    public async Task<RoomResult> JoinRoom(string roomCode, string displayName)
    {
        var result = await joinRoom.Handle(new JoinRoomCommand(roomCode, Caller, displayName));
        if (result.Ok) await Enter(result.RoomCode!);
        return result;
    }

    public async Task<CommandResult> Rejoin(string roomCode)
    {
        var result = await rejoin.Handle(new RejoinCommand(roomCode, Caller));
        if (result.Ok && RoomCode.TryCreate(roomCode, out var code)) await Enter(code.Value);
        return result;
    }

    public async Task<CommandResult> LeaveRoom()
    {
        if (Room is not { } room) return await NoRoom;
        var result = await leaveRoom.Handle(new LeaveRoomCommand(room, Caller));
        if (result.Ok) await Exit();
        return result;
    }

    public Task<CommandResult> UpdateSettings(SettingsDto settings) =>
        Room is { } room ? updateSettings.Handle(new UpdateSettingsCommand(room, Caller, settings)) : NoRoom;

    public async Task<CommandResult> RemovePlayer(string playerId)
    {
        if (Room is not { } room) return await NoRoom;
        var result = await removePlayer.Handle(new RemovePlayerCommand(room, Caller, playerId));
        // The removed player's connections stop hearing the room (IKI-18-R6).
        if (result.Ok)
            foreach (var connection in connections.ConnectionsOf(new PlayerId(playerId), room))
            {
                connections.Remove(connection);
                await Groups.RemoveFromGroupAsync(connection, room.Value);
            }
        return result;
    }

    /// <summary>The caller answers one of the room's introduction questions, or with no text takes an answer back (IKI-57-R5, IKI-57-R7).</summary>
    public Task<CommandResult> SaveIntroduction(string questionId, string text) =>
        Room is { } room ? saveIntroduction.Handle(new SaveIntroductionCommand(room, Caller, questionId ?? "", text ?? "")) : NoRoom;

    public Task<CommandResult> StartMatch() => Room is { } room ? startMatch.Handle(new StartMatchCommand(room, Caller)) : NoRoom;

    public Task<CommandResult> SaveSlot(string slotId, string text) =>
        Room is { } room ? saveSlot.Handle(new SaveSlotCommand(room, Caller, slotId, text ?? "")) : NoRoom;

    public Task<CommandResult> SetReady(bool ready) => Room is { } room ? setReady.Handle(new SetReadyCommand(room, Caller, ready)) : NoRoom;

    public Task<CommandResult> PlaceCard(string cardId, string[] circles) =>
        Room is { } room ? placeCard.Handle(new PlaceCardCommand(room, Caller, cardId, circles ?? [])) : NoRoom;

    public Task<CommandResult> SubmitBoard() => Room is { } room ? submitBoard.Handle(new SubmitBoardCommand(room, Caller)) : NoRoom;

    public Task<CommandResult> CastVote(string subjectId, string category, string cardId) =>
        Room is { } room ? castVote.Handle(new CastVoteCommand(room, Caller, subjectId, category, cardId)) : NoRoom;

    public Task<CommandResult> NextReveal() => Room is { } room ? nextReveal.Handle(new NextRevealCommand(room, Caller)) : NoRoom;

    public Task<CommandResult> SetRevealPaused(bool paused) => Room is { } room ? pauseReveal.Handle(new PauseRevealCommand(room, Caller, paused)) : NoRoom;

    public Task<CommandResult> RemoveCard(string cardId) => Room is { } room ? removeCard.Handle(new RemoveCardCommand(room, Caller, cardId)) : NoRoom;

    public Task<CommandResult> PlayAgain() => Room is { } room ? playAgain.Handle(new PlayAgainCommand(room, Caller)) : NoRoom;

    /// <summary>When a player's last connection to a room goes, the room is told, so that no phase waits for them (IKI-14-R5).</summary>
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (connections.Remove(Context.ConnectionId) is { Last: true } gone)
            await markConnection.Handle(new MarkConnectionCommand(gone.Room, gone.Player, false));
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>Puts this connection in the room's group, and takes it out of any room it was in before (IKI-15-R5).</summary>
    private async Task Enter(string roomCode)
    {
        if (!RoomCode.TryCreate(roomCode, out var code)) return;
        if (Room is { } before && before != code) await Exit();
        // The same player in a second tab: the seat moves to this connection, and the older one is told (IKI-24-R12).
        var olderOnes = connections.ConnectionsOf(Caller, code).Where(id => id != Context.ConnectionId).ToList();
        if (olderOnes.Count > 0)
        {
            var version = (await rooms.Get(code))?.Version ?? 0;
            foreach (var older in olderOnes)
            {
                connections.Remove(older);
                await Groups.RemoveFromGroupAsync(older, code.Value);
                await Clients.Client(older).SendAsync("ConnectionReplaced", new ConnectionReplacedEvent(version, code.Value));
            }
        }
        Context.Items[RoomKey] = code;
        connections.Add(Context.ConnectionId, Caller, code);
        await Groups.AddToGroupAsync(Context.ConnectionId, code.Value);
    }

    private async Task Exit()
    {
        if (Room is not { } room) return;
        connections.Remove(Context.ConnectionId);
        Context.Items.Remove(RoomKey);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, room.Value);
    }
}
