import { reject } from "./errors.js";
import { category, nfc, utf8 } from "./unicode.js";

export const MESSAGING_PACKAGES = Object.freeze([
  "com.google.android.apps.messaging", "com.android.mms", "com.samsung.android.messaging",
  "com.android.messaging", "com.google.android.dialer", "com.android.dialer", "com.samsung.android.dialer",
]);

export function validateSender(key: string, osMessagingPackages: readonly string[] = []): void {
  if (typeof key !== "string" || utf8(key).length > 144 ||
      [...key].filter(scalar => "0123456789".includes(scalar)).length > 6) reject("sender");
  if (key.startsWith("app:")) {
    const name = key.slice(4);
    const parts = name.split(".");
    if (name.length < 3 || name.length > 128 || parts.length < 2 ||
        parts.some(part => part.length === 0 || !"abcdefghijklmnopqrstuvwxyz".includes(part[0]) ||
          [...part].some(scalar => !"abcdefghijklmnopqrstuvwxyz0123456789_".includes(scalar))) ||
        MESSAGING_PACKAGES.includes(name) || osMessagingPackages.includes(name)) reject("sender");
  } else if (key.startsWith("sms-id:")) {
    const id = key.slice(7);
    if (id.length < 2 || id.length > 16 || ![...id].some(scalar => "ABCDEFGHIJKLMNOPQRSTUVWXYZ".includes(scalar)) ||
        [...id].some(scalar => !"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".includes(scalar))) reject("sender");
  } else if (key.startsWith("sms-code:")) {
    const code = key.slice(9);
    if (code.length < 3 || code.length > 6 || [...code].some(scalar => !"0123456789".includes(scalar))) reject("sender");
  } else reject("sender");
}

export interface SourceObservation {
  kind: "sms" | "app" | "paste" | "share";
  originatingAddress?: string | null;
  originProof?: "receiver" | "p4" | "unproven";
  package?: string | null;
  osMessagingPackages?: readonly string[];
  title?: string | null;
}

export type SourceIdentity = { status: "public"; key: string } | { status: "local" } | { status: "unknown" };

export function identifySource(observation: SourceObservation): SourceIdentity {
  if (observation.kind === "sms") {
    const origin = observation.originatingAddress;
    if ((observation.originProof !== "receiver" && observation.originProof !== "p4") || typeof origin !== "string" || origin.length === 0) return { status: "unknown" };
    const isAsciiNumber = [...origin].every(scalar => "0123456789".includes(scalar));
    const key = isAsciiNumber ? `sms-code:${origin}` : `sms-id:${origin}`;
    try {
      validateSender(key);
      return { status: "public", key };
    } catch (error) {
      if (!(error instanceof Error) || error.message !== "sender") throw error;
    }
    const digits = [...origin].filter(scalar => "0123456789".includes(scalar)).length;
    const phone = [...origin].every((scalar, index) => "0123456789 -()".includes(scalar) || (index === 0 && scalar === "+"));
    return phone && digits >= 7 && digits <= 15 ? { status: "local" } : { status: "unknown" };
  }
  if (observation.kind === "app" && typeof observation.package === "string") {
    const key = `app:${observation.package}`;
    try {
      validateSender(key, observation.osMessagingPackages);
      return { status: "public", key };
    } catch (error) {
      if (!(error instanceof Error) || error.message !== "sender") throw error;
    }
  }
  return { status: "unknown" };
}

export function validateVerifiedNames(names: readonly string[]): void {
  if (!Array.isArray(names) || names.length < 1 || names.length > 4 || new Set(names).size !== names.length) reject("sender-name");
  for (const name of names) {
    if (typeof name !== "string" || utf8(name).length < 1 || utf8(name).length > 128 ||
        nfc(name) !== name || name.startsWith(" ") || name.endsWith(" ") || name.includes("  ") ||
        [...name].some(scalar => scalar !== " " && !["L", "M"].includes(category(scalar.codePointAt(0)!)[0]))) reject("sender-name");
  }
}
