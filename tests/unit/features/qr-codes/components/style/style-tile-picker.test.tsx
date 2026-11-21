// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("qr-code-styling", () => ({
  default: class {
    async getRawData() {
      return null;
    }
  },
}));

import { EYE_FRAME_STYLES, type EyeFrameStyle } from "@/lib/qr/qr-style";

import { StyleTilePicker } from "@/features/qr-codes/components/style/style-tile-picker";

function Harness() {
  const [value, setValue] = useState<EyeFrameStyle>("square");
  return (
    <StyleTilePicker
      kind="eyeFrame"
      label="Sarokkeret stílusa"
      options={EYE_FRAME_STYLES}
      value={value}
      onChange={setValue}
    />
  );
}

describe("StyleTilePicker", () => {
  it("renders one labelled radio per supported style", () => {
    render(<Harness />);
    const group = screen.getByRole("radiogroup", { name: "Sarokkeret stílusa" });
    expect(group).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(EYE_FRAME_STYLES.length);
    expect(screen.getByRole("radio", { name: "Sarokkeret stílusa: Négyzetes" })).toBeChecked();
  });

  it("is keyboard accessible: arrow keys move and select", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    expect(screen.getByRole("radio", { name: "Sarokkeret stílusa: Négyzetes" })).toHaveFocus();
    // Radix moves focus (and selects) while the arrow key is held down.
    await user.keyboard("{ArrowRight>}");
    const next = screen.getByRole("radio", { name: "Sarokkeret stílusa: Kör" });
    await waitFor(() => expect(next).toHaveFocus());
    expect(next).toBeChecked();
    await user.keyboard("{/ArrowRight}{ArrowRight>}");
    const third = screen.getByRole("radio", { name: "Sarokkeret stílusa: Pöttyös" });
    await waitFor(() => expect(third).toBeChecked());
    await user.keyboard("{/ArrowRight}");
  });
});
