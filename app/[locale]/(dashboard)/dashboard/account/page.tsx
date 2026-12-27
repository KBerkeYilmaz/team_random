import MyAccount from "@/components/MyAccount";
import { requireAdminPage } from "@/lib/requireAdminPage";

const Account = async () => {
  // Phase 5 (#194): authorize in the page itself, before any data read; the
  // layout renders in parallel, so its check can't be relied on here.
  await requireAdminPage();
  return <MyAccount />;
};

export default Account;
