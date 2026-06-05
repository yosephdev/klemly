// SSRF guard: validates a URL is safe to fetch from a server.
// Rejects non-http(s), private IPs, loopback, link-local, multicast, reserved.
// Also re-resolves on every hop via a custom axios adapter (see scrape helper).

const dns = require("dns").promises;
const net = require("net");

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const BLOCKED_HOSTS = new Set([
  "localhost", "ip6-localhost", "ip6-loopback",
  "metadata.google.internal", "metadata.goog",
]);

function isPrivateIPv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some(n => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 10) return true;                                          // 10.0.0.0/8
  if (a === 127) return true;                                         // 127.0.0.0/8 loopback
  if (a === 0) return true;                                           // 0.0.0.0/8
  if (a === 169 && b === 254) return true;                            // 169.254.0.0/16 link-local + AWS metadata
  if (a === 172 && b >= 16 && b <= 31) return true;                   // 172.16.0.0/12
  if (a === 192 && b === 168) return true;                            // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 0) return true;            // 192.0.0.0/24
  if (a === 198 && (b === 18 || b === 19)) return true;               // benchmark
  if (a >= 224) return true;                                          // multicast + reserved
  return false;
}

function isPrivateIPv6(ip) {
  const lc = ip.toLowerCase();
  if (lc === "::1" || lc === "::" ) return true;
  if (lc.startsWith("fe80:") || lc.startsWith("fc") || lc.startsWith("fd")) return true;
  if (lc.startsWith("ff")) return true; // multicast
  if (lc.startsWith("::ffff:")) {
    // IPv4-mapped
    const v4 = lc.slice(7);
    if (net.isIPv4(v4)) return isPrivateIPv4(v4);
  }
  return false;
}

function isPrivateIP(ip) {
  if (net.isIPv4(ip)) return isPrivateIPv4(ip);
  if (net.isIPv6(ip)) return isPrivateIPv6(ip);
  return true; // unknown family -> block
}

async function assertSafeUrl(rawUrl) {
  let u;
  try { u = new URL(rawUrl); }
  catch { throw new Error("Invalid URL"); }

  if (!ALLOWED_PROTOCOLS.has(u.protocol)) {
    throw new Error(`Disallowed protocol: ${u.protocol}`);
  }
  const host = u.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host)) throw new Error(`Disallowed host: ${host}`);

  // If the host is already an IP literal, validate directly.
  if (net.isIP(host)) {
    if (isPrivateIP(host)) throw new Error(`Disallowed IP: ${host}`);
    return u;
  }

  // Resolve DNS and check every record.
  let records;
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw new Error(`DNS resolution failed for ${host}`);
  }
  if (!records.length) throw new Error(`No DNS records for ${host}`);
  for (const r of records) {
    if (isPrivateIP(r.address)) {
      throw new Error(`Host ${host} resolves to private/reserved IP ${r.address}`);
    }
  }
  return u;
}

module.exports = { assertSafeUrl, isPrivateIP };
