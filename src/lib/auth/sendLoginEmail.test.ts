import { afterEach, describe, expect, it, vi } from "vitest";

import { sendLoginEmail } from "./sendLoginEmail";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("sendLoginEmail outside production", () => {
  it("prints the login code in the server log", async () => {
    const printed = vi.spyOn(console, "info");

    await sendLoginEmail({ email: "gabi@botica.test", otp: "123456" });

    const message = printed.mock.calls.flat().join("\n");
    expect(message).toContain("gabi@botica.test");
    expect(message).toContain("Entrar al panel de BOTICA");
    expect(message).toContain("Código: 123456");
  });
});
