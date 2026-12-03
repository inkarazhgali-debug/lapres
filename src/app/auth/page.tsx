import { type Metadata } from "next";
import AuthCard from "@/components/auth/AuthCard";
import { authErrorMessage, safeRedirectPath } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Sign In — L'Après",
};

interface AuthPageProps {
  searchParams: { error?: string; redirectedFrom?: string };
}

/**
 * /auth — authentication page.
 *
 * Server Component. Maps the optional ?error= code to a fixed message and
 * validates ?redirectedFrom= (set by the middleware) so users return to the
 * page they asked for after signing in.
 */
export default function AuthPage({ searchParams }: AuthPageProps) {
  return (
    <main className="relative z-10 flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <AuthCard
          errorMessage={authErrorMessage(searchParams.error)}
          redirectTo={safeRedirectPath(searchParams.redirectedFrom)}
        />
      </div>
    </main>
  );
}
