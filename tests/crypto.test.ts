import { randomBytes } from "node:crypto";
import { expect, test } from "vitest";
import { appSecretProof, decrypt, encrypt, parseSignedRequest, signRequestForTest } from "../server/crypto";

test("tokens round-trip with AES-256-GCM and fail with the wrong key", () => {
  const key = randomBytes(32);
  const sealed = encrypt("EAAB-test-token", key);
  expect(sealed.startsWith("v1.")).toBe(true);
  expect(sealed).not.toContain("EAAB");
  expect(decrypt(sealed, key)).toBe("EAAB-test-token");
  expect(() => decrypt(sealed, randomBytes(32))).toThrow();
  const parts = sealed.split(".");
  parts[3] = Buffer.from("tampered").toString("base64url");
  expect(() => decrypt(parts.join("."), key)).toThrow();
});

test("encrypt refuses without a key", () => {
  delete process.env.TOKEN_ENC_KEY;
  expect(() => encrypt("x")).toThrow(/TOKEN_ENC_KEY/);
});

test("appsecret_proof is a sha256 hmac hex", () => {
  expect(appSecretProof("token", "secret")).toMatch(/^[0-9a-f]{64}$/);
});

test("signed_request is verified", () => {
  const signed = signRequestForTest({ user_id: "123" }, "app-secret");
  expect(parseSignedRequest(signed, "app-secret")?.user_id).toBe("123");
  expect(parseSignedRequest(signed, "other-secret")).toBeNull();
  expect(parseSignedRequest("garbage", "app-secret")).toBeNull();
});
