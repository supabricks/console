import { OPERATIONS } from "../rest/operations";
import type { Profile } from "../transport/transport";
import type { Capabilities } from "../workspace/overview";

// Whether a feature can be used here, by this person. Decided from three
// things and nothing else: the profile, what the installation says it can
// do, and in a governed console the person's role.
//
// What a person sees follows from the answer, the same way everywhere:
//
//   available     the page or the control, as designed
//   unavailable   shown, with one line saying what is missing: something
//                 the installation lacks that could be installed, or a role
//                 the person lacks for an action on a page they can read
//   hidden        not shown at all, and not found by its address: the
//                 profile does not have it, the platform does not serve it
//                 yet, or the person may not even read it
//
// There is no "coming soon": a feature the platform does not have is not
// in the registry until it does.

// The roles of a governed project, least first, as the API's specification
// names them. "any" is anyone signed in.
export const ROLES = ["any", "viewer", "editor", "administrator", "installation-admin"] as const;
export type Role = (typeof ROLES)[number];

export type OperationName = keyof typeof OPERATIONS;

export interface Feature {
  // A page is read; an action changes something on a page. A person
  // without the role does not see the page, and sees the action's place
  // with a line saying who can do it.
  readonly kind: "page" | "action";
  // What it calls of /api/v1. Every one must be served and in the profile,
  // and the greatest of their roles is the feature's.
  readonly operations?: readonly OperationName[];
  // Where it works, when that is not what its operations say: the older
  // commands are the local profile's, the control endpoint the governed.
  readonly profiles?: readonly Profile[];
  // What the installation must have: a flag that is on, or a group of
  // commands at version 1 or later, in the local overview.
  readonly capability?: keyof Capabilities;
  // The least role, when that is more than its operations say.
  readonly role?: Role;
}

// Who is asking, and of what.
export interface Asking {
  readonly profile: Profile;
  // The local overview's. Null in a governed console, which has none, and
  // while the overview has not been read.
  readonly capabilities: Capabilities | null;
  // The person's role in the project. The local owner can do everything
  // and holds no role: "owner". Null is a governed person with none.
  readonly role: Exclude<Role, "any" | "installation-admin"> | "owner" | null;
  readonly installationAdmin: boolean;
}

export type Availability =
  | { readonly status: "available" }
  | {
      readonly status: "unavailable";
      readonly reason: "capability";
      // The capability that is off, for the page to say what to install.
      readonly capability: keyof Capabilities;
    }
  | {
      readonly status: "unavailable";
      readonly reason: "permission";
      // The least role that can do it, for the line that says who can.
      readonly least: Role;
    }
  | { readonly status: "hidden"; readonly reason: "profile" | "not_served" | "permission" | "capability" };

const AVAILABLE: Availability = { status: "available" };
const hidden = (reason: "profile" | "not_served" | "permission" | "capability"): Availability => ({
  status: "hidden",
  reason,
});

const rank = (role: Role) => ROLES.indexOf(role);

// The least role a feature needs: the greatest of what it names and what
// its operations name.
export function leastRole(feature: Feature): Role {
  const named: Role[] = (feature.operations ?? []).map((id) => OPERATIONS[id].role);
  if (feature.role) named.push(feature.role);
  return named.reduce<Role>((most, role) => (rank(role) > rank(most) ? role : most), "any");
}

// The profiles a feature works in: those it names, and every one of its
// operations is in.
export function profilesOf(feature: Feature): readonly Profile[] {
  const all: readonly Profile[] = ["local", "governed"];
  return all.filter(
    (profile) =>
      (feature.profiles ?? all).includes(profile) &&
      (feature.operations ?? []).every((id) => (OPERATIONS[id].profiles as readonly string[]).includes(profile)),
  );
}

function holds(asking: Asking, least: Role): boolean {
  if (asking.role === "owner") return true;
  if (least === "installation-admin") return asking.installationAdmin;
  if (least === "any") return true;
  // The installation's administrator is not thereby a project's.
  return asking.role !== null && rank(asking.role) >= rank(least);
}

export function availability(feature: Feature, asking: Asking): Availability {
  // The platform describes it and does not serve it yet.
  if ((feature.operations ?? []).some((id) => !OPERATIONS[id].served)) return hidden("not_served");
  if (!profilesOf(feature).includes(asking.profile)) return hidden("profile");

  const least = leastRole(feature);
  if (!holds(asking, least)) {
    return feature.kind === "page" ? hidden("permission") : { status: "unavailable", reason: "permission", least };
  }

  if (feature.capability !== undefined && asking.profile === "local") {
    // Not known yet: nothing is shown that may have to be taken away.
    if (asking.capabilities === null) return hidden("capability");
    const has = asking.capabilities[feature.capability];
    const on = typeof has === "number" ? has >= 1 : has === true;
    if (!on) return { status: "unavailable", reason: "capability", capability: feature.capability };
  }
  return AVAILABLE;
}
