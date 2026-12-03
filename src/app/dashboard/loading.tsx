/** Shown while the dashboard's server data loads. */
export default function DashboardLoading() {
  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-12">
      <p role="status" className="animate-pulse text-sm text-muted-foreground">
        Loading your dashboard…
      </p>
    </main>
  );
}
