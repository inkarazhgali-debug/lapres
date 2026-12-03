/** Shown while a saved session loads. */
export default function SessionLoading() {
  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-12">
      <p role="status" className="animate-pulse text-center text-sm text-muted-foreground">
        Loading this session…
      </p>
    </main>
  );
}
