import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PasteScreen } from "@/components/paste/paste-screen";
import { RetryButton } from "@/components/paste/retry-button";
import { ButtonLink } from "@/components/ui/button";
import { PageMessage } from "@/components/ui/message";
import { getPaste } from "@/lib/server-api";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getPaste((await params).id);
  const titles = { missing: "Link not found", expired: "Link expired", error: "Can't load this link" };
  const title = result.state === "found" ? (result.paste.title ?? "Untitled log") : titles[result.state];
  // Links are unlisted, so keep them out of search engines too.
  return { title, robots: { index: false, follow: false }, openGraph: { title } };
}

export default async function PastePage({ params, searchParams }: Props) {
  const { id } = await params;
  const result = await getPaste(id);
  switch (result.state) {
    case "found":
      return <PasteScreen paste={result.paste} justCreated={(await searchParams).created === "1"} />;
    case "missing":
      return notFound();
    case "expired":
      return (
        <PageMessage title="This link has expired" body={result.message}>
          <ButtonLink href="/new" variant="primary">New paste</ButtonLink>
        </PageMessage>
      );
    case "error":
      return (
        <PageMessage title="Snipbin can’t load this link right now" body="The link still works. Give it a moment.">
          <RetryButton />
        </PageMessage>
      );
  }
}
