export function signupErrorMessage(raw: string, status?: number): string {
  const text = raw.toLowerCase();
  if (status === 429 || text.includes("too many") || text.includes("rate")) {
    return "Too many sign-up attempts. Wait a few minutes and try again.";
  }
  if (text.includes("captcha") || text.includes("bot check")) {
    return "The bot check failed. Try again.";
  }
  if (text.includes("already") || text.includes("registered") || text.includes("exists")) {
    return "That email is already registered. Sign in, or resend the verification email if you have not confirmed it yet.";
  }
  return raw || "Could not create that account.";
}

export function isUnconfirmedError(raw: string, code?: string): boolean {
  const text = `${raw} ${code ?? ""}`.toLowerCase();
  return text.includes("confirm") || text.includes("verify your email");
}
