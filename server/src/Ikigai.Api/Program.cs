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
using Azure.Identity;
using Azure.Monitor.OpenTelemetry.AspNetCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Azure.SignalR;
using OpenTelemetry.Instrumentation.AspNetCore;
using OpenTelemetry.Metrics;

var builder = WebApplication.CreateBuilder(args);

// The server holds every connection itself, so room events only reach players on this instance (IKI-15-R8). More
// than one instance needs Azure SignalR Service, which is turned on by giving its address (IKI-15-R13, IKI-15-R14).
var signalRService = builder.Configuration["SignalR:Endpoint"];
if (builder.Configuration.GetValue("Server:Instances", 1) > 1 && string.IsNullOrEmpty(signalRService))
    throw new InvalidOperationException("More than one server instance is configured, but Azure SignalR Service is turned off: room events would not reach players on another instance.");

var services = builder.Services;
var systemClock = new SystemClock();
services.AddSingleton<IClock>(systemClock);
services.AddSingleton<IRandomSource, SystemRandom>();

// Where documents are kept is chosen here and nowhere else (IKI-32-R9): in memory, in files under a folder so
// that games outlive a restart on one machine, or in Cosmos DB, reached by its address with the server's own
// Azure identity and no key (IKI-31-R4). Store:Key is for the local emulator only.
var storeKind = builder.Configuration.GetValue("Store:Kind", "memory")!.ToLowerInvariant();
var dataFolder = Path.GetFullPath(builder.Configuration.GetValue("Store:Path", ".data")!, builder.Environment.ContentRootPath);
if (storeKind is not ("memory" or "file" or "cosmos"))
    throw new InvalidOperationException($"Store:Kind is '{storeKind}'. This build knows 'memory', 'file' and 'cosmos'.");
CosmosDocumentStore? cosmos = null;
if (storeKind == "cosmos")
{
    var account = builder.Configuration["Store:Endpoint"];
    if (string.IsNullOrEmpty(account)) throw new InvalidOperationException("Store:Kind is 'cosmos', so Store:Endpoint must give the address of the Cosmos DB account.");
    cosmos = CosmosDocumentStore.Connect(account, builder.Configuration.GetValue("Store:Database", "ikigai")!, builder.Configuration["Store:Key"]);
}
services.AddSingleton<IDocumentStore>(provider => storeKind switch
{
    "file" => new FileDocumentStore(dataFolder, provider.GetRequiredService<IClock>()),
    "cosmos" => cosmos!,
    _ => new MemoryDocumentStore(provider.GetRequiredService<IClock>()),
});
// The rule sets: the published documents built into the server, and any in the folder RuleSets:Folder names. One
// that the validator has not passed is refused and said so in the log; the others go on being used (IKI-50-R5).
var ruleSets = new ValidatedRuleSetProvider(builder.Configuration["RuleSets:Folder"] is { Length: > 0 } ruleFolder
    ? Path.GetFullPath(ruleFolder, builder.Environment.ContentRootPath) : null);
services.AddSingleton(ruleSets);
services.AddSingleton<IRuleSets>(ruleSets);
services.AddSingleton<DocumentRoomRepository>();
services.AddSingleton<IRoomRepository>(provider => provider.GetRequiredService<DocumentRoomRepository>());
services.AddSingleton<IPlayerRepository, DocumentPlayerRepository>();
services.AddSingleton<ISoloGameRepository, DocumentSoloGameRepository>();
services.AddSingleton<SoloGameService>();
services.AddSingleton<IEventPublisher, SignalREventPublisher>();
services.AddSingleton<ConnectionRegistry>();
services.AddSingleton<ServerMetrics>();
services.AddSingleton<RoomCommandPipeline>();
foreach (var handler in typeof(RoomCommandPipeline).Assembly.GetTypes().Where(t => t.IsClass && t.Name.EndsWith("Handler", StringComparison.Ordinal)))
    services.AddSingleton(handler);

