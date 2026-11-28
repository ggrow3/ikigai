// Start-up of the game server (IKI-15): one SignalR hub at /hubs/match and the REST API under /api. This is the
// one place where what stands behind each interface is chosen.
using System.Threading.RateLimiting;
using Ikigai.Api;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Reflection;
using Ikigai.Domain.Shared;
using Ikigai.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.SignalR;

var builder = WebApplication.CreateBuilder(args);

// The server holds every connection itself, so room events only reach players on this instance (IKI-15-R8). More
// than one instance needs Azure SignalR Service, which this build does not turn on (IKI-15-R14).
if (builder.Configuration.GetValue("Server:Instances", 1) > 1)
    throw new InvalidOperationException("More than one server instance is configured, but Azure SignalR Service is turned off: room events would not reach players on another instance.");

var services = builder.Services;
services.AddSingleton<IClock, SystemClock>();
services.AddSingleton<IRandomSource, SystemRandom>();

// Where documents are kept is chosen here and nowhere else (IKI-32-R9): in memory, or in files under a folder so
// that games outlive a restart on one machine. The Cosmos DB store comes with the Azure slice.
var storeKind = builder.Configuration.GetValue("Store:Kind", "memory")!.ToLowerInvariant();
var dataFolder = Path.GetFullPath(builder.Configuration.GetValue("Store:Path", ".data")!, builder.Environment.ContentRootPath);
services.AddSingleton<IDocumentStore>(provider => storeKind switch
{
    "memory" => new MemoryDocumentStore(provider.GetRequiredService<IClock>()),
    "file" => new FileDocumentStore(dataFolder, provider.GetRequiredService<IClock>()),
    _ => throw new InvalidOperationException($"Store:Kind is '{storeKind}'. This build knows 'memory' and 'file'."),
});
services.AddSingleton<DocumentRoomRepository>();
services.AddSingleton<IRoomRepository>(provider => provider.GetRequiredService<DocumentRoomRepository>());
services.AddSingleton<IPlayerRepository, DocumentPlayerRepository>();
services.AddSingleton<ISoloGameRepository, DocumentSoloGameRepository>();
services.AddSingleton<SoloGameService>();
services.AddSingleton<IEventPublisher, SignalREventPublisher>();
services.AddSingleton<ConnectionRegistry>();
services.AddSingleton<RoomCommandPipeline>();
foreach (var handler in typeof(RoomCommandPipeline).Assembly.GetTypes().Where(t => t.IsClass && t.Name.EndsWith("Handler", StringComparison.Ordinal)))
    services.AddSingleton(handler);

var tokenOptions = builder.Configuration.GetSection("Identity").Get<TokenOptions>() ?? new TokenOptions();
// With the file store and no key configured, the key is made once and kept beside the data, so that players are
// still known after a restart. It never enters source control (IKI-33-R8).
if (storeKind == "file" && tokenOptions.SigningKeys.Length == 0) tokenOptions.SigningKeys = [LocalSigningKey.Ensure(dataFolder)];
var tokens = new TokenService(tokenOptions, new SystemClock());
services.AddSingleton(tokens);
services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = tokens.Validation;
    // A browser cannot set a header on a WebSocket, so the hub's token comes in the query string (IKI-33-R2).
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var token = context.Request.Query["access_token"];
            if (!string.IsNullOrEmpty(token) && context.HttpContext.Request.Path.StartsWithSegments("/hubs")) context.Token = token;
            return Task.CompletedTask;
        },
    };
});
services.AddAuthorization();
services.AddSingleton<IUserIdProvider, PlayerIdProvider>();
services.AddSignalR(options => options.AddFilter<RateLimitFilter>());
services.AddHostedService<DeadlineService>();

// Only the web client's own addresses may call the API or the hub from a browser (IKI-15-R15, IKI-25-R11).
var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
services.AddCors(options => options.AddDefaultPolicy(policy => policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

// One network address may ask for at most 20 new identities in an hour (IKI-33-R7).
services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("new-identity", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromHours(1) }));
});

var app = builder.Build();
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));

// A new anonymous player: a random identifier and a signed token (IKI-33-R1).
app.MapPost("/api/identity", async (IPlayerRepository players, IClock clock) =>
{
    var player = new Player(new PlayerId(Guid.NewGuid().ToString("N")), clock.Now);
    await players.Save(player);
    var (token, expiresAt) = tokens.Issue(player.Id);
    return Results.Ok(new IdentityResponse(player.Id.Value, token, expiresAt));
}).RequireRateLimiting("new-identity");

// A known player: says who they are, and gives a fresh token when theirs is within 30 days of expiry (IKI-33-R4).
app.MapGet("/api/identity", async (HttpContext http, IPlayerRepository players, IClock clock) =>
{
    var id = new PlayerId(http.User.FindFirst("sub")!.Value);
    var player = await players.Get(id) ?? new Player(id, clock.Now);
    player.Seen(clock.Now);
    await players.Save(player);
    var expires = DateTimeOffset.FromUnixTimeSeconds(long.Parse(http.User.FindFirst("exp")!.Value, System.Globalization.CultureInfo.InvariantCulture));
    if (!tokens.ShouldRenew(expires)) return Results.Ok(new IdentityResponse(id.Value, null, expires));
    var (token, expiresAt) = tokens.Issue(id);
    return Results.Ok(new IdentityResponse(id.Value, token, expiresAt));
}).RequireAuthorization();

// The saved solo game of the caller: one for each player (IKI-11). The player is taken from the token only.
const int LargestSoloGame = 2_000_000;
static PlayerId CallerOf(HttpContext http) => new(http.User.FindFirst("sub")!.Value);

app.MapGet("/api/games/solo", async (HttpContext http, SoloGameService games) =>
    await games.Get(CallerOf(http)) is { } game ? Results.Text(game, "application/json") : Results.NotFound()).RequireAuthorization();

app.MapPut("/api/games/solo", async (HttpContext http, SoloGameService games) =>
{
    if (http.Request.ContentLength is null or > LargestSoloGame) return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
    try
    {
        using var body = await System.Text.Json.JsonDocument.ParseAsync(http.Request.Body);
        // A game that fails the checks is refused and nothing is stored (IKI-11-R6).
        return await games.Save(CallerOf(http), body.RootElement) ? Results.NoContent() : Results.BadRequest();
    }
    catch (System.Text.Json.JsonException)
    {
        return Results.BadRequest();
    }
}).RequireAuthorization();

app.MapDelete("/api/games/solo", async (HttpContext http, SoloGameService games) =>
{
    await games.Erase(CallerOf(http));
    return Results.NoContent();
}).RequireAuthorization();

app.MapHub<MatchHub>("/hubs/match");

// This server holds every connection itself, so when it starts nobody is connected. Each stored room is told so:
// its players have their grace periods from now, and its timers are watched again (IKI-15-R9, IKI-24-R3).
foreach (var code in await app.Services.GetRequiredService<DocumentRoomRepository>().All())
    await app.Services.GetRequiredService<MarkEveryoneGoneHandler>().Handle(new MarkEveryoneGoneCommand(code));

app.Run();

/// <summary>Who the caller is. Token is the token to keep: a new one, or null when the one they have is still good.</summary>
public sealed record IdentityResponse(string PlayerId, string? Token, DateTimeOffset ExpiresAt);

public partial class Program;
