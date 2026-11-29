// Saving the solo game (IKI-11). The game is played in the browser. The server checks and cleans what it is sent
// before keeping it (IKI-11-R6); the client has the same rules in web/src/domain/reflection/savedGame.ts, and both
// are held to the cases in shared/rule-cases.json.
using System.Text.Json;
using System.Text.Json.Nodes;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Reflection;
using Ikigai.Domain.Shared;

namespace Ikigai.Application;

/// <summary>Checks a saved solo game and cleans what can be cleaned (IKI-11-R6).</summary>
public static class SoloGameCleaner
{
    public const int MaxDeckItems = 200;
    public const int MaxCards = 500;
    public const int MaxHistory = 500;
    public const int MaxFriendItems = 20;
    public const int MaxDeckText = 200;
    /// <summary>The most cards aboard a voyage: 12 at cast off, and the one that came back (IKI-62).</summary>
    public const int MaxAboard = 13;
    private const int LastIsland = 3;

    private static readonly string[] Circles = ["love", "good", "needs", "paid"];
    private static readonly string[] Sources = ["deck", "prompt", "own", "friend"];
    private static readonly string[] Phases = ["play", "handover", "friend", "handback", "review"];
    private static readonly string[] Stages = ["dock", "island", "return", "arrived"];

    /// <summary>The cleaned game, or null when it is not a saved game at all.</summary>
    public static JsonObject? Clean(JsonElement raw)
    {
        if (raw.ValueKind != JsonValueKind.Object) return null;
        if (Whole(raw, "v") != 1) return null;
        var mode = Text(raw, "mode");
        if (mode is not ("quick" or "full" or "voyage")) return null;
        // A game of the mode voyage with no voyage is not a saved game (IKI-62-R32).
        JsonElement voyage = default;
        if (mode == "voyage" && (!raw.TryGetProperty("voyage", out voyage) || voyage.ValueKind != JsonValueKind.Object)) return null;
        if (!raw.TryGetProperty("deck", out var deckRaw) || deckRaw.ValueKind != JsonValueKind.Array || deckRaw.GetArrayLength() > MaxDeckItems) return null;
        if (!raw.TryGetProperty("cards", out var cardsRaw) || cardsRaw.ValueKind != JsonValueKind.Array || cardsRaw.GetArrayLength() > MaxCards) return null;

        var deck = new JsonArray();
        foreach (var item in deckRaw.EnumerateArray())
        {
            if (item.ValueKind != JsonValueKind.Object) return null;
            var kind = Text(item, "kind");
            var text = Text(item, "text");
            if (text is null || text.Length == 0 || text.Length > MaxDeckText) return null;
            if (kind == "deck")
            {
                var card = new JsonObject { ["kind"] = "deck", ["text"] = text };
                if (IsTrue(item, "duel")) card["duel"] = true;
                deck.Add(card);
            }
            else if (kind == "prompt" && Circles.Contains(Text(item, "circle"))) deck.Add(new JsonObject { ["kind"] = "prompt", ["circle"] = Text(item, "circle"), ["text"] = text });
            else return null;
        }

        // Cards: text cleaned and cut, unknown circles removed, cards with no text or no circle dropped, unknown
        // sources set to "own". A card whose id cannot be right is given the next free one.
        var kept = new List<(long? Id, string Text, string Source, string[] Circles)>();
        foreach (var card in cardsRaw.EnumerateArray())
        {
            if (card.ValueKind != JsonValueKind.Object) continue;
            var text = Cut(Text(card, "text"));
            var circles = card.TryGetProperty("circles", out var list) && list.ValueKind == JsonValueKind.Array
                ? Circles.Where(known => list.EnumerateArray().Any(c => c.ValueKind == JsonValueKind.String && c.GetString() == known)).ToArray()
                : [];
            if (text.Length == 0 || circles.Length == 0) continue;
            var source = Text(card, "source");
            var id = Whole(card, "id");
            kept.Add((id is >= 1 && kept.All(k => k.Id != id) ? id : null, text, Sources.Contains(source) ? source! : "own", circles));
        }
        var highest = kept.Max(k => k.Id) ?? 0;
        var cards = new JsonArray();
        var ids = new List<long>();
        foreach (var card in kept)
        {
            var id = card.Id ?? ++highest;
            ids.Add(id);
            cards.Add(new JsonObject
            {
                ["id"] = id, ["text"] = card.Text, ["source"] = card.Source, ["circles"] = new JsonArray(card.Circles.Select(c => (JsonNode)c).ToArray()),
            });
        }

        var history = new JsonArray();
        foreach (var entry in List(raw, "history").TakeLast(MaxHistory))
        {
            if (entry.ValueKind != JsonValueKind.Object || !entry.TryGetProperty("adv", out var adv) || adv.ValueKind is not (JsonValueKind.True or JsonValueKind.False)) continue;
            var isNull = !entry.TryGetProperty("id", out var idRaw) || idRaw.ValueKind == JsonValueKind.Null;
            var id = Whole(entry, "id");
            if (!isNull && (id is null || !ids.Contains(id.Value))) continue;
            var cleanedEntry = new JsonObject { ["id"] = isNull ? null : id, ["adv"] = adv.GetBoolean() };
            if (IsTrue(entry, "duel")) cleanedEntry["duel"] = true;
            AddMarks(cleanedEntry, entry, deck);
            history.Add(cleanedEntry);
        }

        var position = Whole(raw, "pos") ?? 0;
        var nextId = Whole(raw, "nextId") ?? 0;
        var phase = Text(raw, "phase");
        var game = new JsonObject
        {
            ["v"] = 1,
            ["phase"] = Phases.Contains(phase) ? phase : "play",
            ["mode"] = mode,
            ["deck"] = deck,
            ["pos"] = Math.Clamp(position, 0, deck.Count),
            ["cards"] = cards,
            ["history"] = history,
            ["friendQueue"] = FriendItems(raw, "friendQueue", withPrompt: false),
            ["pending"] = FriendItems(raw, "pending", withPrompt: true),
            ["nextId"] = Math.Max(nextId, highest + 1),
        };
        AddMarks(game, raw, deck);
        if (IsTrue(raw, "lookDone")) game["lookDone"] = true;
        if (mode == "voyage") game["voyage"] = CleanVoyage(voyage);
        return game;
    }

