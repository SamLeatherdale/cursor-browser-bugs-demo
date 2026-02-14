# Cursor Browser Hydration Error Report

## Issue Summary

React hydration errors occur when using Cursor Browser automation with Next.js applications that use Radix UI components. The `data-cursor-ref` attributes added by the browser automation tool are not present during SSR, causing hydration mismatches.

## Reproduction

### Confirmed Reproduction in Production App

**Stack:** Next.js 16.1.6, React 19.2.4, Radix UI

### Console Errors

```
A tree hydrated but some attributes of the server rendered HTML didn't match the client properties.
...
- data-cursor-ref="e1"  (on <a> element - Users link)
- data-cursor-ref="e2"  (on <a> element - Profile link)
- data-cursor-ref="e3"  (on <button> element - Sign out button)
- data-cursor-ref="e9"  (on <button> element - Accordion trigger)
- data-cursor-ref="e14" (on <h3> element - Accordion header)
```

## Technical Details

### Component Structure That Triggers the Issue

The production app uses this pattern:

1. **Server Component** (layout.tsx) with Suspense boundary
2. **Server Component** (AuthButton) that renders Client Components
3. **Client Components** (LogoutButton) using Radix UI Button with `asChild` prop
4. **Radix UI Accordion** components with complex ref forwarding

```tsx
// Server Component
<Suspense>
  <AuthButton /> {/* Server component */}
</Suspense>

// AuthButton (Server Component)
<Button asChild size="sm" variant="ghost">
  <Link href="/admin/users">Users</Link>
</Button>
<LogoutButton /> {/* Client component */}

// LogoutButton (Client Component)
<Button onClick={logout} variant="ghost" size="sm">
  Sign out
</Button>
```

### Why Radix UI Makes It More Visible

Radix UI components use:

- Complex ref forwarding through `Slot` components
- Deep component trees with multiple wrapper components
- Internal state management that makes React's reconciliation more sensitive to attribute changes

### Successfully Reproduced in Demo App

Created a demo app with matching setup:

- ✅ Radix UI components (@radix-ui/react-slot, @radix-ui/react-accordion)
- ✅ Similar Button component using `Slot` and `asChild`
- ✅ Similar Accordion components
- ✅ Server Component + Client Component + Suspense structure
- ✅ ThemeProvider with `suppressHydrationWarning`
- ✅ Nearly identical React version (19.2.3 vs 19.2.4)
- ✅ **`export const dynamic = "force-dynamic"`** ← **Critical factor!**

**Result:** ✅ **Hydration errors successfully reproduced!**

The key was adding `export const dynamic = "force-dynamic"` to force dynamic rendering.
Without this, the page was being statically rendered and no hydration errors occurred.
With dynamic rendering enabled, the hydration errors appear consistently on every page load.

## Environment

### Production App (Shows Errors)

- Next.js: 16.1.6
- React: 19.2.4 (from package-lock.json)
- @radix-ui/react-slot: 1.2.2
- @radix-ui/react-accordion: 1.2.12
- next-themes: 0.4.6 (ThemeProvider in root layout with `suppressHydrationWarning`)

### Demo App (Successfully Reproduced!)

- Next.js: 16.1.6
- React: 19.2.3 (from pnpm-lock.yaml)
- @radix-ui/react-slot: 1.2.4
- @radix-ui/react-accordion: 1.2.12
- next-themes: 0.4.6 (ThemeProvider added to match production)
- **`export const dynamic = "force-dynamic"`** ← **This was the key!**

**Result:** ✅ **Hydration errors successfully reproduced** after adding `export const dynamic = "force-dynamic"` to the page components!

## Root Cause

The `data-cursor-ref` attributes are added by Cursor Browser for element tracking and automation. These attributes are:

1. **Not present during SSR** - Server renders clean HTML
2. **Added during browser automation** - Cursor Browser injects them for element identification
3. **Detected by React** - React's hydration sees the mismatch and logs warnings

### Why Dynamic Rendering Matters

