// The Shared Kernel (IKI-34): circles, circle sets, regions and card text. The same rules exist in TypeScript in
// web/src/domain/shared, and both sides are held to the cases in shared/rule-cases.json (IKI-34-R11).
using System.Text;

namespace Ikigai.Domain.Shared;

/// <summary>One of the four circles, in their fixed order.</summary>
public enum Circle
{
    Love,
    Good,
    Needs,
    Paid,
}

/// <summary>Where the domain gets its random numbers, so that tests can supply fixed ones (IKI-34-R12).</summary>
public interface IRandomSource
{
    /// <summary>A number from 0 up to, but not including, 1.</summary>
    double Next();
}

/// <summary>
/// The circles a card has been placed in. Never empty, always in the order love, good, needs, paid, compared by
/// value, and unchangeable once made (IKI-34-R5).
/// </summary>
public sealed class CircleSet : IEquatable<CircleSet>
{
    private CircleSet(Circle[] circles)
    {
        Circles = circles;
        Key = string.Join('+', circles.Select(c => c.ToString().ToLowerInvariant()));
    }

    public IReadOnlyList<Circle> Circles { get; }

    /// <summary>The circles joined in the fixed order, for example "love+paid". It identifies the region (IKI-8-R1).</summary>
    public string Key { get; }

    public int Count => Circles.Count;

    /// <summary>Makes a circle set from circles given in any order. Fails if none is given or one is not a circle.</summary>
    public static CircleSet Of(IEnumerable<Circle> circles)
    {
        var members = circles.Distinct().Order().ToArray();
        if (members.Length == 0) throw new ArgumentException("A circle set needs at least one circle.", nameof(circles));
        if (members.Any(c => !Enum.IsDefined(c))) throw new ArgumentException("That is not a circle.", nameof(circles));
        return new CircleSet(members);
    }

    public bool Contains(Circle circle) => Circles.Contains(circle);

    public bool Equals(CircleSet? other) => other is not null && other.Key == Key;

    public override bool Equals(object? obj) => Equals(obj as CircleSet);

    public override int GetHashCode() => Key.GetHashCode(StringComparison.Ordinal);

    public override string ToString() => Key;
}

/// <summary>The named area a circle set belongs to, for example Passion or Ikigai (IKI-8).</summary>
public sealed record Region
{
    private static readonly Dictionary<string, (string Name, string Note)> Table = new()
    {
        ["love"] = ("What you love", "Pure enjoyment so far. Could it become a skill, help someone, or earn?"),
        ["good"] = ("What you are good at", "A strength on its own. Do you enjoy it? Does anyone need it?"),
        ["needs"] = ("What the world needs", "A need you have noticed. Where could you fit into it?"),
        ["paid"] = ("What you can be paid for", "A way to earn. Is there any joy or purpose in it for you?"),
        ["love+good"] = ("Passion", "You love it and you are good at it."),
        ["love+needs"] = ("Mission", "You love it and the world needs it."),
        ["good+paid"] = ("Profession", "You are good at it and it can pay."),
        ["needs+paid"] = ("Vocation", "The world needs it and it can pay."),
        ["love+good+needs"] = ("Loved, skilled and needed", "Fulfilling and useful, but nobody is paying for it yet."),
        ["love+good+paid"] = ("Loved, skilled and paid", "Satisfying and it pays, but who else does it help?"),
        ["love+needs+paid"] = ("Loved, needed and paid", "Exciting and worthwhile, but the skill is still growing."),
        ["good+needs+paid"] = ("Skilled, needed and paid", "Dependable and useful, but it does not light you up."),
        ["love+paid"] = ("Loved and paid", "You would enjoy it and it could pay. Are you good at it yet, and who needs it?"),
        ["good+needs"] = ("Skilled and needed", "You can do it and it matters. Would you enjoy it, and could it pay?"),
        ["love+good+needs+paid"] = ("Ikigai", "You love it, you are good at it, the world needs it, and it can pay."),
    };

    private Region(string key, string name, string note)
    {
        Key = key;
        Name = name;
        Note = note;
    }

    public string Key { get; }
    public string Name { get; }
    public string Note { get; }

    /// <summary>All four circles (IKI-8-R3).</summary>
    public bool IsIkigai => Key == "love+good+needs+paid";

    /// <summary>Two circles that sit opposite each other and so have no area of their own on the diagram.</summary>
    public bool IsOppositePair => Key is "love+paid" or "good+needs";

    public static Region From(CircleSet circles)
    {
        var (name, note) = Table[circles.Key];
        return new Region(circles.Key, name, note);
    }
}

/// <summary>
/// The short statement on a card: control characters removed, repeated whitespace collapsed, the ends trimmed, never
/// empty and at most 80 characters (IKI-5-R7, IKI-25-R5). Compared by value and unchangeable (IKI-34-R5).
/// </summary>
public sealed record CardText
{
    public const int MaxLength = 80;

    private CardText(string value) => Value = value;

    public string Value { get; }

    /// <summary>What is left of typed text once it is cleaned. It may be empty or too long to be a card.</summary>
    public static string Clean(string? raw)
    {
        var cleaned = new StringBuilder();
        var space = false;
        foreach (var letter in raw ?? "")
        {
            if (char.IsWhiteSpace(letter)) space = cleaned.Length > 0;
            else if (!char.IsControl(letter))
            {
                if (space) cleaned.Append(' ');
                space = false;
                cleaned.Append(letter);
            }
        }
        return cleaned.ToString();
    }

    public static bool TryCreate(string? raw, out CardText? text)
    {
        var cleaned = Clean(raw);
        text = cleaned.Length is >= 1 and <= MaxLength ? new CardText(cleaned) : null;
        return text is not null;
    }

    /// <summary>Cleans the text and makes a card text from it. Fails if nothing is left or it is too long.</summary>
    public static CardText Create(string raw) =>
        TryCreate(raw, out var text) ? text! : throw new ArgumentException("Card text must be 1 to 80 characters.", nameof(raw));

    public override string ToString() => Value;
}
