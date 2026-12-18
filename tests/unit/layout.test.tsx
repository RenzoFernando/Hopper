import { render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { AppFooter } from "../../src/components/layout/AppFooter";
import { AppHeader } from "../../src/components/layout/AppHeader";

function header(variant: "home" | "room" | "admin" | "simple", authenticated = false) {
  return <MemoryRouter><AppHeader variant={variant} authenticated={authenticated} /></MemoryRouter>;
}

describe("navegación de Hopper", () => {
  test("AppHeader conserva el DOM y las clases de la portada actual con navegación limpia", () => {
    const { container } = render(header("home"));
    const element = container.querySelector("header.site-header");

    expect(element).toBeInTheDocument();
    expect(container.querySelector("a.brand[href='/']")).toHaveAttribute("aria-label", "Hopper — transferencia temporal");
    expect(container.querySelector("img.brand-mark")).toHaveAttribute("src", "/assets/favicon.svg");
    expect(container.querySelector("#public-nav.public-nav")).toBeInTheDocument();
    expect(container.querySelector("#header-session.header-session")).toHaveAttribute("hidden");
    expect(within(container).getByRole("link", { name: "Reglas de uso" })).toHaveAttribute("href", "/reglas");
  });

  test("la navegación muestra enlaces según el acceso", () => {
    const { container, rerender } = render(header("room"));
    const navigation = within(container);
    expect(navigation.getByRole("link", { name: /^Inicio$/ })).toHaveAttribute("href", "/");
    expect(navigation.getByRole("link", { name: "Reglas de uso" })).toHaveAttribute("href", "/reglas");
    expect(navigation.queryByRole("link", { name: "Administración" })).toBeNull();

    rerender(header("home", true));
    expect(navigation.getByRole("link", { name: "Transferencias" })).toHaveAttribute("href", "/space");
    expect(navigation.getByRole("link", { name: "Administración" })).toHaveAttribute("href", "/admin");

    rerender(header("admin"));
    expect(navigation.getByRole("link", { name: "Transferencias" })).toHaveAttribute("href", "/space");
    expect(navigation.getByRole("link", { name: "Reglas de uso" })).toHaveAttribute("href", "/reglas");
  });

  test("AppFooter conserva exactamente el contenido común actual", () => {
    const { container } = render(<AppFooter />);
    const footer = container.querySelector("footer.project-footer");

    expect(footer).toBeInTheDocument();
    expect(within(container).getByRole("link", { name: "Hopper" })).toHaveAttribute("href", "https://github.com/RenzoFernando/Hopper");
    expect(footer).toHaveTextContent("— Transferencia temporal de texto y archivos");
    expect(footer).toHaveTextContent(`© ${new Date().getFullYear()} — Renzo Fernando Mosquera Daza`);
  });
});
