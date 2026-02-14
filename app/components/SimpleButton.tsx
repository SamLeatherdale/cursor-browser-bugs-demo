"use client";

export function SimpleButton() {
  return (
    <button
      onClick={() => console.log("clicked")}
      className="px-4 py-2 bg-blue-500 text-white rounded"
    >
      Click me
    </button>
  );
}
