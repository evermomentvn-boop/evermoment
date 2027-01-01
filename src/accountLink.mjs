const pendingKey = "evermoment.pending-link.v1";

export function rememberLink(userId, customerId) {
  if (!userId || !customerId) throw new Error("Missing account");
  sessionStorage.setItem(pendingKey, JSON.stringify({userId,customerId:String(customerId)}));
}

export function pendingLink() {
  try { return JSON.parse(sessionStorage.getItem(pendingKey)); }
  catch { return null; }
}

export function forgetLink() {
  sessionStorage.removeItem(pendingKey);
}

export function googleLinked(user) {
  return Boolean(user && !user.is_anonymous &&
    user.identities?.some(identity=>identity.provider==="google"));
}

export function linkResult(pending,user,customerId,code) {
  if (!pending) return "";
  if (pending.userId!==user?.id || String(customerId)!==pending.customerId) return "mismatch";
  if (googleLinked(user)) return "linked";
  if (["identity_already_exists","email_exists","user_already_exists"].includes(code)) return "duplicate";
  return "cancelled";
}

export function callbackError() {
  const hash = new URLSearchParams((location.hash || "").slice(1));
  const query = new URLSearchParams(location.search);
  return hash.get("error_code") || query.get("error_code") || hash.get("error") || query.get("error");
}
