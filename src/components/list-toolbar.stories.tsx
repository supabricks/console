import type { Meta, StoryObj } from "@storybook/react-vite";
import { DownloadIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { ListToolbar } from "./list-toolbar";
import { SearchInput } from "./search-input";

const meta: Meta<typeof ListToolbar> = { title: "Patterns/ListToolbar", component: ListToolbar };
export default meta;
type Story = StoryObj<typeof ListToolbar>;

const search = <SearchInput label="Filter jobs" value="" onChange={() => {}} />;

export const SearchAndCount: Story = {
  render: () => <ListToolbar count="12 jobs">{search}</ListToolbar>,
};

const filters = (
  <>
    <SearchInput
      className="w-72"
      label="Search the audit log"
      placeholder="Search actor, action or target"
      value=""
      onChange={() => {}}
    />
    <Select defaultValue="all">
      <SelectTrigger size="sm" className="w-44" aria-label="Action type">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Every action</SelectItem>
        <SelectItem value="database">Databases</SelectItem>
      </SelectContent>
    </Select>
    <Select defaultValue="any">
      <SelectTrigger size="sm" className="w-36" aria-label="Outcome">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="any">Any outcome</SelectItem>
        <SelectItem value="denied">Denied</SelectItem>
      </SelectContent>
    </Select>
  </>
);
const exportIt = (
  <Button variant="outline" size="sm">
    <DownloadIcon /> Export
  </Button>
);

export const FiltersAndAnAction: Story = {
  render: () => (
    <ListToolbar count="148 entries" actions={exportIt}>
      {filters}
    </ListToolbar>
  ),
};

// Where it has no room it wraps; nothing is cut off.
export const Narrow: Story = {
  render: () => (
    <div className="w-80 rounded-lg border border-dashed p-3">
      <ListToolbar count="148 entries" actions={exportIt}>
        {filters}
      </ListToolbar>
    </div>
  ),
};
