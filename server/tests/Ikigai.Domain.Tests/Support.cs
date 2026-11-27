using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;

namespace Ikigai.Domain.Tests;

/// <summary>A random source that gives the same numbers for the same seed, so that tests are repeatable (IKI-34-R12).</summary>
public sealed class SeededRandom(int seed) : IRandomSource
{
    private readonly Random _random = new(seed);
    public double Next() => _random.NextDouble();
}

/// <summary>Builders for rooms at each point of a match. Frozen with the tests that use them (IKI-42-R18).</summary>
public static class A
{
    public static readonly DateTimeOffset Now = new(2026, 11, 27, 10, 0, 0, TimeSpan.Zero);
    private static readonly string[] Names = ["Ana", "Ben", "Cy", "Di", "Eve", "Flo", "Gus", "Hal", "Ida", "Jo", "Kit", "Lu", "Mo", "Nia", "Oz", "Pip", "Quin"];

    public static PlayerId P(int seat) => new($"p{seat}");
    public static IRandomSource Random(int seed = 7) => new SeededRandom(seed);

    public static DisplayName Name(string raw) =>
        DisplayName.TryCreate(raw, out var name) ? name : throw new ArgumentException(raw);

    public static RoomCode Code(string raw = "K7QXM") =>
        RoomCode.TryCreate(raw, out var code) ? code : throw new ArgumentException(raw);

    public static void Ok(RuleViolation? violation) => Assert.Null(violation);

    public static void Refused(ErrorCode expected, RuleViolation? violation) => Assert.Equal(expected, violation?.Code);

    /// <summary>A lobby whose host is p0 (Ana), with the events of seating already taken.</summary>
    public static Room Lobby(int players = 4)
    {
        var room = Room.Create(Code(), P(0), Name(Names[0]), Now);
        for (var seat = 1; seat < players; seat++) Ok(room.Seat(P(seat), Name(Names[seat]), Now));
        room.TakeEvents();
        return room;
    }

    public static Room Writing(int players = 4, MatchSettings? settings = null)
    {
        var room = Lobby(players);
        if (settings is not null) Ok(room.ChangeSettings(P(0), settings, Now));
        Ok(room.StartMatch(P(0), Now));
        room.TakeEvents();
        return room;
    }

    /// <summary>Everyone writes every slot ("About Ben from Ana 3") and says they are ready.</summary>
    public static Room Building(int players = 4, MatchSettings? settings = null)
    {
        var room = Writing(players, settings);
        foreach (var slot in room.Match!.Slots.ToList())
            Ok(room.SaveSlot(slot.Author, slot.Id, $"About {slot.Subject.Value} from {slot.Author.Value} {slot.Id}", Now));
        foreach (var player in room.Players.ToList()) Ok(room.SetReady(player.Id, true, Random(), Now));
        room.TakeEvents();
        return room;
    }

    /// <summary>Everyone chooses as many cards as they may, each in its suggested circle, and submits.</summary>
    public static Room Voting(int players = 4, MatchSettings? settings = null)
    {
        var room = Building(players, settings);
        foreach (var board in room.Match!.Boards.ToList())
        {
            foreach (var card in room.Match.HandOf(board.Subject).Take(board.ChoiceLimit).ToList())
                Ok(room.PlaceCard(board.Subject, card.Id, [card.SuggestedCircle], Now));
            Ok(room.SubmitBoard(board.Subject, Now));
        }
        room.TakeEvents();
        return room;
    }

    /// <summary>On every board, every player gives both votes to the first card they did not write.</summary>
    public static Room Reveal(int players = 4, MatchSettings? settings = null)
    {
        var room = Voting(players, settings);
        while (room.Phase == Phase.Voting)
        {
            var subject = room.Match!.VotingSubject!.Value;
            foreach (var voter in room.Players.Select(p => p.Id).ToList())
            {
                if (room.Phase != Phase.Voting || room.Match.VotingSubject != subject) break;
                var card = room.Match.BoardOf(subject).First(c => c.Author != voter);
                Ok(room.CastVote(voter, subject, VoteCategory.Funniest, card.Id, Now));
                Ok(room.CastVote(voter, subject, VoteCategory.Accurate, card.Id, Now));
            }
        }
        room.TakeEvents();
        return room;
    }

    public static Room Scores(int players = 4, MatchSettings? settings = null)
    {
        var room = Reveal(players, settings);
        for (var board = 0; board < players; board++) Ok(room.NextReveal(P(0), Now));
        room.TakeEvents();
        return room;
    }
}
