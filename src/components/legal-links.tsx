export function LegalLinks() {
  return (
    <p className="legal-links text-center text-sm text-[var(--muted)]">
      <a className="font-medium text-[var(--brand)]" href="/privacy">Privacy Policy</a>
      {" · "}
      <a className="font-medium text-[var(--brand)]" href="/terms">Terms of Use</a>
      {" · "}
      <a className="font-medium text-[var(--brand)]" href="/support">Support</a>
    </p>
  );
}