The issue **only occurs with dynamically rendered pages** (`export const dynamic = "force-dynamic"`):

- **Static pages:** No hydration errors (attributes added after hydration completes)
- **Dynamic pages:** Hydration errors occur (attributes added during or before hydration)

This suggests the timing of when Cursor Browser injects `data-cursor-ref` attributes interacts differently with Next.js's rendering strategy for dynamic vs static pages.

## Impact

- **Functional:** No impact - the application works correctly
- **Development Experience:** Console is flooded with hydration warnings
- **Debugging:** Makes it harder to spot real hydration issues

## Potential Solutions

1. **Suppress during hydration:** Don't add `data-cursor-ref` until after React hydration completes
2. **Add during SSR:** Somehow inject these attributes during SSR (not feasible)
3. **Use data attributes that React ignores:** Use a different attribute naming convention that React doesn't check during hydration
4. **Delay attribute injection:** Wait for `useEffect` or similar client-side lifecycle before adding refs

## Timing of Errors

**Critical Detail:** The hydration errors occur **immediately on page load** during React's initial hydration phase, NOT from user interactions.

Looking at console timestamps:

- Page load: `1771023098182`
- First hydration error: `1771023098400` (218ms after load)
- Second hydration error: `1771023098464` (282ms after load)

This indicates the `data-cursor-ref` attributes are being added before or during React's hydration, causing React to detect the mismatch between server HTML and client-side expectations.

## Files for Reference

Demo app available at: `/Users/sam/repos/cursor-browser`

Key components that show errors in production:

- Server Component with Suspense boundary wrapping async components
- Button components using Radix UI `Slot` with `asChild` prop
- Accordion components with complex ref forwarding
- Client components rendered within Server components

## Recommended Solutions

Given the race condition nature of this bug, here are potential fixes in order of preference:

### 1. Delay Ref Injection Until After Hydration (Recommended)

Wait for React hydration to complete before injecting `data-cursor-ref` attributes:

```javascript
// Wait for React hydration
if (typeof window !== "undefined") {
  // Option A: Wait for window.onload
  window.addEventListener("load", () => {
    injectCursorRefs();
  });

  // Option B: Wait for next tick after hydration
  if (document.readyState === "complete") {
    setTimeout(() => injectCursorRefs(), 0);
  }

  // Option C: Use MutationObserver to detect when React has hydrated
  // (look for React-specific attributes or DOM changes)
}
```

### 2. Use Different Attribute Names

React specifically checks for attribute mismatches during hydration. Using a different naming pattern might avoid detection:

```javascript
// Instead of: data-cursor-ref="e0"
// Use: data-cursor-automation-id="e0"
// Or: cursor-ref="e0" (without data- prefix)
```

### 3. Inject Refs Only When Needed

Only add `data-cursor-ref` attributes when actively taking snapshots or interacting, and remove them immediately after:

```javascript
// Before snapshot
addCursorRefs();
takeSnapshot();
removeCursorRefs(); // Clean up immediately
```

### 4. Add Refs During SSR (Not Recommended)

This would require intercepting the Next.js SSR process, which is not feasible for a browser extension.

## Next Steps for Cursor Team

1. **Instrument ref injection timing** - Add logging to see exactly when refs are added relative to page lifecycle events
2. **Test with artificial delays** - Add configurable delays to ref injection to verify the race condition hypothesis
3. **Implement solution #1** - Delay ref injection until after `window.onload` or React hydration completes
4. **Add configuration option** - Allow users to disable ref injection if it causes issues
5. **Consider alternative tracking** - Use element selectors or XPath instead of injected attributes

## Reproduction Difficulty: Race Condition

⚠️ **IMPORTANT:** This bug is **extremely difficult to reproduce consistently**. It appears to be a **timing-dependent race condition** rather than a deterministic bug.

### Observed Behavior

During our investigation session:

1. ✅ **Initially reproduced successfully** - Hydration errors appeared consistently with the demo app
2. ❌ **After Cursor restart** - Could not reproduce the error with the exact same code
3. 🔄 **Timing-dependent** - The error only occurs when `data-cursor-ref` attributes are injected at a specific moment during page load

