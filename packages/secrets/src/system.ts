/**
 * Server-side, viewer-less secret lookup for machine callers (inbound webhooks) — NOT for user screens.
 * The caller names the secret (`web-leads:<siteId>`); the value never leaves the server. Once the caller
 * has authenticated its request with it, `logSystemSecretUse` writes the use to the access log — not
 * before, so forged requests cannot flood the log.
 * Server only: decrypts with SECRETS_ENCRYPTION_KEY.
 */
import { connectDB } from "@erp/db-core";
import { decryptSecret } from "@erp/lib/utils";
import { Secret, SecretHozzaferes } from "./models/Secret";

/** Names are not unique: the oldest entry wins, so a later namesake cannot take over. */
const byName = (name: string) => Secret.findOne({ name }).sort({ createdAt: 1 });

export async function systemSecretValueByName(name: string): Promise<string | null> {
  await connectDB();
  const doc = await byName(name).exec();
  if (!doc) return null;
  try {
    return decryptSecret(doc.valueEncrypted);
  } catch {
    return null;
  }
}

export async function logSystemSecretUse(
  name: string,
  actor: { id: string; name: string },
): Promise<void> {
  await connectDB();
  const doc = await byName(name).select("name").exec();
  if (!doc) return;
  await SecretHozzaferes.create({
    secretId: String(doc._id),
    secretName: doc.name,
    userId: actor.id,
    userName: actor.name,
    action: "reveal",
    at: new Date(),
  });
}
