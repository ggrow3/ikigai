// Requirements: IKI-57-R1, IKI-57-R2, IKI-57-R3, IKI-57-R5, IKI-57-R6, IKI-57-R7, IKI-57-R9, IKI-57-R10, IKI-57-R11, IKI-57-R13, IKI-57-R14,
// IKI-57-R15, IKI-57-R17, IKI-57-R18, IKI-34-R8
using System.Text.Json;
using Ikigai.Domain.Matches;
using static Ikigai.Domain.Tests.A;

namespace Ikigai.Domain.Tests;

public class IntroductionTests
{
    private static readonly MatchSettings On = MatchSettings.Default with { Introductions = true };

    /// <summary>A lobby with Introductions turned on, with the events of that already taken.</summary>
    private static Room LobbyWithIntroductions(int players = 4, int seed = 7)
    {
        var room = Lobby(players);
        Ok(room.ChangeSettings(P(0), On, Now, Random(seed)));
        room.TakeEvents();
        return room;
    }

    private static string Q(Room room, int place) => room.IntroductionQuestions[place].Id;

    [Fact]
    [Trait("Requirement", "IKI-57-R1")]
    public void Introductions_start_off_and_a_room_has_no_questions_until_they_are_turned_on()
    {
        var room = Lobby();
        Assert.False(MatchSettings.Default.Introductions);
        Assert.False(room.Settings.Introductions);
        Assert.Empty(room.IntroductionQuestions);
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R2")]
    public void The_question_lists_hold_eight_of_each_kind_with_ids_of_their_own()
    {
        Assert.Equal(8, IntroductionQuestions.Pool.Count(q => q.Kind == QuestionKind.Biographical));
        Assert.Equal(8, IntroductionQuestions.Pool.Count(q => q.Kind == QuestionKind.Interpersonal));
        Assert.Equal(16, IntroductionQuestions.Pool.Select(q => q.Id).Distinct().Count());
        Assert.All(IntroductionQuestions.Pool, q => Assert.False(string.IsNullOrWhiteSpace(q.Text)));
        Assert.Equal(3, IntroductionQuestions.OfEachKind);
        Assert.Equal(120, IntroductionQuestions.MaxAnswerLength);
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R2")]
    public void Turning_introductions_on_chooses_three_questions_of_each_kind_at_random()
    {
        var room = Lobby();
        Ok(room.ChangeSettings(P(0), On, Now, Random(3)));
        Assert.True(room.Settings.Introductions);
        Assert.Equal(6, room.IntroductionQuestions.Count);
        Assert.Equal(6, room.IntroductionQuestions.Select(q => q.Id).Distinct().Count());
        Assert.Equal(3, room.IntroductionQuestions.Count(q => q.Kind == QuestionKind.Biographical));
        Assert.Equal(3, room.IntroductionQuestions.Count(q => q.Kind == QuestionKind.Interpersonal));
        Assert.All(room.IntroductionQuestions, q => Assert.Contains(q, IntroductionQuestions.Pool));
        Assert.Equal([typeof(SettingsChanged), typeof(IntroductionQuestionsChosen)], room.TakeEvents().Select(e => e.GetType()));

        // Not always the same six.
        var choices = Enumerable.Range(1, 30).Select(seed => string.Join(",", LobbyWithIntroductions(4, seed).IntroductionQuestions.Select(q => q.Id))).Distinct();
        Assert.True(choices.Count() > 5);
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R2")]
    public void Turning_introductions_off_and_on_again_keeps_the_questions_first_chosen()
    {
        var room = LobbyWithIntroductions();
        var first = room.IntroductionQuestions.ToList();
        Ok(room.ChangeSettings(P(0), MatchSettings.Default, Now, Random(11)));
        Ok(room.ChangeSettings(P(0), On, Now, Random(12)));
        Assert.Equal(first, room.IntroductionQuestions);
        // Changing another setting while they are on chooses nothing new either.
        Ok(room.ChangeSettings(P(0), On with { VotingSeconds = 30 }, Now, Random(13)));
        Assert.Equal(first, room.IntroductionQuestions);
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R5")]
    public void A_player_saves_an_answer_and_it_is_kept_for_that_player_and_that_question()
    {
        var room = LobbyWithIntroductions();
        var version = room.Version;
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "I teach maths", Now));
        Assert.Equal("I teach maths", room.IntroductionAnswer(P(1), Q(room, 0)));
        Assert.Null(room.IntroductionAnswer(P(1), Q(room, 1)));
        Assert.Null(room.IntroductionAnswer(P(2), Q(room, 0)));
        Assert.Equal(1, room.IntroductionAnswered(P(1)));
        Assert.Equal(0, room.IntroductionAnswered(P(2)));
        Assert.Equal(version + 1, room.Version);
        var saved = Assert.IsType<IntroductionAnswerSaved>(Assert.Single(room.TakeEvents()));
        Assert.Equal(P(1), saved.Player);

        Ok(room.SaveIntroduction(P(1), Q(room, 0), "I teach physics", Now));
        Assert.Equal("I teach physics", room.IntroductionAnswer(P(1), Q(room, 0)));
        Assert.Equal(1, room.IntroductionAnswered(P(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R6")]
    public void An_answer_is_cleaned_as_card_text_is_and_may_be_120_characters_and_no_more()
    {
        var room = LobbyWithIntroductions();
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "  I   teach\u0000\n maths ", Now));
        Assert.Equal("I teach maths", room.IntroductionAnswer(P(1), Q(room, 0)));
        Ok(room.SaveIntroduction(P(1), Q(room, 1), new string('x', 120), Now));
        room.TakeEvents();
        var version = room.Version;
        Refused(ErrorCode.TextInvalid, room.SaveIntroduction(P(1), Q(room, 0), new string('x', 121), Now));
        Assert.Equal("I teach maths", room.IntroductionAnswer(P(1), Q(room, 0)));
        Refused(ErrorCode.TextInvalid, room.SaveIntroduction(P(1), "no-such-question", "Hello", Now));
        // A question of the lists that this room did not choose is not one of its questions.
        var other = IntroductionQuestions.Pool.First(q => !room.IntroductionQuestions.Contains(q));
        Refused(ErrorCode.TextInvalid, room.SaveIntroduction(P(1), other.Id, "Hello", Now));
        Assert.Equal(version, room.Version);
        Assert.Empty(room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R7")]
    public void Saving_an_empty_answer_removes_it()
    {
        var room = LobbyWithIntroductions();
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "I teach maths", Now));
        Ok(room.SaveIntroduction(P(1), Q(room, 1), "Leeds", Now));
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "   ", Now));
        Assert.Null(room.IntroductionAnswer(P(1), Q(room, 0)));
        Assert.Equal(1, room.IntroductionAnswered(P(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R9")]
    public void An_answer_is_refused_while_introductions_are_off()
    {
        var room = LobbyWithIntroductions();
        var question = Q(room, 0);
        Ok(room.ChangeSettings(P(0), MatchSettings.Default, Now));
        room.TakeEvents();
        Refused(ErrorCode.IntroductionsOff, room.SaveIntroduction(P(1), question, "I teach maths", Now));
        Assert.Null(room.IntroductionAnswer(P(1), question));
        Assert.Empty(room.TakeEvents());
        // A room that never had them on refuses in the same way.
        Refused(ErrorCode.IntroductionsOff, Lobby().SaveIntroduction(P(1), question, "I teach maths", Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R10")]
    public void An_answer_is_refused_outside_the_lobby_and_from_someone_who_is_not_seated()
    {
        var room = LobbyWithIntroductions();
        var question = Q(room, 0);
        Refused(ErrorCode.RoomNotFound, room.SaveIntroduction(P(9), question, "Hello", Now));
        Ok(room.StartMatch(P(0), Now));
        Refused(ErrorCode.WrongPhase, room.SaveIntroduction(P(1), question, "Too late", Now));
        Assert.Null(room.IntroductionAnswer(P(1), question));
        // The phase is looked at before the setting, in the order of the contract.
        var off = Writing();
        Refused(ErrorCode.WrongPhase, off.SaveIntroduction(P(1), question, "Too late", Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R11")]
    public void In_a_match_each_author_may_read_the_answers_of_everyone_they_write_about_and_no_one_else()
    {
        var room = LobbyWithIntroductions(4);
        for (var seat = 0; seat < 4; seat++) Ok(room.SaveIntroduction(P(seat), Q(room, seat), $"Answer of p{seat}", Now));
        // Nobody may read anyone's answers in the lobby.
        Assert.All(room.Players, p => Assert.Empty(room.IntroductionsFor(p.Id)));
        Ok(room.StartMatch(P(0), Now));
        for (var seat = 0; seat < 4; seat++)
        {
            var read = room.IntroductionsFor(P(seat));
            Assert.Equal(Enumerable.Range(0, 4).Where(other => other != seat).Select(P), read.Select(a => a.Player).OrderBy(p => p.Value));
            Assert.All(read, a => Assert.Equal($"Answer of {a.Player.Value}", a.Text));
            Assert.All(read, a => Assert.Equal(Q(room, int.Parse(a.Player.Value[1..])), a.Question));
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R11")]
    public void In_a_large_group_an_author_may_read_only_the_players_whose_slots_they_have()
    {
        var room = LobbyWithIntroductions(12);
        foreach (var player in room.Players) Ok(room.SaveIntroduction(player.Id, Q(room, 0), $"Answer of {player.Id.Value}", Now));
        Ok(room.StartMatch(P(0), Now, Random(5)));
        Assert.Equal(Variant.LargeGroup, room.Match!.Variant);
        foreach (var author in room.Players)
        {
            var subjects = room.Match.Slots.Where(s => s.Author == author.Id).Select(s => s.Subject).Distinct().OrderBy(p => p.Value).ToList();
            Assert.Equal(4, subjects.Count);
            Assert.Equal(subjects, room.IntroductionsFor(author.Id).Select(a => a.Player).OrderBy(p => p.Value));
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R13")]
    public void A_match_starts_whether_or_not_anyone_has_answered()
    {
        var room = LobbyWithIntroductions(3);
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "Only me", Now));
        Ok(room.StartMatch(P(0), Now));
        Assert.Equal(Phase.Writing, room.Phase);
        Assert.Equal([P(1)], room.IntroductionsFor(P(0)).Select(a => a.Player));
        Assert.Empty(room.IntroductionsFor(P(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R14")]
    public void A_spectator_may_read_no_answers()
    {
        var room = LobbyWithIntroductions(3);
        for (var seat = 0; seat < 3; seat++) Ok(room.SaveIntroduction(P(seat), Q(room, 0), "Something", Now));
        Ok(room.StartMatch(P(0), Now));
        Ok(room.Seat(P(9), Name("Late"), Now));
        Assert.Empty(room.IntroductionsFor(P(9)));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R15")]
    public void The_answers_of_a_player_who_leaves_or_is_removed_are_deleted()
    {
        var room = LobbyWithIntroductions(4);
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "Ben was here", Now));
        Ok(room.SaveIntroduction(P(2), Q(room, 0), "Cy was here", Now));
        Ok(room.Leave(P(1), Now));
        Ok(room.RemovePlayer(P(0), P(2), Now));
        Assert.DoesNotContain("was here", JsonSerializer.Serialize(room.ToState()));
        // Coming back does not bring them back.
        Ok(room.Seat(P(1), Name("Ben"), Now));
        Assert.Equal(0, room.IntroductionAnswered(P(1)));

        // Leaving in the middle of a match keeps the seat, but not the answers.
        var playing = LobbyWithIntroductions(3);
        Ok(playing.SaveIntroduction(P(1), Q(playing, 0), "Ben was here", Now));
        Ok(playing.StartMatch(P(0), Now));
        Ok(playing.Leave(P(1), Now));
        Assert.NotNull(playing.Player(P(1)));
        Assert.DoesNotContain("was here", JsonSerializer.Serialize(playing.ToState()));
        Assert.DoesNotContain(playing.IntroductionsFor(P(0)), a => a.Player == P(1));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R15")]
    public void A_player_unseated_for_being_away_finds_their_answers_when_they_come_back()
    {
        var room = LobbyWithIntroductions(3);
        Ok(room.SaveIntroduction(P(2), Q(room, 0), "Cy was here", Now));
        Assert.True(room.MarkConnection(P(2), false, Random(), Now));
        Assert.True(room.AdvanceIfDue(Random(), Now + Room.LobbyGrace + TimeSpan.FromSeconds(1)));
        Assert.Null(room.Player(P(2)));
        room.TakeEvents();
        Ok(room.Seat(P(2), Name("Cy"), Now));
        Assert.Equal("Cy was here", room.IntroductionAnswer(P(2), Q(room, 0)));
        // The others are told the count of the player who came back.
        Assert.Equal([typeof(PlayerSeated), typeof(IntroductionAnswerSaved)], room.TakeEvents().Select(e => e.GetType()));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R17")]
    public void Turned_off_the_answers_are_kept_and_no_author_may_read_them()
    {
        var room = LobbyWithIntroductions(3);
        for (var seat = 0; seat < 3; seat++) Ok(room.SaveIntroduction(P(seat), Q(room, 0), $"Answer of p{seat}", Now));
        Ok(room.ChangeSettings(P(0), MatchSettings.Default, Now));
        Assert.Equal("Answer of p1", room.IntroductionAnswer(P(1), Q(room, 0)));
        Ok(room.StartMatch(P(0), Now));
        Assert.All(room.Players, p => Assert.Empty(room.IntroductionsFor(p.Id)));
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R18")]
    public void Playing_again_keeps_the_questions_and_the_answers_and_they_can_be_changed()
    {
        var room = LobbyWithIntroductions(3);
        var questions = room.IntroductionQuestions.ToList();
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "First answer", Now));
        Ok(room.StartMatch(P(0), Now));
        // The match is cut short by its timers, and the host plays again.
        var later = Now;
        while (room.Phase != Phase.Scores && room.Phase != Phase.Reveal)
        {
            later += TimeSpan.FromMinutes(11);
            room.AdvanceIfDue(Random(), later);
        }
        while (room.Phase == Phase.Reveal) Ok(room.NextReveal(P(0), later));
        Ok(room.PlayAgain(P(0), later));
        Assert.Equal(questions, room.IntroductionQuestions);
        Assert.True(room.Settings.Introductions);
        Assert.Equal("First answer", room.IntroductionAnswer(P(1), Q(room, 0)));
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "Second answer", later));
        Assert.Equal("Second answer", room.IntroductionAnswer(P(1), Q(room, 0)));
    }

    [Fact]
    [Trait("Requirement", "IKI-34-R8")]
    public void A_room_written_down_and_read_back_has_the_same_questions_and_answers()
    {
        var room = LobbyWithIntroductions(3);
        Ok(room.SaveIntroduction(P(1), Q(room, 0), "I teach maths", Now));
        Ok(room.SaveIntroduction(P(2), Q(room, 5), "People ask me for directions", Now));
        var json = JsonSerializer.Serialize(room.ToState());
        var back = Room.Restore(JsonSerializer.Deserialize<RoomState>(json)!);
        Assert.Equal(room.IntroductionQuestions, back.IntroductionQuestions);
        Assert.Equal("I teach maths", back.IntroductionAnswer(P(1), Q(room, 0)));
        Assert.Equal("People ask me for directions", back.IntroductionAnswer(P(2), Q(room, 5)));
        Assert.True(back.Settings.Introductions);
        Assert.Equal(json, JsonSerializer.Serialize(back.ToState()));

        // A room written down before introductions existed reads back with none.
        var old = JsonSerializer.Serialize(Lobby(2).ToState()).Replace(",\"Introductions\":false", "").Replace(",\"Introduction\":null", "");
        var restored = Room.Restore(JsonSerializer.Deserialize<RoomState>(old)!);
        Assert.False(restored.Settings.Introductions);
        Assert.Empty(restored.IntroductionQuestions);
    }
}
