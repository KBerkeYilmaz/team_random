import { notFound } from "next/navigation";

import { getWork } from "@/actions/workAction";
import WorkDetails from "@/components/WorkDetails";
import { requireAdminPage } from "@/lib/requireAdminPage";

// `params` is a Promise since Next 15 (sync access removed in 16); awaited
// below — applied by the Phase 5 (#194) Next 16 codemod.
const WorkPage = async (props: { params: Promise<{ id: string }> }) => {
  // Phase 5 (#194): authorize in the page itself, before any data read; the
  // layout renders in parallel, so its check can't be relied on here.
  await requireAdminPage();
  const params = await props.params;
  const work = await getWork(params.id);
  // Getter union guard (Phase 3): getWork returns WorkDetail | { error } | null.
  // Previously `work.id` below dereferenced null/{error} and crashed — 404 instead.
  if (!work || "error" in work) notFound();
  const filteredWork = {
    id: work.id,
    workTitle: work.workTitle,
    workGithubURL: work.workGithubURL,
    workAppURL: work.workAppURL,
    workReadme: work.workReadme,
    workImages: work.workImages,
    workTechStack: work.workTechStack,
  };
  return (
    <>
      <WorkDetails work={filteredWork} />
    </>
  );
};

export default WorkPage;
