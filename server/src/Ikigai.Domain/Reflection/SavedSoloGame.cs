// The Reflection context on the server (IKI-11). The solo game is played in the browser; the server only keeps the
// last game each player saved, so that it is there when they come back.
using Ikigai.Domain.Identity;

namespace Ikigai.Domain.Reflection;

/// <summary>One player's saved solo game: the cleaned game as JSON text, and when it was saved (IKI-11-R2).</summary>
public sealed record SavedSoloGame(PlayerId Owner, string Game, DateTimeOffset SavedAt);

/// <summary>Where saved solo games are kept, one for each player. The infrastructure layer implements it (IKI-34-R8).</summary>
public interface ISoloGameRepository
{
    Task<SavedSoloGame?> Get(PlayerId owner);

    /// <summary>Keeps the game in place of the one before (IKI-11-R2).</summary>
    Task Save(SavedSoloGame game);
    Task Remove(PlayerId owner);
}
