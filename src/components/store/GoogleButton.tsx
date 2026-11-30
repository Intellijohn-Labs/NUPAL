/** "Continue with Google" (a plain link to the sign-in route, so it works without JavaScript). */
export function GoogleButton({ next = "/account", label = "Continue with Google", className = "" }: { next?: string; label?: string; className?: string }) {
  return (
    <a
      href={`/api/auth/google?next=${encodeURIComponent(next)}`}
      className={`inline-flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-[#dadce0] bg-white px-5 text-[15px] font-medium text-[#1f1f1f] transition-colors hover:bg-[#f8faf8] sm:w-auto ${className}`}
    >
      <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.6c-.5 2.9-2.2 5.4-4.7 7l7.3 5.7c4.3-4 7.3-9.9 7.3-17.2z" />
        <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
      </svg>
      {label}
    </a>
  );
}
