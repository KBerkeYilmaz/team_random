import { notFound } from "next/navigation";

import { getMember } from "@/actions/memberAction";
import MemberDetails from "@/components/MemberDetails";
import { requireAdminPage } from "@/lib/requireAdminPage";

// `params` is a Promise since Next 15 (sync access removed in 16); awaited
// below — applied by the Phase 5 (#194) Next 16 codemod.
const MemberPage = async (props: { params: Promise<{ id: string }> }) => {
  // Phase 5 (#194): authorize in the page itself, before any data read; the
  // layout renders in parallel, so its check can't be relied on here.
  await requireAdminPage();
  const params = await props.params;
  const member = await getMember(params.id);
  // Getter union guard (Phase 3): getMember returns MemberRow | { error } | null.
  // notFound() replaces the loader-forever a missing member previously showed.
  if (!member || "error" in member) notFound();

  return (
    <>
      <MemberDetails member={member} />
    </>
  );
};

export default MemberPage;
