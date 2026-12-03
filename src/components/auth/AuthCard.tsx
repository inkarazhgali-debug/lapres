import FleurMark from "@/components/brand/FleurMark";
import GoogleOAuthButton from "@/components/auth/GoogleOAuthButton";
import EmailPasswordForm from "@/components/auth/EmailPasswordForm";

interface AuthCardProps {
  /** Fixed, user-facing message for an error code from the URL, if any. */
  errorMessage?: string | null;
  /** Validated same-site path to go to after signing in. */
  redirectTo: string;
}

/**
 * Centred auth card shown on the /auth page.
 * Composes the brand mark, Google OAuth button, a visual divider, and the
 * email/password tabbed form.
 */
export default function AuthCard({ errorMessage, redirectTo }: AuthCardProps) {
  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-white/80 px-6 py-10 shadow-lg backdrop-blur-sm sm:px-8">
      {/* Brand mark */}
      <div className="mb-6 flex flex-col items-center gap-3">
        <FleurMark size={48} />
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
          L&apos;Après
        </h1>
        <p className="text-center text-sm text-muted-foreground">
          Discover your perfect study-abroad destination
        </p>
      </div>

      {/* Error banner from a failed callback (fixed messages only) */}
      {errorMessage && (
        <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {errorMessage}
        </p>
      )}

      {/* Google OAuth */}
      <GoogleOAuthButton redirectTo={redirectTo} />

      {/* Divider */}
      <div className="relative my-5 flex items-center">
        <div className="flex-1 border-t border-border" />
        <span className="mx-3 text-xs uppercase tracking-widest text-muted-foreground">
          or continue with email
        </span>
        <div className="flex-1 border-t border-border" />
      </div>

      {/* Email / password tabs */}
      <EmailPasswordForm redirectTo={redirectTo} />
    </div>
  );
}
