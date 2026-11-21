import "@testing-library/jest-dom/vitest";

import { afterEach } from "vitest";

// jsdom lacks ResizeObserver, which Radix primitives use for sizing.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// RTL only auto-cleans with vitest globals enabled; do it explicitly.
afterEach(async () => {
  if (typeof document !== "undefined") {
    const { cleanup } = await import("@testing-library/react");
    cleanup();
  }
});
