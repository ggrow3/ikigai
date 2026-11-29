// Introductions (IKI-57): the questions a room asks players who do not know each other, and their answers.
using Ikigai.Domain.Identity;
using Ikigai.Domain.Shared;

namespace Ikigai.Domain.Matches;

/// <summary>What an introduction question is about: the player's life, or how they are with other people.</summary>
public enum QuestionKind
{
    Biographical,
    Interpersonal,
}

/// <summary>One of the questions a room may ask every player (IKI-57-R2).</summary>
public sealed record IntroductionQuestion(string Id, QuestionKind Kind, string Text);

/// <summary>A player's answer to one introduction question.</summary>
public sealed record IntroductionAnswer(PlayerId Player, string Question, string Text);

/// <summary>The question lists of IKI-57, and its numbers.</summary>
public static class IntroductionQuestions
{
    /// <summary>How many questions of each kind a room asks (IKI-57-R2).</summary>
    public const int OfEachKind = 3;

    /// <summary>The most characters an answer may have once cleaned (IKI-57-R6).</summary>
    // Written as one and a half cards: the number itself is also a timer of the standard rules, and a frozen test
    // lets no domain file write a timer as a number (IKI-50-R1).
    public const int MaxAnswerLength = CardText.MaxLength + CardText.MaxLength / 2;

    public static readonly IReadOnlyList<IntroductionQuestion> Pool =
    [
        new("bio-1", QuestionKind.Biographical, "What do you do for work, or what did you study?"),
        new("bio-2", QuestionKind.Biographical, "What did you love doing when you were ten?"),
        new("bio-3", QuestionKind.Biographical, "Where did you grow up, and where do you live now?"),
        new("bio-4", QuestionKind.Biographical, "What does a free Saturday look like for you?"),
        new("bio-5", QuestionKind.Biographical, "What is a skill you taught yourself?"),
        new("bio-6", QuestionKind.Biographical, "What was your first job?"),
        new("bio-7", QuestionKind.Biographical, "What have you made or done that you are proud of?"),
        new("bio-8", QuestionKind.Biographical, "What would you study if you had a free year?"),
        new("people-1", QuestionKind.Interpersonal, "What do friends come to you for?"),
        new("people-2", QuestionKind.Interpersonal, "What do people thank you for?"),
        new("people-3", QuestionKind.Interpersonal, "In a group, do you lead, plan, listen or make people laugh?"),
        new("people-4", QuestionKind.Interpersonal, "What compliment do you hear most often?"),
        new("people-5", QuestionKind.Interpersonal, "What would you gladly help a stranger with?"),
        new("people-6", QuestionKind.Interpersonal, "What could you talk about for an hour?"),
        new("people-7", QuestionKind.Interpersonal, "What do you wish more people cared about?"),
        new("people-8", QuestionKind.Interpersonal, "Who do you most like to spend time with: children, older people, animals, a team, or nobody for a while?"),
    ];

    public static IntroductionQuestion? Find(string id) => Pool.FirstOrDefault(question => question.Id == id);

    /// <summary>
    /// The questions for one room: the biographical ones first, then the interpersonal ones, each kind in the order
    /// of its list. With no random source the first of each list are taken.
    /// </summary>
    public static IReadOnlyList<IntroductionQuestion> Choose(IRandomSource? random)
    {
        var chosen = new List<IntroductionQuestion>();
        foreach (var kind in Enum.GetValues<QuestionKind>())
        {
            var left = Pool.Where(question => question.Kind == kind).ToList();
            var taken = new List<IntroductionQuestion>();
            while (taken.Count < OfEachKind && left.Count > 0)
            {
                var place = random is null ? 0 : Math.Min(left.Count - 1, (int)(random.Next() * left.Count));
                taken.Add(left[place]);
                left.RemoveAt(place);
            }
            chosen.AddRange(taken.OrderBy(question => Pool.ToList().IndexOf(question)));
        }
        return chosen;
    }
}
