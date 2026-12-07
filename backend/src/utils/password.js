import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// Native scrypt uses libuv's thread pool (like native bcrypt); only pure-JS bcrypt
// blocks the event loop. Parameters are an OWASP-recommended scrypt profile
// (N=2^15, r=8, p=3): ~32 MiB per hash, which keeps memory low on small servers.
// Stored hashes embed their parameters, so they can be raised later and upgraded on login.
const scryptAsync = promisify(scrypt);
const N = 2 ** 15;
const R = 8;
const P = 3;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const MAX_MEMORY = 64 * 1024 * 1024;
const MAX_N = 2 ** 20;
const MAX_R = 32;
const MAX_P = 16;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const STORED_HASH = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/;

function derive(password, salt, n = N, r = R, p = P) {
  return scryptAsync(password.normalize("NFKC"), salt, KEY_LENGTH, { N: n, r, p, maxmem: MAX_MEMORY });
}

/** Returns "scrypt$N$r$p$saltB64$hashB64". */
export async function hashPassword(password) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    throw new RangeError(`Password must be ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} characters long.`);
  }
  const salt = randomBytes(SALT_LENGTH);
  const hash = await derive(password, salt);
  return ["scrypt", N, R, P, salt.toString("base64"), hash.toString("base64")].join("$");
}

/** Parses a stored hash without trusting its contents. Returns null when it is malformed. */
function parseStored(stored) {
  if (typeof stored !== "string") return null;
  const match = STORED_HASH.exec(stored);
  if (!match) return null;

  const [, n, r, p, saltB64, hashB64] = match;
  const params = { N: Number(n), r: Number(r), p: Number(p) };
  if (![params.N, params.r, params.p].every((value) => Number.isSafeInteger(value) && value > 0)) return null;
  if (params.N > MAX_N || params.r > MAX_R || params.p > MAX_P || (params.N & (params.N - 1)) !== 0) return null;

  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(hashB64, "base64");
  if (salt.length !== SALT_LENGTH || expected.length !== KEY_LENGTH) return null;
  return { params, salt, expected };
}

/** Returns false for malformed/corrupt hashes instead of throwing a 500. */
export async function verifyPassword(password, stored) {
  const parsed = parseStored(stored);
  if (!parsed) return false;

  try {
    const actual = await derive(password, parsed.salt, parsed.params.N, parsed.params.r, parsed.params.p);
    return actual.length === parsed.expected.length && timingSafeEqual(actual, parsed.expected);
  } catch (error) {
    console.warn("Password hash verification failed:", error.message);
    return false;
  }
}

/** True when a valid stored hash uses older scrypt parameters and should be upgraded. */
export function needsRehash(stored) {
  const parsed = parseStored(stored);
  return !parsed || parsed.params.N !== N || parsed.params.r !== R || parsed.params.p !== P;
}

// Used when the account does not exist so login timing does not reveal registered emails.
// Created lazily so a failure cannot become an unhandled rejection at module import.
let dummyHashPromise;
function getDummyHash() {
  dummyHashPromise ??= hashPassword(randomBytes(SALT_LENGTH).toString("hex")).catch((error) => {
    console.error("Failed to create dummy password hash:", error);
    return null;
  });
  return dummyHashPromise;
}

export async function verifyAgainstDummy(password) {
  const dummyHash = await getDummyHash();
  if (dummyHash) await verifyPassword(password, dummyHash);
  return false;
}
