import { notFound } from "next/navigation";

import { getMember } from "@/actions/memberAction";
import MemberDetails from "@/components/MemberDetails";

// `params` is a Promise since Next 15 (sync access removed in 16); awaited
// below — applied by the Phase 5 (#194) Next 16 codemod.
const MemberPage = async (props: { params: Promise<{ id: string }> }) => {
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
