#!/usr/bin/env bash
# The smoke test run after each deployment (IKI-31, step 9): the health endpoint, a new identity (which reads and
# writes the store), the hub's negotiate call, and the web page.
#
#   infra/smoke.sh <server address> [<web address>] [<expected build>]
#   infra/smoke.sh http://localhost:5080
#
# It waits up to 5 minutes for the server to answer with the expected build, then makes each check once.
# It ends with "SMOKE: PASSED", or with "SMOKE: FAILED" and a non-zero exit code.
set -u
server="${1:?Give the address of the game server}"
web="${2:-}"
expected="${3:-}"
server="${server%/}"
failed=0

say() { printf '%s\n' "$*"; }
fail() { say "FAILED  $*"; failed=1; }
pass() { say "ok      $*"; }

# 1. Health, and that the build serving is the one just deployed.
health=""
for try in $(seq 1 60); do
  health="$(curl -fsS --max-time 10 "$server/api/health" 2>/dev/null || true)"
  if [ -n "$health" ] && { [ -z "$expected" ] || printf '%s' "$health" | grep -q "\"version\":\"$expected"; }; then break; fi
  health=""
  sleep 5
done
if [ -n "$health" ]; then pass "health: $health"; else fail "health: $server/api/health did not answer${expected:+ with build $expected} within 5 minutes"; fi

# 2. A new identity: the server makes a player, which it can only do if it reaches the store and the signing key.
# Straight after a restart the first call to the store can be slow, so this is tried up to 3 times, 10 seconds apart.
token=""
for try in 1 2 3; do
  identity="$(curl -fsS --max-time 20 -X POST "$server/api/identity" 2>/dev/null || true)"
  token="$(printf '%s' "$identity" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
  if [ -n "$token" ]; then break; fi
  if [ "$try" -lt 3 ]; then say "wait    identity: no token on try $try, trying again"; sleep 10; fi
done
if [ -n "$token" ]; then pass "identity: a new player was made"; else fail "identity: POST $server/api/identity gave no token in 3 tries"; fi

# 3. The identity is known again, which reads the store.
if [ -n "$token" ]; then
  status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H "Authorization: Bearer $token" "$server/api/identity")"
  if [ "$status" = "200" ]; then pass "identity: the token is accepted"; else fail "identity: GET with the token answered $status"; fi
fi

# 4. The hub: the first call a client makes, with the token, and without one.
if [ -n "$token" ]; then
  status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -X POST -H "Authorization: Bearer $token" "$server/hubs/match/negotiate?negotiateVersion=1")"
  if [ "$status" = "200" ]; then pass "hub: negotiate answered 200"; else fail "hub: negotiate answered $status"; fi
fi
status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -X POST "$server/hubs/match/negotiate?negotiateVersion=1")"
if [ "$status" = "401" ]; then pass "hub: negotiate without a token is refused"; else fail "hub: negotiate without a token answered $status, not 401"; fi

# 5. The web page, a route inside it, and that the server lets the page's address in and no other.
if [ -n "$web" ]; then
  web="${web%/}"
  for path in "/" "/play"; do
    page="$(curl -fsS --max-time 20 "$web$path" 2>/dev/null || true)"
    if printf '%s' "$page" | grep -q 'id="app"'; then pass "web: $path loads the page"; else fail "web: $web$path did not load the page"; fi
  done
  allowed="$(curl -s -o /dev/null -D - --max-time 20 -H "Origin: $web" "$server/api/health" | tr -d '\r' | grep -i '^access-control-allow-origin:' || true)"
  if printf '%s' "$allowed" | grep -qi "$web"; then pass "server: lets the web client's address in"; else fail "server: does not let $web in"; fi
  other="$(curl -s -o /dev/null -D - --max-time 20 -H "Origin: https://elsewhere.example.test" "$server/api/health" | tr -d '\r' | grep -i '^access-control-allow-origin:' || true)"
  if [ -z "$other" ]; then pass "server: lets no other address in"; else fail "server: let another address in"; fi
fi

if [ "$failed" = "0" ]; then say "SMOKE: PASSED"; else say "SMOKE: FAILED"; fi
exit "$failed"
