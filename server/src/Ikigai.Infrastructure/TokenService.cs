using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Ikigai.Infrastructure;

/// <summary>
/// The keys that sign player tokens. The first signs new tokens; all of them are accepted, so that a key can be
/// replaced while tokens from the one before still work (IKI-33-R8). Keys come from configuration, never from source
/// control. With none configured a key is made for this run only, which is enough to play on one machine.
/// </summary>
public sealed class TokenOptions
{
    public string[] SigningKeys { get; set; } = [];
}

/// <summary>
/// One key that signs tokens. A key that has been replaced has the time it was retired; its tokens are still
/// accepted for 7 days after that (IKI-33-R8).
/// </summary>
public sealed record SigningKey(string Key, DateTimeOffset CreatedAt, DateTimeOffset? RetiredAt);

/// <summary>Issues and describes the signed tokens that say who a player is (IKI-33).</summary>
public sealed class TokenService
{
    public const string Issuer = "ikigai";
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(180);
    public static readonly TimeSpan RenewWithin = TimeSpan.FromDays(30);

    /// <summary>How long the tokens of a replaced key are still accepted (IKI-33-R8).</summary>
    public static readonly TimeSpan KeepRetiredKeyFor = TimeSpan.FromDays(7);

    private readonly List<(SymmetricSecurityKey Key, DateTimeOffset? RetiredAt)> _keys;
    private readonly IClock _clock;

    public TokenService(TokenOptions options, IClock clock)
    {
        _clock = clock;
        var keys = options.SigningKeys.Where(k => !string.IsNullOrWhiteSpace(k)).Select(k => Encoding.UTF8.GetBytes(k)).ToList();
        if (keys.Count == 0) keys.Add(RandomNumberGenerator.GetBytes(48));
        if (keys.Any(k => k.Length < 32)) throw new InvalidOperationException("A token signing key needs at least 32 characters.");
        _keys = keys.Select(k => (new SymmetricSecurityKey(k), (DateTimeOffset?)null)).ToList();
    }

    /// <summary>With keys that say when they were retired. The first one that is not retired signs new tokens.</summary>
    public TokenService(IReadOnlyList<SigningKey> keys, IClock clock)
    {
        _clock = clock;
        if (keys.Count == 0 || keys[0].RetiredAt is not null) throw new InvalidOperationException("The first signing key must be one that is in use.");
        if (keys.Any(k => Encoding.UTF8.GetByteCount(k.Key) < 32)) throw new InvalidOperationException("A token signing key needs at least 32 characters.");
        _keys = keys.Select(k => (new SymmetricSecurityKey(Encoding.UTF8.GetBytes(k.Key)), k.RetiredAt)).ToList();
    }

    /// <summary>The keys whose tokens are accepted now: the one in use, and any retired within the last 7 days.</summary>
    private IEnumerable<SecurityKey> Accepted() =>
        _keys.Where(k => k.RetiredAt is not { } retired || _clock.Now < retired + KeepRetiredKeyFor).Select(k => (SecurityKey)k.Key);

    /// <summary>A token for a player, valid for 180 days (IKI-33-R4).</summary>
    public (string Token, DateTimeOffset ExpiresAt) Issue(PlayerId player)
    {
        var expires = _clock.Now.Add(Lifetime);
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Subject = new ClaimsIdentity([new Claim("sub", player.Value)]),
            IssuedAt = _clock.Now.UtcDateTime,
            NotBefore = _clock.Now.UtcDateTime,
            Expires = expires.UtcDateTime,
            SigningCredentials = new SigningCredentials(_keys[0].Key, SecurityAlgorithms.HmacSha256),
        });
        return (token, expires);
    }

    /// <summary>Whether a token that expires then should be replaced now: it is within 30 days of expiry (IKI-33-R4).</summary>
    public bool ShouldRenew(DateTimeOffset expiresAt) => expiresAt - _clock.Now <= RenewWithin;

    /// <summary>How a token is checked: signed by one of the keys, from this issuer, and not expired (IKI-33-R5).</summary>
    public TokenValidationParameters Validation => new()
    {
        ValidIssuer = Issuer,
        ValidateAudience = false,
        IssuerSigningKeyResolver = (_, _, _, _) => Accepted(),
        ValidateIssuerSigningKey = true,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromMinutes(1),
        NameClaimType = "sub",
    };
}
