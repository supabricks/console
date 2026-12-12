import { expect, test } from "vitest";
import { hrefOf, placeOf, routes } from "./routes";
import type { Route } from "./routes";

test("a page with tabs has its first tab at its own address", () => {
  expect(routes.database("app")).toBe("/databases/app");
  expect(routes.database("app", "overview")).toBe("/databases/app");
  expect(routes.database("app", "backups")).toBe("/databases/app/backups");
  expect(routes.pipeline("pl_1")).toBe("/sync/pl_1");
  expect(routes.pipeline("pl_1", "runs")).toBe("/sync/pl_1/runs");
  expect(routes.definition()).toBe("/project");
  expect(routes.definition("deploy")).toBe("/project/deploy");
  expect(routes.catalog()).toBe("/catalog");
  expect(routes.catalog("publications")).toBe("/catalog/publications");
  expect(routes.access()).toBe("/access");
  expect(routes.access("audit")).toBe("/access/audit");
  expect(routes.admin("groups")).toBe("/admin/groups");
});

test("the pages with nothing to say of themselves have fixed addresses", () => {
  expect([
    routes.overview(),
    routes.home(),
    routes.settings(),
    routes.databases(),
    routes.imports(),
    routes.pipelines(),
    routes.sessions(),
    routes.notebooks(),
    routes.environment(),
  ]).toEqual([
    "/overview",
    "/home",
    "/settings",
    "/databases",
    "/import",
    "/sync",
    "/analytics/sessions",
    "/notebooks",
    "/notebooks/environment",
  ]);
});

test("a link from one tool to another carries what was selected", () => {
  const table = { database: "app", branch: "staging", schema: "public", name: "orders" };
  expect(routes.tables(table)).toBe("/tables?db=app&branch=staging&schema=public&name=orders");
  expect(routes.sql(table)).toBe("/sql?db=app&branch=staging&schema=public&name=orders");
  expect(routes.explorer(table)).toBe("/explorer?db=app&branch=staging&schema=public&name=orders");
  expect(routes.sql({ database: "app", saved: "sq_1" })).toBe("/sql?db=app&saved=sq_1");
  expect(routes.newImport({ database: "app", branch: "main" })).toBe("/import/new?db=app&branch=main");
  expect(routes.newPipeline({ database: "billing" })).toBe("/sync/new?db=billing");
  expect(routes.branches({ database: "app" })).toBe("/branches?db=app");
  expect(routes.analyticsSql({ pipeline: "pl_1", version: "42" })).toBe("/analytics/sql?pipeline=pl_1&version=42");
  expect(routes.catalog("explorer", { table: "main.sales.orders" })).toBe("/catalog?table=main.sales.orders");
});

test("with nothing selected a tool keeps the place it has", () => {
  expect(routes.tables()).toBe("/tables");
  expect(routes.sql()).toBe("/sql");
  expect(routes.sql({ database: undefined, branch: "" })).toBe("/sql");
  expect(routes.branches()).toBe("/branches");
});

test("the page that receives a link reads the selection it was made with", () => {
  const made = { database: "app", branch: "pr-482", schema: "auth", name: "sessions" };
  const search = (route: Route) => route.slice(route.indexOf("?"));
  expect(placeOf(search(routes.tables(made)))).toEqual(made);
  expect(placeOf(new URLSearchParams(search(routes.sql({ ...made, saved: "sq_2" }))))).toEqual({ ...made, saved: "sq_2" });
  expect(placeOf("")).toEqual({});
  expect(placeOf("?db=&other=1")).toEqual({});
});

test("a name that is not plain survives the trip", () => {
  const odd = { database: "app", schema: "my schema", name: "a&b=c?d#e/é" };
  const route = routes.tables(odd);
  expect(route).not.toContain("#");
  expect(placeOf(route.slice(route.indexOf("?")))).toEqual(odd);
  expect(routes.database("a/b")).toBe("/databases/a%2Fb");
  // A notebook is addressed by its path, folders and all.
  expect(routes.notebook("reports/Q3 review.ipynb")).toBe("/notebooks/open/reports/Q3%20review.ipynb");
  expect(routes.notebook("environment")).not.toBe(routes.environment());
});

test("an address is a link's href after the hash", () => {
  expect(hrefOf(routes.database("app", "connect"))).toBe("#/databases/app/connect");
});
