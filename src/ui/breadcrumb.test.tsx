import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "./breadcrumb";

function Trail() {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/projects">Projects</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbEllipsis />
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>Branches</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

test("is a navigation landmark named Breadcrumb, with an ordered list", () => {
  render(<Trail />);
  const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(within(nav).getByRole("list").tagName).toBe("OL");
});

test("the earlier levels are links and the current page is not", () => {
  render(<Trail />);
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Projects"]);
  expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/projects");
  expect(screen.getByText("Branches")).toHaveAttribute("aria-current", "page");
});

test("separators and the ellipsis are hidden from assistive technology", () => {
  render(<Trail />);
  // Three items are listed: the two separators are not.
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  expect(screen.queryByText("More")).not.toBeNull();
  expect(screen.getByText("More").closest("[aria-hidden='true']")).not.toBeNull();
});

test("asChild lets a router's link be the breadcrumb link", () => {
  render(
    <BreadcrumbLink asChild>
      <a href="/projects" data-router="yes">
        Projects
      </a>
    </BreadcrumbLink>,
  );
  const link = screen.getByRole("link", { name: "Projects" });
  expect(link).toHaveAttribute("data-router", "yes");
  expect(link).toHaveAttribute("data-slot", "breadcrumb-link");
});
