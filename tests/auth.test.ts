import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";

describe("Authentication password hashing and signed session tokens", () => {
  it("hashes and verifies passwords with unique salts", () => {
    const hashA = hashPassword("demo1234");
    const hashB = hashPassword("demo1234");

    expect(hashA).not.toBe(hashB);
    expect(verifyPassword("demo1234", hashA)).toBe(true);
    expect(verifyPassword("wrong-pass", hashA)).toBe(false);
  });

  it("creates and verifies HMAC-signed session tokens and rejects tampering", () => {
    const token = createSessionToken("usr_alice");
    const payload = verifySessionToken(token);
    expect(payload?.userId).toBe("usr_alice");

    const [encoded, sig] = token.split(".");
    const tamperedSig = `${sig.slice(0, -2)}aa`;
    expect(verifySessionToken(`${encoded}.${tamperedSig}`)).toBeNull();
    expect(verifySessionToken("invalid-token")).toBeNull();
    expect(verifySessionToken(null)).toBeNull();
  });
});
