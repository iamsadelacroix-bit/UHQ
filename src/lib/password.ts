export const PASSWORD_MIN = 8;

export function passwordProblem(password: string, confirm?: string): string | null {
  if (password.length < PASSWORD_MIN) return "Use at least 8 characters.";
  if (confirm !== undefined && password !== confirm) return "The two passwords do not match.";
  return null;
}

export const PASSWORD_RULES = "Use at least 8 characters. Both password fields must match.";
