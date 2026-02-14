"use client";

import { Button } from "../ui/button";

// This is a Client Component
export function ClientButtons() {
  const handleClick = () => {
    console.log("Button clicked!");
  };

  return (
    <>
      <Button onClick={handleClick} variant="ghost" size="sm">
        Settings
      </Button>
      <Button onClick={handleClick} variant="destructive" size="sm">
        Sign Out
      </Button>
    </>
  );
}
