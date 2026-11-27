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

/// <summary>Issues and describes the signed tokens that say who a player is (IKI-33).</summary>
public sealed class TokenService
{
    public const string Issuer = "ikigai";
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(180);
    public static readonly TimeSpan RenewWithin = TimeSpan.FromDays(30);

    private readonly List<SymmetricSecurityKey> _keys;
    private readonly IClock _clock;

    public TokenService(TokenOptions options, IClock clock)
    {
        _clock = clock;
        var keys = options.SigningKeys.Where(k => !string.IsNullOrWhiteSpace(k)).Select(k => Encoding.UTF8.GetBytes(k)).ToList();
        if (keys.Count == 0) keys.Add(RandomNumberGenerator.GetBytes(48));
        if (keys.Any(k => k.Length < 32)) throw new InvalidOperationException("A token signing key needs at least 32 characters.");
        _keys = keys.Select(k => new SymmetricSecurityKey(k)).ToList();
    }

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
            SigningCredentials = new SigningCredentials(_keys[0], SecurityAlgorithms.HmacSha256),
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
        IssuerSigningKeys = _keys,
        ValidateIssuerSigningKey = true,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromMinutes(1),
        NameClaimType = "sub",
    };
}