    /// <summary>
    /// The voyage of a saved game, cleaned (IKI-62-R31): each card aboard has its text cleaned and cut and only known
    /// circles, at most 13 cards are aboard, an unknown stage is the dock, and the island and the place are within
    /// their limits. What is true of a voyage beyond that is put right by the client when the game is read back.
    /// </summary>
    private static JsonObject CleanVoyage(JsonElement raw)
    {
        var aboard = new JsonArray();
        foreach (var item in List(raw, "aboard"))
        {
            if (aboard.Count == MaxAboard) break;
            if (item.ValueKind != JsonValueKind.Object) continue;
            var text = Cut(Text(item, "text"));
            if (text.Length == 0) continue;
            var circles = item.TryGetProperty("circles", out var list) && list.ValueKind == JsonValueKind.Array
                ? Circles.Where(known => list.EnumerateArray().Any(c => c.ValueKind == JsonValueKind.String && c.GetString() == known)).ToArray()
                : [];
            var card = new JsonObject { ["text"] = text };
            if (IsTrue(item, "own")) card["own"] = true;
            card["circles"] = new JsonArray(circles.Select(c => (JsonNode)c).ToArray());
            aboard.Add(card);
        }
        var stage = Text(raw, "stage");
        var cleaned = new JsonObject
        {
            ["stage"] = Stages.Contains(stage) ? stage : "dock",
            ["island"] = Math.Clamp(Whole(raw, "island") ?? 0, 0, LastIsland),
            ["at"] = Math.Clamp(Whole(raw, "at") ?? 0, 0, aboard.Count),
            ["aboard"] = aboard,
        };
        var back = Cut(Text(raw, "back"));
        if (back.Length > 0) cleaned["back"] = back;
        return cleaned;
    }

    /// <summary>
    /// The marks of IKI-54, kept where they can be right and left out otherwise: a duel choice is 0 or 1, and a
    /// second-look card is a deck card of this deck.
    /// </summary>
    private static void AddMarks(JsonObject cleaned, JsonElement owner, JsonArray deck)
    {
        if (Whole(owner, "pick") is 0 or 1) cleaned["pick"] = Whole(owner, "pick");
        var look = Whole(owner, "look");
        if (look is >= 0 && look < deck.Count && deck[(int)look.Value]!["kind"]!.GetValue<string>() == "deck") cleaned["look"] = look;
    }

    private static bool IsTrue(JsonElement owner, string name) =>
        owner.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.True;

    private static JsonArray FriendItems(JsonElement raw, string name, bool withPrompt)
    {
        var items = new JsonArray();
        foreach (var item in List(raw, name).Take(MaxFriendItems))
        {
            if (item.ValueKind != JsonValueKind.Object) continue;
            var circle = Text(item, "circle");
            var text = Cut(Text(item, "text"));
            if (!Circles.Contains(circle) || text.Length == 0) continue;
            var cleaned = new JsonObject { ["circle"] = circle, ["text"] = text };
            if (withPrompt)
            {
                var prompt = Text(item, "prompt") ?? "";
                cleaned["prompt"] = prompt.Length > MaxDeckText ? prompt[..MaxDeckText] : prompt;
            }
            items.Add(cleaned);
        }
        return items;
    }

    /// <summary>Card text cleaned, then cut to 80 characters.</summary>
    private static string Cut(string? text)
    {
        var cleaned = CardText.Clean(text ?? "");
        return cleaned.Length > CardText.MaxLength ? cleaned[..CardText.MaxLength].TrimEnd() : cleaned;
    }

    private static string? Text(JsonElement owner, string name) =>
        owner.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    /// <summary>A whole number, however it was written (1 or 1.0), or null.</summary>
    private static long? Whole(JsonElement owner, string name)
    {
        if (!owner.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.Number || !value.TryGetDouble(out var number)) return null;
        return Math.Abs(number) <= 9_007_199_254_740_991 && Math.Floor(number) == number ? (long)number : null;
    }

    private static IEnumerable<JsonElement> List(JsonElement owner, string name) =>
        owner.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.Array ? value.EnumerateArray() : [];
}

/// <summary>The use cases of the saved solo game: keep it, give it back, erase it (IKI-11-R2, IKI-11-R3, IKI-11-R9).</summary>
public sealed class SoloGameService(ISoloGameRepository games, IClock clock)
{
    /// <summary>Keeps a game once it is checked and cleaned. False when it is not a saved game; nothing is kept then.</summary>
    public async Task<bool> Save(PlayerId owner, JsonElement game)
    {
        var cleaned = SoloGameCleaner.Clean(game);
        if (cleaned is null) return false;
        await games.Save(new SavedSoloGame(owner, cleaned.ToJsonString(), clock.Now));
        return true;
    }

    /// <summary>The player's saved game as JSON text, or null when there is none.</summary>
    public async Task<string?> Get(PlayerId owner) => (await games.Get(owner))?.Game;

    public Task Erase(PlayerId owner) => games.Remove(owner);
}
