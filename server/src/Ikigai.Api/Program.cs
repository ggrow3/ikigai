// Start-up of the game server (IKI-15): one SignalR hub at /hubs/match and the REST API under /api. This is the
// one place where what stands behind each interface is chosen.
using System.Threading.RateLimiting;
using Ikigai.Api;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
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
services.AddSingleton<IRoomRepository, InMemoryRoomRepository>();
services.AddSingleton<IPlayerRepository, InMemoryPlayerRepository>();
services.AddSingleton<IEventPublisher, SignalREventPublisher>();
services.AddSingleton<ConnectionRegistry>();
services.AddSingleton<RoomCommandPipeline>();
foreach (var handler in typeof(RoomCommandPipeline).Assembly.GetTypes().Where(t => t.IsClass && t.Name.EndsWith("Handler", StringComparison.Ordinal)))
    services.AddSingleton(handler);

var tokens = new TokenService(builder.Configuration.GetSection("Identity").Get<TokenOptions>() ?? new TokenOptions(), new SystemClock());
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

app.MapHub<MatchHub>("/hubs/match");

app.Run();

/// <summary>Who the caller is. Token is the token to keep: a new one, or null when the one they have is still good.</summary>
public sealed record IdentityResponse(string PlayerId, string? Token, DateTimeOffset ExpiresAt);

public partial class Program;
