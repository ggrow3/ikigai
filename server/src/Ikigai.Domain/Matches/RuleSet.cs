// The rule set of the Match context (IKI-50): the game's numbers, held as data and handed to the code that uses
// them. What the game does with the numbers stays in the Room, the Match and the domain services.
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ikigai.Domain.Matches;

/// <summary>One row of the variant table: what a match is like for a number of players, or for a run of them (IKI-40-R1).</summary>
public sealed record PlayerRow(int From, int To, Variant Variant, int SlotsPerSubject, int AuthorsPerSubject, int VotesPerCategory);

/// <summary>What an author scores for each circle a card was placed in, and for each vote it was given (IKI-22).</summary>
public sealed record PointValues(int PerCircle, int PerVote);

/// <summary>What a setting starts at, and the range a host may set it within (IKI-14-R8).</summary>
public sealed record Limits(int Default, int Min, int Max)
{
    public bool Holds(int value) => value >= Min && value <= Max;
}

public sealed record TimerValues(Limits WritingSeconds, Limits BuildingSeconds, Limits VotingSeconds, int GallerySecondsPerBoard, int GallerySecondsCap, int RevealSecondsPerBoard);

/// <summary>The share of a hand that may be chosen, and the size below which a hand may be chosen whole (IKI-20-R4, IKI-40-R20).</summary>
public sealed record ChoiceValues(Limits Percent, int WholeHandBelow);

/// <summary>Everything a rule set holds: values and tables only (IKI-50-R10).</summary>
public sealed record RuleValues(IReadOnlyList<PlayerRow> Variants, PointValues Points, TimerValues Timers, ChoiceValues Choice, bool ShowAuthors);

/// <summary>
/// The rules of a match as the domain reads them (IKI-50-R2). The Room, the Match, the SlotAllocator and the
/// ScoreCalculator take every number from here. The same id and version always mean the same values (IKI-50-R3).
/// </summary>
public interface IRuleSet
{
    string Id { get; }
    int Version { get; }
    string Name { get; }
    RuleValues Values { get; }

    /// <summary>The fewest and the most players a match can start with.</summary>
    int MinPlayers { get; }
    int MaxPlayers { get; }

    /// <summary>The row of the variant table for a number of players, or null when no match can be played with that many.</summary>
    PlayerRow? RowFor(int players);

    int PointsPerCircle { get; }
    int PointsPerVote { get; }

    /// <summary>The settings of a room nobody has changed.</summary>
    MatchSettings DefaultSettings { get; }

    /// <summary>Whether every setting is within its range.</summary>
    bool Allows(MatchSettings settings);

    /// <summary>How many cards of a hand may be chosen: the share, rounded up, or the whole of a small hand.</summary>
    int ChoiceLimit(int hand, int choicePercent);

    /// <summary>How long a large group has to vote on a number of boards shown together (IKI-40-R15).</summary>
    TimeSpan GalleryTime(int boards);

    /// <summary>How long each board of a large group is revealed before the next (IKI-40-R16).</summary>
    TimeSpan RevealTimePerBoard { get; }
}

/// <summary>The rule sets a server may use (IKI-50-R6, IKI-50-R7).</summary>
public interface IRuleSets
{
    /// <summary>The rule set a match that starts now is played under.</summary>
    IRuleSet Current { get; }

    /// <summary>A rule set a match was started under, or null when this server does not have it.</summary>
    IRuleSet? Find(string id, int version);
}

/// <summary>A rule set document could not be read, or its values cannot make a game.</summary>
public sealed class RuleSetInvalidException(string message) : Exception(message);

