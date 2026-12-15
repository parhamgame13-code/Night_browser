const crypto = require('node:crypto');

// Trusted CA support is an explicit opt-in for networks whose TLS-intercepting proxy re-signs
// traffic with a private CA (corporate proxies, sandboxes). Chromium is told to accept chains
// ending at exactly these CAs via --ignore-certificate-errors-spki-list: only the listed public
// keys are trusted, every other certificate error still blocks the page. Nothing is trusted by
// default, and adding a CA is GUI/env only — never an MCP tool, so an agent cannot silently
// arrange a man-in-the-middle for the profiles it controls.

const PEM_BLOCK = /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g;
const MAX_TRUSTED_CAS = 20;

function subjectLine(cert) {
  return String(cert.subject || '').split('\n').filter(Boolean).join(', ');
}

function spkiHash(cert) {
  const der = cert.publicKey.export({ type: 'spki', format: 'der' });
  return crypto.createHash('sha256').update(der).digest('base64');
}

// Parses one PEM text (a single certificate or a bundle) into trusted-CA records. Every
// certificate must be a real, currently valid CA; anything else is rejected loudly rather than
// silently ignored, so a paste mistake cannot look like it worked.
function parseTrustedCas(pemText, { now = new Date() } = {}) {
  const blocks = String(pemText || '').match(PEM_BLOCK) || [];
  if (!blocks.length) throw new Error('no PEM certificate found — paste a -----BEGIN CERTIFICATE----- block');
  if (blocks.length > MAX_TRUSTED_CAS) throw new Error(`at most ${MAX_TRUSTED_CAS} trusted CAs`);

  const byFingerprint = new Map();
  for (const block of blocks) {
    let cert;
    try {
      cert = new crypto.X509Certificate(block);
    } catch {
      throw new Error('a certificate in the PEM could not be parsed');
    }
    const subject = subjectLine(cert);
    if (!cert.ca) throw new Error(`not a CA certificate: ${subject || 'unknown subject'}`);
    const validFrom = new Date(cert.validFrom);
    const validTo = new Date(cert.validTo);
    if (Number.isFinite(validFrom.getTime()) && now < validFrom) {
      throw new Error(`CA certificate is not valid yet: ${subject}`);
    }
    if (Number.isFinite(validTo.getTime()) && now > validTo) {
      throw new Error(`CA certificate has expired: ${subject}`);
    }
    byFingerprint.set(cert.fingerprint256, {
      subject,
      issuer: String(cert.issuer || '').split('\n').filter(Boolean).join(', '),
      fingerprint256: cert.fingerprint256,
      spki: spkiHash(cert),
      notAfter: Number.isFinite(validTo.getTime()) ? validTo.toISOString() : null,
      pem: `${block.trim()}\n`,
    });
  }
  return [...byFingerprint.values()];
}

// The Chromium flag for a set of trusted CAs, or null when there are none. SPKI hashes are
// deduplicated; the flag trusts only chains whose issuer key is listed.
function spkiFlag(cas) {
  const hashes = [...new Set((cas || []).map((ca) => ca && ca.spki).filter(Boolean))];
  if (!hashes.length) return null;
  return `--ignore-certificate-errors-spki-list=${hashes.join(',')}`;
}

// What the renderer may see: enough to identify the CA, never the PEM itself.
function publicView(ca, source) {
  return {
    subject: ca.subject,
    issuer: ca.issuer,
    fingerprint256: ca.fingerprint256,
    notAfter: ca.notAfter,
    source,
  };
}

module.exports = { parseTrustedCas, spkiFlag, publicView, MAX_TRUSTED_CAS };
