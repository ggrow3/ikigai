// The Identity context (IKI-33): anonymous players. A player is only an identifier and two times.
namespace Ikigai.Domain.Identity;

/// <summary>Who a player is. It never changes (IKI-34 invariants).</summary>
public readonly record struct PlayerId(string Value)
{
    public override string ToString() => Value;
}

/// <summary>An anonymous player: the identifier, when it was made and when it was last seen, and nothing else (IKI-33-R6).</summary>
public sealed class Player(PlayerId id, DateTimeOffset createdAt)
{
    public PlayerId Id { get; } = id;
    public DateTimeOffset CreatedAt { get; } = createdAt;
    public DateTimeOffset LastSeenAt { get; private set; } = createdAt;

    public void Seen(DateTimeOffset now) => LastSeenAt = now > LastSeenAt ? now : LastSeenAt;
}

/// <summary>Where players are kept. The infrastructure layer implements it (IKI-34-R8).</summary>
public interface IPlayerRepository
{
    Task<Player?> Get(PlayerId id);
    Task Save(Player player);
}