/// <summary>A rule set read from a document, or built from values in a test.</summary>
public sealed class RuleSet : IRuleSet
{
    private static readonly JsonSerializerOptions Strict = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        RespectRequiredConstructorParameters = true,
        RespectNullableAnnotations = true,
        Converters = { new JsonStringEnumConverter(namingPolicy: null, allowIntegerValues: false) },
    };

    private sealed record File(string Id, int Version, string Name, RuleValues Rules, JsonElement? Validation = null);

    public RuleSet(string id, int version, string name, RuleValues values)
    {
        var problems = ProblemsIn(values).ToList();
        if (string.IsNullOrWhiteSpace(id)) problems.Add("A rule set needs an id.");
        if (version < 1) problems.Add("A rule set's version is 1 or more.");
        if (problems.Count > 0) throw new RuleSetInvalidException(string.Join(" ", problems));
        (Id, Version, Name, Values) = (id, version, name, values);
    }

    public string Id { get; }
    public int Version { get; }
    public string Name { get; }
    public RuleValues Values { get; }

    public int MinPlayers => Values.Variants[0].From;
    public int MaxPlayers => Values.Variants[^1].To;
    public PlayerRow? RowFor(int players) => Values.Variants.FirstOrDefault(row => players >= row.From && players <= row.To);
    public int PointsPerCircle => Values.Points.PerCircle;
    public int PointsPerVote => Values.Points.PerVote;

    public MatchSettings DefaultSettings => new(
        Values.Timers.WritingSeconds.Default, Values.Timers.BuildingSeconds.Default, Values.Timers.VotingSeconds.Default, Values.Choice.Percent.Default, Values.ShowAuthors);

    public bool Allows(MatchSettings settings) =>
        Values.Timers.WritingSeconds.Holds(settings.WritingSeconds) && Values.Timers.BuildingSeconds.Holds(settings.BuildingSeconds)
        && Values.Timers.VotingSeconds.Holds(settings.VotingSeconds) && Values.Choice.Percent.Holds(settings.ChoicePercent);

    public int ChoiceLimit(int hand, int choicePercent) => hand < Values.Choice.WholeHandBelow ? hand : (hand * choicePercent + 99) / 100;

    public TimeSpan GalleryTime(int boards) => TimeSpan.FromSeconds(Math.Min(Values.Timers.GallerySecondsCap, Values.Timers.GallerySecondsPerBoard * boards));

    public TimeSpan RevealTimePerBoard => TimeSpan.FromSeconds(Values.Timers.RevealSecondsPerBoard);

    /// <summary>
    /// Reads a rule set document. A value that is not a plain number, name or yes/no, a name the document does not
    /// have, or values that cannot make a game are refused (IKI-50-R10). Whether the validator passed the document
    /// is not looked at here; the server's provider does that (IKI-50-R5).
    /// </summary>
    public static RuleSet Read(string json)
    {
        try
        {
            var file = JsonSerializer.Deserialize<File>(json, Strict) ?? throw new RuleSetInvalidException("The rule set document is empty.");
            return new RuleSet(file.Id, file.Version, file.Name, file.Rules);
        }
        catch (JsonException wrong)
        {
            throw new RuleSetInvalidException($"The rule set document cannot be read: {wrong.Message}");
        }
    }

    /// <summary>Why a set of values cannot make a game, in words. Empty when it can.</summary>
    public static IReadOnlyList<string> ProblemsIn(RuleValues values)
    {
        var problems = new List<string>();
        var rows = values.Variants;
        if (rows.Count == 0) problems.Add("The variant table has no rows.");
        for (var i = 0; i < rows.Count; i++)
        {
            var row = rows[i];
            var span = row.From == row.To ? $"{row.From} players" : $"{row.From} to {row.To} players";
            if (row.From < 2 || row.To < row.From || row.To > Room.MaxSeats) problems.Add($"The row for {span} is outside 2 to {Room.MaxSeats} players.");
            if (i > 0 && row.From <= rows[i - 1].To) problems.Add($"{row.From} players are given two rows.");
            if (i > 0 && row.From > rows[i - 1].To + 1) problems.Add($"{rows[i - 1].To + 1} players are given no row.");
            if (!Enum.IsDefined(row.Variant)) problems.Add($"The row for {span} names no variant.");
            if (row.Variant == Variant.Duo && (row.From != 2 || row.To != 2)) problems.Add("Duo is a game for exactly 2 players.");
            if (row.SlotsPerSubject < 1) problems.Add($"The row for {span} gives no card to write.");
            if (row.AuthorsPerSubject < 1 || row.AuthorsPerSubject > row.From - 1) problems.Add($"The row for {span} asks for more authors than there are other players, or for none.");
            if (row.Variant != Variant.LargeGroup && row.AuthorsPerSubject != row.To - 1) problems.Add($"In the row for {span} everyone writes about everyone else, so it is for one number of players and that many authors less one.");
            if (row.VotesPerCategory < 1 || (row.Variant != Variant.LargeGroup && row.VotesPerCategory != 1)) problems.Add($"The row for {span} gives a number of votes the variant cannot have.");
        }
        if (values.Points.PerCircle < 0 || values.Points.PerVote < 0) problems.Add("Points cannot be less than 0.");
        void Check(string name, Limits limits, int least, int most)
        {
            if (limits.Min < least || limits.Max > most || limits.Min > limits.Max || !limits.Holds(limits.Default)) problems.Add($"The range of {name} is not a range with its starting value inside it.");
        }
        Check("the writing time", values.Timers.WritingSeconds, 1, 86_400);
        Check("the building time", values.Timers.BuildingSeconds, 1, 86_400);
        Check("the voting time", values.Timers.VotingSeconds, 1, 86_400);
        Check("the share of a hand", values.Choice.Percent, 1, 100);
        if (values.Timers.GallerySecondsPerBoard < 1 || values.Timers.GallerySecondsCap < values.Timers.GallerySecondsPerBoard || values.Timers.RevealSecondsPerBoard < 1)
            problems.Add("The times for a large group are not times.");
        if (values.Choice.WholeHandBelow < 0) problems.Add("The size of a small hand cannot be less than 0.");
        return problems;
    }
}

