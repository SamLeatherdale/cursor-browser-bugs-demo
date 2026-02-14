import { Button } from "../ui/button";
import Link from "next/link";
import { ClientButtons } from "./ClientButtons";

// This is a Server Component
export async function ServerNav() {
  // Simulate async server data fetch
  await new Promise((resolve) => setTimeout(resolve, 1));

  return (
    <div className="flex items-center gap-1">
      <Button asChild size="sm" variant="ghost">
        <Link href="/about">Profile</Link>
      </Button>
      <ClientButtons />
    </div>
  );
}
