// Which proxy's exit the geo alignment should follow, and whether a lookup is needed at all.
//
// The exit a site sees is the last proxy in the chain: a profile proxy wins when present (it is
// reached through the app proxy), otherwise the app proxy is the exit. A "No proxy" profile
// ignores the app proxy entirely, so it must never align to it. Custom fingerprint values always
// win over the lookup (resolveFingerprint enforces that); this module only decides the lookup.

function modes(profile) {
  const { timezone, language, location } = profile.fingerprint;
  return [timezone.mode, language.mode, location.mode];
}

// An explicit "Based on IP" field always needs the exit's timezone/country.
function needsGeo(profile) {
  return modes(profile).includes('ip');
}

// When the app could derive a country from the proxy, "Real" fields can follow it too. The
// autoMatchGeo setting turns that automatic alignment off.
function usesAutoGeo(profile) {
  return modes(profile).includes('real');
}

function planGeo({ profile, chosenProxy = null, upstream = null, autoMatchGeo = true } = {}) {
  const noProxy = Boolean(profile && profile.noProxy);
  const exitProxy = noProxy ? null : chosenProxy || upstream || null;
  // The lookup must travel the same chain as the browser: through the app proxy first when the
  // profile proxy is the exit, directly through the app proxy when it is the exit itself.
  const lookupUpstream = !noProxy && chosenProxy ? upstream : null;
  const autoGeo = autoMatchGeo !== false && Boolean(exitProxy) && usesAutoGeo(profile);
  const shouldLookup = Boolean(exitProxy) && (needsGeo(profile) || autoGeo);
  return { exitProxy, lookupUpstream, autoGeo, shouldLookup };
}

module.exports = { needsGeo, usesAutoGeo, planGeo };
