// Stores that keep everything in the server's memory. They stand in for the NoSQL store until slice 6 (IKI-32):
// a match is lost when the server stops.
using System.Collections.Concurrent;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;

namespace Ikigai.Infrastructure;

public sealed class InMemoryRoomRepository : IRoomRepository
{
    private readonly ConcurrentDictionary<string, Room> _rooms = new();

    public Task<Room?> Get(RoomCode code) => Task.FromResult(_rooms.GetValueOrDefault(code.Value));

    /// <summary>False when a live room already has that code (IKI-17-R1).</summary>
    public Task<bool> Add(Room room) => Task.FromResult(_rooms.TryAdd(room.Code.Value, room));

    public Task Save(Room room, int expectedVersion)
    {
        _rooms[room.Code.Value] = room;
        return Task.CompletedTask;
    }

    public Task Remove(RoomCode code)
    {
        _rooms.TryRemove(code.Value, out _);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<RoomCode>> FindDue(DateTimeOffset now) =>
        Task.FromResult<IReadOnlyList<RoomCode>>(_rooms.Values.Where(r => !r.IsClosed && r.Deadline <= now).Select(r => r.Code).ToList());
}

public sealed class InMemoryPlayerRepository : IPlayerRepository
{
    private readonly ConcurrentDictionary<string, Player> _players = new();

    public Task<Player?> Get(PlayerId id) => Task.FromResult(_players.GetValueOrDefault(id.Value));

    public Task Save(Player player)
    {
        _players[player.Id.Value] = player;
        return Task.CompletedTask;
    }
}

public sealed class SystemClock : IClock
{
    public DateTimeOffset Now => DateTimeOffset.UtcNow;
}

public sealed class SystemRandom : IRandomSource
{
    public double Next() => Random.Shared.NextDouble();
}
