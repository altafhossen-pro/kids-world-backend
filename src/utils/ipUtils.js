/**
 * IPv4 & CIDR subnet helper utilities for blocklist matching.
 */

/**
 * Normalize an IP address string (strip ::ffff: IPv4-mapped prefix and whitespace).
 */
function normalizeIp(ip) {
  if (!ip) return '';
  let s = String(ip).trim();
  if (s.startsWith('::ffff:')) {
    s = s.slice(7);
  }
  return s;
}

/**
 * Convert a valid IPv4 string to an unsigned 32-bit integer, or null if invalid.
 */
function ipv4ToInt(ip) {
  const clean = normalizeIp(ip);
  const parts = clean.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (let i = 0; i < 4; i++) {
    if (!/^\d{1,3}$/.test(parts[i])) return null;
    const octet = Number(parts[i]);
    if (octet < 0 || octet > 255) return null;
    num = (num * 256) + octet;
  }
  return num >>> 0;
}

/**
 * Convert an unsigned 32-bit integer back to an IPv4 string.
 */
function intToIpv4(num) {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255
  ].join('.');
}

/**
 * Validate and normalize an IPv4 CIDR string (e.g. "103.145.74.55/24" -> "103.145.74.0/24").
 * Returns null if the CIDR is invalid.
 */
function normalizeIpv4Cidr(cidr) {
  if (!cidr || typeof cidr !== 'string' || !cidr.includes('/')) return null;
  const parts = cidr.trim().split('/');
  if (parts.length !== 2) return null;
  const ipInt = ipv4ToInt(parts[0]);
  if (ipInt === null || !/^\d{1,2}$/.test(parts[1])) return null;
  const prefix = Number(parts[1]);
  if (prefix < 0 || prefix > 32) return null;

  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const networkInt = (ipInt & mask) >>> 0;
  return `${intToIpv4(networkInt)}/${prefix}`;
}

/**
 * Check if a candidate IP address falls inside an IPv4 CIDR range (e.g. "103.145.74.0/24").
 */
function isIpInCidr(ip, cidr) {
  if (!ip || !cidr || !cidr.includes('/')) return false;
  const parts = String(cidr).trim().split('/');
  if (parts.length !== 2) return false;

  const ipInt = ipv4ToInt(ip);
  const netInt = ipv4ToInt(parts[0]);
  if (ipInt === null || netInt === null || !/^\d{1,2}$/.test(parts[1])) return false;

  const prefix = Number(parts[1]);
  if (prefix < 0 || prefix > 32) return false;

  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return ((ipInt & mask) >>> 0) === ((netInt & mask) >>> 0);
}

module.exports = {
  normalizeIp,
  ipv4ToInt,
  intToIpv4,
  normalizeIpv4Cidr,
  isIpInCidr
};
