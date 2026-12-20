import { ButtonLink } from "@/components/ui/button";
import { PageMessage } from "@/components/ui/message";

export default function PasteNotFound() {
  return (
    <PageMessage title="This link doesn’t exist" body="It may have been mistyped or deleted.">
      <ButtonLink href="/new" variant="primary">New paste</ButtonLink>
    </PageMessage>
  );
}
