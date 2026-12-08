import type { Metadata } from "next";

// Sets the tab title; the page itself is a client component and can't export metadata.
export const metadata: Metadata = { title: "Operator" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
