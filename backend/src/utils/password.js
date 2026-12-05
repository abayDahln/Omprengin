import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// Native scrypt runs on libuv's thread pool, so hashing never blocks the event loop
// (unlike pure-JS bcrypt). Parameters are an OWASP-recommended scrypt profile
// (N=2^15, r=8, p=3): ~32 MiB per hash, which keeps memory low on small servers.
// Stored hashes embed their parameters, so these can be raised later without breaking logins.
const scryptAsync = promisify(scrypt);
const N = 2 ** 15;
const R = 8;
const P = 3;
const KEY_LENGTH = 64;
const MAX_MEMORY = 64 * 1024 * 1024;

function derive(password, salt, n = N, r = R, p = P) {
  return scryptAsync(password.normalize("NFKC"), salt, KEY_LENGTH, { N: n, r, p, maxmem: MAX_MEMORY });
}

/** Returns "scrypt$N$r$p$saltB64$hashB64". */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt);
  return ["scrypt", N, R, P, salt.toString("base64"), hash.toString("base64")].join("$");
}

export async function verifyPassword(password, stored) {
  const [algorithm, n, r, p, saltB64, hashB64] = stored.split("$");
  if (algorithm !== "scrypt" || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await derive(password, Buffer.from(saltB64, "base64"), Number(n), Number(r), Number(p));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Used when the account does not exist so login timing does not reveal registered emails.
const dummyHash = hashPassword(randomBytes(16).toString("hex"));
export async function verifyAgainstDummy(password) {
  await verifyPassword(password, await dummyHash);
  return false;
}
