import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

function createTestRouter(path: string) {
  return createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

describe("App routing", () => {
  it("resolves the index route", async () => {
    const router = createTestRouter("/");
    await router.load();

    expect(router.state.location.pathname).toBe("/");
    expect(router.state.matches.length).toBeGreaterThan(0);
  });

  it("resolves an unknown route", async () => {
    const router = createTestRouter("/this-route-does-not-exist");
    await router.load();

    expect(router.state.location.pathname).toBe(
      "/this-route-does-not-exist",
    );
    expect(router.state.matches.length).toBeGreaterThan(0);
  });
});
