// Requirements: IKI-11-R2, IKI-11-R3, IKI-11-R6, IKI-11-R9, IKI-24-R2, IKI-24-R4, IKI-24-R5, IKI-24-R12, IKI-32-R9, IKI-33-R5, IKI-33-R8, IKI-15-R9
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Ikigai.Application;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;

namespace Ikigai.Api.Tests;

public sealed class SavingAndReturningTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public SavingAndReturningTests(WebApplicationFactory<Program> factory) => _factory = factory.WithWebHostBuilder(host => host.UseSetting("environment", "Development"));

    private static async Task<IdentityResponse> NewIdentity(WebApplicationFactory<Program> factory) =>
        (await (await factory.CreateClient().PostAsync("/api/identity", null)).Content.ReadFromJsonAsync<IdentityResponse>())!;

    private static HttpClient ClientOf(WebApplicationFactory<Program> factory, IdentityResponse identity)
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", identity.Token);
        return client;
    }

    private static async Task<TestPlayer> Connect(WebApplicationFactory<Program> factory, IdentityResponse identity)
    {
        var connection = new HubConnectionBuilder()
            .WithUrl("http://localhost/hubs/match", options =>
            {
                options.HttpMessageHandlerFactory = _ => factory.Server.CreateHandler();
                options.Transports = HttpTransportType.LongPolling;
                options.AccessTokenProvider = () => Task.FromResult<string?>(identity.Token);
            })
            .Build();
        var player = new TestPlayer(connection, identity.PlayerId);
        player.Listen();
        await connection.StartAsync();
        return player;
    }

    private static StringContent Json(string text) => new(text, Encoding.UTF8, "application/json");

    private const string Game = """
        {"v":1,"phase":"play","mode":"quick","deck":[{"kind":"deck","text":"Growing veg"}],"pos":1,
         "cards":[{"id":1,"text":"  Growing   veg ","source":"deck","circles":["love","bogus"]}],"history":[{"id":1,"adv":true}],
         "friendQueue":[],"pending":[],"nextId":2}
        """;

    [Fact]
    [Trait("Requirement", "IKI-11-R2")]
    [Trait("Requirement", "IKI-11-R3")]
    public async Task A_saved_solo_game_comes_back_cleaned_and_only_to_its_own_player()
    {
        var ana = ClientOf(_factory, await NewIdentity(_factory));
        var ben = ClientOf(_factory, await NewIdentity(_factory));
        Assert.Equal(HttpStatusCode.NotFound, (await ana.GetAsync("/api/games/solo")).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await ana.PutAsync("/api/games/solo", Json(Game))).StatusCode);

        var saved = await ana.GetFromJsonAsync<JsonElement>("/api/games/solo");
        var card = saved.GetProperty("cards")[0];
        Assert.Equal("Growing veg", card.GetProperty("text").GetString());
        Assert.Equal(["love"], card.GetProperty("circles").EnumerateArray().Select(c => c.GetString()));
        Assert.Equal(HttpStatusCode.NotFound, (await ben.GetAsync("/api/games/solo")).StatusCode);
    }

    [Fact]
    [Trait("Requirement", "IKI-11-R2")]
    public async Task A_later_save_replaces_the_one_before()
    {
        var ana = ClientOf(_factory, await NewIdentity(_factory));
        await ana.PutAsync("/api/games/solo", Json(Game));

        await ana.PutAsync("/api/games/solo", Json(Game.Replace("\"mode\":\"quick\"", "\"mode\":\"full\"")));

        Assert.Equal("full", (await ana.GetFromJsonAsync<JsonElement>("/api/games/solo")).GetProperty("mode").GetString());
    }

    [Theory]
    [InlineData("""{"v":2,"mode":"quick","deck":[],"cards":[]}""")]
    [InlineData("""[1,2,3]""")]
    [InlineData("""{"v":1,"mode":"quick","deck":""")]
    [InlineData("")]
    [Trait("Requirement", "IKI-11-R6")]
    public async Task A_body_that_is_not_a_saved_game_is_refused_with_400_and_nothing_is_stored(string body)
    {
        var ana = ClientOf(_factory, await NewIdentity(_factory));

        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PutAsync("/api/games/solo", Json(body))).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await ana.GetAsync("/api/games/solo")).StatusCode);
    }

    [Fact]
    [Trait("Requirement", "IKI-11-R6")]
    public async Task A_body_over_2_megabytes_is_refused()
    {
        var ana = ClientOf(_factory, await NewIdentity(_factory));

        var response = await ana.PutAsync("/api/games/solo", Json("{\"v\":1,\"pad\":\"" + new string('x', 2_100_000) + "\"}"));

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, response.StatusCode);
    }

    [Fact]
    [Trait("Requirement", "IKI-11-R9")]
    public async Task An_erased_game_is_gone()
    {
        var ana = ClientOf(_factory, await NewIdentity(_factory));
        await ana.PutAsync("/api/games/solo", Json(Game));

        Assert.Equal(HttpStatusCode.NoContent, (await ana.DeleteAsync("/api/games/solo")).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await ana.GetAsync("/api/games/solo")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await ana.DeleteAsync("/api/games/solo")).StatusCode);
    }

    [Fact]
    [Trait("Requirement", "IKI-33-R5")]
    public async Task The_saved_game_is_reached_only_with_a_token()
    {
        var nobody = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await nobody.GetAsync("/api/games/solo")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await nobody.PutAsync("/api/games/solo", Json(Game))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await nobody.DeleteAsync("/api/games/solo")).StatusCode);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R2")]
    public async Task A_snapshot_says_what_time_the_server_makes_it()
    {
        await using var ana = await Connect(_factory, await NewIdentity(_factory));
        Assert.True((await ana.Hub.InvokeAsync<RoomResult>("CreateRoom", "Ana")).Ok);

        var snapshot = (await ana.Latest("RoomSnapshot")).GetProperty("snapshot");

        var serverTime = snapshot.GetProperty("serverTime").GetDateTimeOffset();
        Assert.InRange(serverTime, DateTimeOffset.UtcNow.AddSeconds(-30), DateTimeOffset.UtcNow.AddSeconds(30));
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R12")]
    public async Task A_second_tab_takes_the_seat_and_the_first_is_told_and_can_do_no_more()
    {
        var identity = await NewIdentity(_factory);
        await using var first = await Connect(_factory, identity);
        var replaced = new TaskCompletionSource<JsonElement>();
        first.Hub.On<JsonElement>("ConnectionReplaced", payload => replaced.TrySetResult(payload));
        var created = await first.Hub.InvokeAsync<RoomResult>("CreateRoom", "Ana");
        await using var guest = await Connect(_factory, await NewIdentity(_factory));
        Assert.True((await guest.Hub.InvokeAsync<RoomResult>("JoinRoom", created.RoomCode, "Ben")).Ok);

        await using var second = await Connect(_factory, identity);
        Assert.True((await second.Send("Rejoin", created.RoomCode)).Ok);

        var told = await replaced.Task.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.Equal(created.RoomCode, told.GetProperty("roomCode").GetString());
        Assert.True(told.GetProperty("version").GetInt32() >= 2);
        // The older tab is in no room now: its commands are refused and change nothing.
        var refused = await first.Send("StartMatch");
        Assert.Equal("RoomNotFound", refused.ErrorCode);
        // The seat is still held and connected: closing the older tab does not mark the player as gone.
        await first.DisposeAsync();
        Assert.True((await second.Send("UpdateSettings", new SettingsDto(6, 3, 30, 50, true))).Ok);
        var heard = await second.Latest("SettingsChanged");
        Assert.Equal(30, heard.GetProperty("settings").GetProperty("votingSeconds").GetInt32());
        Assert.DoesNotContain(guest.Events, e => e.Name == "PlayerConnectionChanged");
        Assert.DoesNotContain(first.Events, e => e.Name == "SettingsChanged");
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R4")]
    [Trait("Requirement", "IKI-24-R5")]
    public async Task A_player_whose_connection_goes_is_shown_as_gone_and_as_back_when_they_return()
    {
        var identity = await NewIdentity(_factory);
        await using var host = await Connect(_factory, await NewIdentity(_factory));
        var created = await host.Hub.InvokeAsync<RoomResult>("CreateRoom", "Ana");
        var guest = await Connect(_factory, identity);
        Assert.True((await guest.Hub.InvokeAsync<RoomResult>("JoinRoom", created.RoomCode, "Ben")).Ok);

        await guest.DisposeAsync();
        var gone = await host.Latest("PlayerConnectionChanged", e => !e.GetProperty("player").GetProperty("connected").GetBoolean());
        Assert.Equal(identity.PlayerId, gone.GetProperty("player").GetProperty("playerId").GetString());

        await using var back = await Connect(_factory, identity);
        Assert.True((await back.Send("Rejoin", created.RoomCode)).Ok);
        await host.Latest("PlayerConnectionChanged", e => e.GetProperty("player").GetProperty("connected").GetBoolean());
        var snapshot = (await back.Latest("RoomSnapshot")).GetProperty("snapshot");
        Assert.Equal(2, snapshot.GetProperty("players").GetArrayLength());
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R9")]
    [Trait("Requirement", "IKI-32-R9")]
    [Trait("Requirement", "IKI-33-R8")]
    public async Task With_the_file_store_a_match_a_saved_game_and_who_the_players_are_outlive_a_restart()
    {
        var folder = Path.Combine(Path.GetTempPath(), "ikigai-tests-" + Guid.NewGuid().ToString("N"));
        WebApplicationFactory<Program> Server() => new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
            host.UseSetting("environment", "Development").UseSetting("Store:Kind", "file").UseSetting("Store:Path", folder));
        try
        {
            IdentityResponse[] identities;
            string code;
            string slotId;
            await using (var before = Server())
            {
                identities = [await NewIdentity(before), await NewIdentity(before), await NewIdentity(before)];
                var players = new List<TestPlayer>();
                foreach (var identity in identities) players.Add(await Connect(before, identity));
                code = (await players[0].Hub.InvokeAsync<RoomResult>("CreateRoom", "Ana")).RoomCode!;
                Assert.True((await players[1].Hub.InvokeAsync<RoomResult>("JoinRoom", code, "Ben")).Ok);
                Assert.True((await players[2].Hub.InvokeAsync<RoomResult>("JoinRoom", code, "Cy")).Ok);
                Assert.True((await players[0].Send("StartMatch")).Ok);
                slotId = (await players[1].Latest("SlotsAssigned")).GetProperty("slots")[0].GetProperty("slotId").GetString()!;
                Assert.True((await players[1].Send("SaveSlot", slotId, "Fixing everyone's wifi")).Ok);
                Assert.Equal(HttpStatusCode.NoContent, (await ClientOf(before, identities[1]).PutAsync("/api/games/solo", Json(Game))).StatusCode);
                // The server stops without a goodbye from anyone.
            }

            await using var after = Server();
            // The same token is still accepted, because the signing key was kept with the data.
            var ben = ClientOf(after, identities[1]);
            Assert.Equal(identities[1].PlayerId, (await ben.GetFromJsonAsync<IdentityResponse>("/api/identity"))!.PlayerId);
            Assert.Equal("quick", (await ben.GetFromJsonAsync<JsonElement>("/api/games/solo")).GetProperty("mode").GetString());

            await using var back = await Connect(after, identities[1]);
            Assert.True((await back.Send("Rejoin", code)).Ok);
            var snapshot = (await back.Latest("RoomSnapshot")).GetProperty("snapshot");
            Assert.Equal("Writing", snapshot.GetProperty("phase").GetString());
            var slot = snapshot.GetProperty("mySlots").EnumerateArray().Single(s => s.GetProperty("slotId").GetString() == slotId);
            Assert.Equal("Fixing everyone's wifi", slot.GetProperty("text").GetString());
            // Nobody else has come back yet.
            var connected = snapshot.GetProperty("players").EnumerateArray().Where(p => p.GetProperty("connected").GetBoolean()).Select(p => p.GetProperty("playerId").GetString());
            Assert.Equal([identities[1].PlayerId], connected);
            Assert.False(File.Exists(Path.Combine(folder, "rooms", "signing-key.txt")));
            Assert.True(File.Exists(Path.Combine(folder, "signing-key.txt")));
        }
        finally
        {
            if (Directory.Exists(folder)) Directory.Delete(folder, recursive: true);
        }
    }
}
