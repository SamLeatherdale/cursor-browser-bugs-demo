# Bug Report: Cursor Browser Inspect Element Errors with Client Components

## Summary
When using the Cursor Browser's inspect element tool on a Next.js page component with `"use client"` directive, multiple console errors are triggered related to async `params` and `searchParams` access.

## Environment
- **Next.js Version**: 16.1.6
- **React Version**: 19.2.3
- **Issue Location**: `app/page.tsx`

## Problem Description
After adding `"use client"` to the page component (`app/page.tsx`), the Cursor Browser's inspect element tool triggers 24 console errors when interacting with the page (hovering, clicking, or building the DOM tree for inspection).

## Unique Error Types

### Error Type 1: params enumeration
```
params are being enumerated. `params` is a Promise and must be unwrapped with `React.use()` before accessing its properties.
```

**Stack Trace Pattern:**
```
at Object.keys (<anonymous>)
at serializeValue (<anonymous>:252:26)
at <unknown> (<anonymous>:272:17)
at Array.reduce (<anonymous>)
at getReactComponentInfo (<anonymous>:270:73)
```

**Triggered by:**
- `buildDOMTree()` - When building the DOM tree for inspection
- `mousemoveListener()` - When hovering over elements
- `clickListener()` - When clicking on elements

### Error Type 2: searchParams access
```
The keys of `searchParams` were accessed directly. `searchParams` is a Promise and must be unwrapped with `React.use()` before accessing its properties.
```

**Stack Trace Pattern:**
```
at Object.keys (<anonymous>)
at serializeValue (<anonymous>:252:26)
at <unknown> (<anonymous>:272:17)
at Array.reduce (<anonymous>)
at getReactComponentInfo (<anonymous>:270:73)
```

**Triggered by:**
- `buildDOMTree()` - When building the DOM tree for inspection
- `mousemoveListener()` - When hovering over elements
- `clickListener()` - When clicking on elements

## Root Cause
The Cursor Browser's inspect element tool attempts to serialize React component information by calling `getReactComponentInfo()`, which internally tries to enumerate `params` and `searchParams` using `Object.keys()`. 

In Next.js 16+, `params` and `searchParams` are now Promises that must be unwrapped with `React.use()` before accessing their properties. The inspect tool's serialization logic doesn't account for this async behavior.

## Current Code
```tsx
"use client";
import Image from "next/image";

export default function Home() {
  return (
    // ... page content
  );
}
```

## Impact
- **Severity**: Medium
- **User Experience**: The page functions correctly, but the console is flooded with errors when using the inspect element tool
- **Functionality**: Does not affect actual page behavior or user interactions
- **Development Experience**: Makes debugging difficult due to console noise

## Reproduction Steps
1. Add `"use client"` directive to `app/page.tsx`
2. Open the page in Cursor Browser (http://localhost:3001/)
3. Use the inspect element tool (hover, click, or inspect elements)
4. Observe 24 console errors related to `params` and `searchParams`

## Expected Behavior
The inspect element tool should handle async `params` and `searchParams` gracefully without throwing errors.

## Workaround
Remove `"use client"` from the page component and move client-side logic to separate client components. This allows the page to remain a Server Component, avoiding the async params/searchParams issue.

## Related Documentation
- [Next.js Async Dynamic APIs](https://nextjs.org/docs/messages/sync-dynamic-apis)
- Next.js 16 introduced async `params` and `searchParams` for all page components

## Notes
- The errors only occur when using the Cursor Browser's inspect element tool
- The page component doesn't actually use `params` or `searchParams`, but the inspect tool tries to serialize them anyway
- This appears to be an issue with the inspect tool's serialization logic not being compatible with Next.js 16's async route parameters
