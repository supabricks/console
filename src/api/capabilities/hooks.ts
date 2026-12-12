import { use, useMemo } from "react";
import { useApi } from "../queries/context";
import { useOverview } from "../queries/hooks";
import type { Profile } from "../transport/transport";
import { availability } from "./availability";
import type { Asking, Availability } from "./availability";
import { AccessContext } from "./context";
import { FEATURES } from "./registry";
import type { FeatureId } from "./registry";

// Which of the two the console is running as. It is known from the address
// the page was served at, before anything is asked of the server.
export function useProfile(): Profile {
  return useApi().profile;
}

// Who is asking, for `availability`. In the local profile the capabilities
// are the overview's, which the shell has read before any page is shown.
export function useAsking(): Asking {
  const profile = useProfile();
  const access = use(AccessContext);
  const overview = useOverview({ enabled: profile === "local" });
  const capabilities = overview.data?.capabilities ?? null;
  return useMemo<Asking>(
    () =>
      profile === "local"
        ? { profile, capabilities, role: "owner", installationAdmin: true }
        : {
            profile,
            capabilities: null,
            role: access?.role ?? null,
            installationAdmin: access?.installationAdmin ?? false,
          },
    [profile, capabilities, access],
  );
}

// Whether a feature can be used here, by this person:
//
//   const continuous = useCapability("sync.continuous");
//   if (continuous.status === "hidden") return null;
//   <Radio disabled={continuous.status !== "available"} />
export function useCapability(id: FeatureId): Availability {
  const asking = useAsking();
  return useMemo(() => availability(FEATURES[id], asking), [id, asking]);
}

// Every feature at once, for what lists them: the route table, the
// sidebar, the command palette.
export function useCapabilities(): (id: FeatureId) => Availability {
  const asking = useAsking();
  return useMemo(() => {
    const ids = Object.keys(FEATURES) as FeatureId[];
    const all = new Map(ids.map((id) => [id, availability(FEATURES[id], asking)]));
    return (id: FeatureId) => all.get(id) ?? availability(FEATURES[id], asking);
  }, [asking]);
}
