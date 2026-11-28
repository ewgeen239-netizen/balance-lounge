import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";

// Time-based one-time codes (RFC 6238: SHA-1, 6 digits, 30 s) for admin
// two-factor sign-in. Works with Google Authenticator, Authy, 1Password, etc.

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(s: string): Buffer {
  const clean = s.replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) continue;
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newTotpSecret = () => base32Encode(randomBytes(20));

function codeAt(secret: string, step: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const off = mac[mac.length - 1] & 15;
  const n = (mac.readUInt32BE(off) & 0x7fffffff) % 1_000_000;
  return String(n).padStart(6, "0");
}

/** Accepts the current code and the one before/after it (clock drift). */
export function verifyTotp(secret: string, code: string, now = Date.now()): boolean {
  const c = String(code).replace(/\s/g, "");
  if (!secret || !/^\d{6}$/.test(c)) return false;
  const step = Math.floor(now / 30_000);
  return [-1, 0, 1].some((d) => {
    const want = Buffer.from(codeAt(secret, step + d));
    return timingSafeEqual(want, Buffer.from(c));
  });
}

/** otpauth:// link: opens the authenticator app on a phone. */
export const totpUri = (secret: string, account: string) =>
  `otpauth://totp/${encodeURIComponent(`BALANCE:${account}`)}?secret=${secret}&issuer=BALANCE&algorithm=SHA1&digits=6&period=30`;