/// <summary>
/// The rule sets that are built into the server: every published document in the repository's rules folder
/// (IKI-50-R4). The standard one is what a room uses when it is given no others, as in the domain's own tests.
/// </summary>
public sealed class ShippedRules : IRuleSets
{
    public const string StandardId = "standard";

    private static readonly Lazy<IReadOnlyDictionary<string, string>> Texts = new(() =>
    {
        var assembly = typeof(ShippedRules).Assembly;
        var texts = new Dictionary<string, string>();
        foreach (var name in assembly.GetManifestResourceNames().Where(n => n.EndsWith(".json", StringComparison.Ordinal)).Order(StringComparer.Ordinal))
        {
            using var reader = new StreamReader(assembly.GetManifestResourceStream(name)!);
            texts[name] = reader.ReadToEnd();
        }
        return texts;
    });

    private static readonly Lazy<ShippedRules> Shipped = new(() => new ShippedRules(Texts.Value.Values.Select(RuleSet.Read)));

    private readonly List<IRuleSet> _sets;

    private ShippedRules(IEnumerable<IRuleSet> sets)
    {
        _sets = sets.ToList();
        Current = _sets.Where(set => set.Id == StandardId).OrderByDescending(set => set.Version).FirstOrDefault()
            ?? throw new RuleSetInvalidException("No published standard rule set is built into the server.");
    }

    /// <summary>The rule sets built into this server.</summary>
    public static ShippedRules All => Shipped.Value;

    /// <summary>The newest standard rule set built into this server.</summary>
    public static IRuleSet Standard => All.Current;

    /// <summary>The text of every document built in, by its file name, so that the provider can check their stamps.</summary>
    public static IReadOnlyDictionary<string, string> Documents => Texts.Value;

    public IRuleSet Current { get; }
    public IReadOnlyList<IRuleSet> Sets => _sets;
    public IRuleSet? Find(string id, int version) => _sets.FirstOrDefault(set => set.Id == id && set.Version == version);
}
