/* global AbortSignal */
import { z } from "zod";
import { fail } from "./services.js";

// Only a verified, active sender on an explicitly confirmed Free account may send.
export const enabled = Boolean(
  process.env.BREVO_API_KEY &&
  z.string().email().safeParse(process.env.VESTIAIRE_FROM).success,
);
export function freePlan(account) {
  const plans = (account.plan || []).filter((p) => p.type !== "sms");
  const marketing = account.planVerticals?.find(
    (p) => p.planCategory === "Marketing",
  );
  return (
    plans.length === 1 &&
    plans[0].type === "free" &&
    Number(plans[0].credits) > 0 &&
    (!marketing || marketing.planType === "free")
  );
}
export async function deliver(to, kind, code) {
  if (!enabled) fail(503, "Email delivery is unavailable.");
  const sender = process.env.VESTIAIRE_FROM.trim().toLowerCase();
  const signal = AbortSignal.timeout(6500);
  const call = async (path, payload) => {
    const r = await fetch("https://api.brevo.com/v3/" + path, {
      signal,
      redirect: "error",
      method: payload ? "POST" : "GET",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!r.ok) throw Error("Mail service unavailable.");
    return r.json();
  };
  const [account, list] = await Promise.all([call("account"), call("senders")]);
  if (
    !freePlan(account) ||
    !list.senders?.some(
      (s) => s.active === true && s.email?.toLowerCase() === sender,
    )
  )
    throw Error("Free sender not available.");
  const subject =
    kind === "verifyCode"
      ? "Verify your Vestiaire email"
      : "Reset your Vestiaire password";
  const result = await call("smtp/email", {
    sender: { name: "Vestiaire", email: sender },
    to: [{ email: to }],
    subject,
    textContent:
      subject +
      (kind === "verifyCode"
        ? "\n\nUse the 12-character code below in Vestiaire within 15 minutes. Only your newest verification email works. Never share this code.\n\n"
        : "\n\nEnter this single-use code in Vestiaire within 15 minutes. Do not share it with anyone. If you did not request it, ignore this message.\n\n") +
      code,
  });
  if (!result.messageId) throw Error("Delivery was not accepted.");
}
