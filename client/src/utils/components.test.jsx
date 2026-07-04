import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { AppContext } from "./appContext.jsx";
import { CancelDialog, EmailVerifyWarning } from "./components.jsx";

describe("EmailVerifyWarning", () => {
  it("renders with action prop", () => {
    render(
      <AppContext.Provider value={{ notify: () => {} }}>
        <EmailVerifyWarning action="checkout" />
      </AppContext.Provider>
    );
    expect(screen.getByText(/verify your email/i)).toBeTruthy();
  });
  it("shows resend button", () => {
    const notify = vi.fn();
    render(
      <AppContext.Provider value={{ notify }}>
        <EmailVerifyWarning action="checkout" />
      </AppContext.Provider>
    );
    const btn = screen.getByRole("button", { name: /resend/i });
    expect(btn).toBeTruthy();
  });
});

describe("CancelDialog", () => {
  it("renders with label and cancel button", () => {
    render(<CancelDialog label="Order" onConfirm={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByRole("heading", { name: /Cancel Order/i })).toBeTruthy();
    expect(screen.getByPlaceholderText(/reason/i)).toBeTruthy();
  });
  it("calls onClose when Keep is clicked", () => {
    const onClose = vi.fn();
    render(<CancelDialog label="Order" onConfirm={vi.fn()} onClose={onClose} />);
    fireEvent.click(screen.getByText("Keep"));
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("calls onConfirm with reason when confirm is clicked", async () => {
    const onConfirm = vi.fn().mockResolvedValue();
    render(<CancelDialog label="Order" onConfirm={onConfirm} onClose={vi.fn()} />);
    const textarea = screen.getByPlaceholderText(/reason/i);
    fireEvent.change(textarea, { target: { value: "Changed my mind" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Cancel Order/i }));
    });
    expect(onConfirm).toHaveBeenCalledWith("Changed my mind");
  });
});