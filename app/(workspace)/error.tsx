"use client";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return <section className="page"><h1>Couldn’t load this page</h1><p>Try again to reload the workspace.</p><button className="button primary" onClick={reset}>Try again</button></section>;
}