var tokenOptions = builder.Configuration.GetSection("Identity").Get<TokenOptions>() ?? new TokenOptions();
// With the file store and no key configured, the key is made once and kept beside the data, so that players are
// still known after a restart. It never enters source control (IKI-33-R8).
if (storeKind == "file" && tokenOptions.SigningKeys.Length == 0) tokenOptions.SigningKeys = [LocalSigningKey.Ensure(dataFolder)];
// With Cosmos DB the keys are kept in the store itself: the server makes the first one, and nobody ever handles
// it. Raising Identity:KeyGeneration replaces the key, and the old one still works for 7 days (IKI-33-R8).
var tokens = cosmos is not null && tokenOptions.SigningKeys.Length == 0
    ? new TokenService(await StoredSigningKeys.Ensure(cosmos, systemClock, builder.Configuration.GetValue("Identity:KeyGeneration", 1)), systemClock)
    : new TokenService(tokenOptions, systemClock);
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
var signalR = services.AddSignalR(options =>
{
    // The first filter is the outermost: every command is recorded, also one refused for coming too fast.
    options.AddFilter<CommandLogFilter>();
    options.AddFilter<RateLimitFilter>();
});
// Where the address of Azure SignalR Service is given, the service holds the client connections in Default mode
// and negotiate sends clients to it; the hub and the client are unchanged (IKI-15-R13). The server signs in to it
// with its Azure identity.
if (!string.IsNullOrEmpty(signalRService))
    signalR.AddAzureSignalR(options => options.Endpoints = [new ServiceEndpoint(new Uri(signalRService), new DefaultAzureCredential())]);
services.AddHostedService<DeadlineService>();

// Behind Azure's front end the caller's own address and scheme arrive in forwarded headers. Without this every
// player would seem to come from one address, and the limit on new identities would count them together.
var behindProxy = builder.Configuration.GetValue("Server:BehindProxy", false);
if (behindProxy)
    services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
    });

// Traces, measures and logs go to Application Insights where its address is set (IKI-27-R8, IKI-27-R9). The
// server signs in with its Azure identity. Calls to the hub are not traced one by one: a browser has to put the
// player's token in the address of those calls (IKI-33-R2), and a token must never be written down.
if (!string.IsNullOrEmpty(builder.Configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"]))
{
    services.AddOpenTelemetry().UseAzureMonitor(options => options.Credential = new DefaultAzureCredential()).WithMetrics(metrics => metrics.AddMeter(ServerMetrics.MeterName));
    services.Configure<AspNetCoreTraceInstrumentationOptions>(options => options.Filter = context => !context.Request.Path.StartsWithSegments("/hubs"));
}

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
foreach (var (document, reason) in ruleSets.Refused) app.Logger.LogError("Rule set document {Document} was refused: {Reason}", document, reason);
app.Logger.LogInformation("Rule set in use: {RuleSet} version {Version}", ruleSets.Current.Id, ruleSets.Current.Version);
if (behindProxy) app.UseForwardedHeaders();
// Browsers are told to use HTTPS only (IKI-25-R11). Azure's front end refuses plain HTTP before it gets here.
if (!app.Environment.IsDevelopment()) app.UseHsts();
app.UseCors();
// While the store cannot be reached the API says so with 503, and the client tries again later (IKI-27-R11).
app.Use(async (context, next) =>
{
    try
    {
        await next(context);
    }
    catch (StoreUnavailableException) when (!context.Response.HasStarted)
    {
        context.Response.Clear();
        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        context.Response.Headers.RetryAfter = "5";
    }
});
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// Says that the server is running, and which build it is, so that a deployment can tell when the new one has
// taken over (IKI-31-R11). It does not ask the store: a server is not restarted for a fault that is not its own.
var build = System.Reflection.CustomAttributeExtensions.GetCustomAttribute<System.Reflection.AssemblyInformationalVersionAttribute>(typeof(Program).Assembly)?.InformationalVersion ?? "unknown";
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", version = build }));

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
// its players have their grace periods from now, and its timers are watched again (IKI-15-R9, IKI-24-R3). Where
// Azure SignalR Service holds the connections they outlive a restart of the server, so nothing is marked.
async Task<bool> MarkEveryoneGone()
{
    try
    {
        var gone = app.Services.GetRequiredService<MarkEveryoneGoneHandler>();
        foreach (var code in await app.Services.GetRequiredService<DocumentRoomRepository>().All())
            if ((await gone.Handle(new MarkEveryoneGoneCommand(code))).ErrorCode == nameof(ErrorCode.TryAgain)) return false;
        return true;
    }
    catch (StoreUnavailableException)
    {
        return false;
    }
}
// If the store cannot be reached yet, the server starts anyway and goes on trying until it has been done once.
if (string.IsNullOrEmpty(signalRService) && !await MarkEveryoneGone())
    _ = Task.Run(async () =>
    {
        do await Task.Delay(TimeSpan.FromSeconds(5)); while (!await MarkEveryoneGone());
    });

app.Run();

/// <summary>Who the caller is. Token is the token to keep: a new one, or null when the one they have is still good.</summary>
public sealed record IdentityResponse(string PlayerId, string? Token, DateTimeOffset ExpiresAt);

public partial class Program;