### What We Know

**Confirmed factors that were present when errors occurred:**

1. ✅ Next.js 16+ with React 19+
2. ✅ `export const dynamic = "force-dynamic"` on the page
3. ✅ Radix UI Button components with `asChild` prop (using `@radix-ui/react-slot`)
4. ✅ Next.js `<Link>` components wrapped in Radix UI Button
5. ✅ Fresh browser page load in Cursor Browser
6. ✅ Cursor Browser automation tools being used (snapshot, click, etc.)

**Components that increased error visibility but may not be strictly required:**

- Radix UI Accordion components (complex ref forwarding)
- Suspense boundaries with async Server Components
- Server/Client component nesting

### The Race Condition

The hydration error appears to be a **race between two processes**:

1. **React Hydration** - React reconciles server HTML with client-side React tree
2. **Cursor Browser Ref Injection** - Cursor Browser adds `data-cursor-ref` attributes to interactive elements

**When the error occurs:**

- Cursor Browser injects `data-cursor-ref` attributes **during or before** React hydration
- React detects attribute mismatch between server HTML (no refs) and client HTML (with refs)
- Hydration error is logged to console

**When the error does NOT occur:**

- Cursor Browser injects `data-cursor-ref` attributes **after** React hydration completes
- No mismatch detected, no error

### Evidence of Timing Dependency

1. **Session-dependent behavior:**
   - Errors appeared consistently at the start of our debugging session
   - After Cursor restart, errors stopped appearing with identical code
   - Suggests something about Cursor Browser's initialization state affects timing

2. **Ref injection triggers:**
   - `data-cursor-ref` attributes are added when Cursor Browser automation interacts with the page
   - Taking snapshots, clicking elements, or navigating triggers ref injection
   - But the timing of when these refs are added relative to hydration varies

3. **Dynamic rendering correlation:**
   - `export const dynamic = "force-dynamic"` forces Next.js to do SSR on every request
   - This may create a timing window where refs can be injected during hydration
   - Static pages don't show the error (different hydration timing)

### Current Demo App State

The demo app at `/Users/sam/repos/cursor-browser` is configured with:

- ✅ `export const dynamic = "force-dynamic"`
- ✅ Radix UI Button with `asChild` wrapping Next.js `<Link>`
- ✅ Radix UI Accordion components
- ✅ Server Component with async delay wrapped in Suspense
- ✅ Client Components (buttons with onClick handlers)

This configuration **successfully reproduced the error** during our initial investigation but **no longer reproduces** after Cursor restart.

### Minimal Example (Theoretical)

Based on when errors occurred, the minimal setup appears to be:

```tsx
// app/page.tsx
import Link from "next/link";
import { Button } from "./ui/button"; // Radix UI Button with Slot

export const dynamic = "force-dynamic"; // ← Critical!

export default function Home() {
  return (
    <div>
      {/* Radix UI Button with asChild wrapping Next.js Link */}
      <Button asChild>
        <Link href="/about">Go to About</Link>
      </Button>
    </div>
  );
}
```

**However:** Even this configuration does not reliably reproduce the error. The timing conditions must be "just right" for the race condition to manifest.

### Why It's Hard to Reproduce

1. **Non-deterministic timing** - Depends on when Cursor Browser connects and injects refs
2. **Session state** - Cursor Browser's internal state affects behavior
3. **Network/system performance** - Page load speed affects hydration timing
4. **Caching** - Browser or Next.js caching may affect when hydration occurs

### Implications for Debugging

This race condition makes it **very difficult to create a reliable reproduction case** for the Cursor team. The best approach may be:

1. **Instrument the Cursor Browser code** to log exactly when `data-cursor-ref` attributes are injected
2. **Add timing controls** to delay ref injection until after a `window.onload` or React-specific event
3. **Test with artificial delays** to widen the timing window and make the race condition more reproducible

---

**Date:** February 14, 2026
