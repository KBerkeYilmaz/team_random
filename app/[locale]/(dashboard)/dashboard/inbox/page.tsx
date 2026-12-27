import { Loader2 } from "lucide-react";
import { cookies } from "next/headers";

import { fetchInbox } from "@/actions/emailAction";
import {
  accounts,
  mails,
} from "@/app/[locale]/(dashboard)/dashboard/inbox/data";
import { Mail } from "@/components/ui/mail/mail";
import { Separator } from "@/components/ui/separator";
import { requireAdminPage } from "@/lib/requireAdminPage";

async function page() {
  // Phase 5 (#194): authorize in the page itself, before any data read; the
  // layout renders in parallel, so its check can't be relied on here.
  await requireAdminPage();
  const data = await fetchInbox();
  console.log("here is data:", data);
  if (!mails) {
    return (
      <div className="mt-10 flex w-full justify-center">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      </div>
    );
  }

  const layoutCookie = (await cookies()).get("react-resizable-panels:layout");
  const collapsedCookie = (await cookies()).get(
    "react-resizable-panels:collapsed",
  );

  const defaultLayout = layoutCookie
    ? JSON.parse(layoutCookie.value || "null")
    : undefined;
  const defaultCollapsed = collapsedCookie
    ? JSON.parse(collapsedCookie.value || "false")
    : false;

  return (
    <div className="h-full w-full animate-fadeIn p-10">
      <div className="max-w-screen-xl flex-col md:flex">
        <Mail
          accounts={accounts}
          // mails={mails}
          defaultLayout={defaultLayout}
          defaultCollapsed={defaultCollapsed}
          navCollapsedSize={4}
        />
      </div>
    </div>
  );
}

export default page;
