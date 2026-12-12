import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ToggleCard } from "./toggle-card";

const meta: Meta<typeof ToggleCard> = { title: "Patterns/ToggleCard", component: ToggleCard };
export default meta;
type Story = StoryObj<typeof ToggleCard>;

const EXTENSIONS = [
  { name: "pg_stat_statements", version: "1.11", desc: "Tracks planning and execution statistics of every statement.", on: true },
  { name: "pgcrypto", version: "1.3", desc: "Cryptographic functions.", on: false },
  { name: "vector", version: "0.8.0", desc: "Vector data type with ivfflat and hnsw access methods.", on: true },
  { name: "plpgsql", version: "1.0", desc: "PL/pgSQL procedural language.", on: true, locked: true },
  { name: "pg_trgm", version: "1.6", desc: "Text similarity measurement and index searching based on trigrams.", on: false },
  { name: "timescaledb", version: "2.17.2", desc: "Time-series tables.", on: false, pending: true },
];

function Extensions() {
  const [on, setOn] = useState<Record<string, boolean>>(
    Object.fromEntries(EXTENSIONS.map((extension) => [extension.name, extension.on])),
  );
  return (
    <div className="grid max-w-4xl gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {EXTENSIONS.map((extension) => (
        <ToggleCard
          key={extension.name}
          mono
          title={extension.name}
          meta={extension.version}
          description={extension.desc}
          checked={on[extension.name] ?? false}
          onCheckedChange={(checked) => setOn({ ...on, [extension.name]: checked })}
          disabled={extension.locked}
          pending={extension.pending}
          note={
            extension.locked ? (
              <span className="text-muted-foreground">Part of PostgreSQL. It cannot be removed.</span>
            ) : extension.pending ? (
              <span className="text-muted-foreground">Installing…</span>
            ) : undefined
          }
        />
      ))}
    </div>
  );
}

// A grid of them: on, off, one that cannot be changed and one on its way.
export const Extensions_: Story = { name: "Extensions", render: () => <Extensions /> };

function Rule() {
  const [on, setOn] = useState(true);
  return (
    <div className="max-w-md">
      <ToggleCard
        title="Replication lag"
        meta="Critical"
        description="Raised when a pipeline is more than 60 seconds behind PostgreSQL for 5 minutes."
        checked={on}
        onCheckedChange={setOn}
      />
    </div>
  );
}

export const OneRule: Story = { render: () => <Rule /> };

export const LongName: Story = {
  render: () => (
    <div className="w-64">
      <ToggleCard
        mono
        title="pg_stat_statements_with_a_very_long_extension_name"
        meta="1.11.0-beta.2"
        description="Tracks planning and execution statistics."
        checked={false}
        onCheckedChange={() => {}}
      />
    </div>
  ),
};
