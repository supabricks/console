import type { Meta, StoryObj } from "@storybook/react-vite";
import { CopyIcon, SearchIcon, XIcon } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "./input-group";

const meta: Meta<typeof InputGroup> = {
  title: "Primitives/InputGroup",
  component: InputGroup,
  decorators: [
    (Story) => (
      <div className="grid w-80 gap-4">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof InputGroup>;

export const Addons: Story = {
  render: () => (
    <>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput aria-label="Search tables" placeholder="Search tables" />
      </InputGroup>
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>public.</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput aria-label="Table name" defaultValue="orders" />
      </InputGroup>
      <InputGroup>
        <InputGroupInput aria-label="Storage limit" defaultValue="50" />
        <InputGroupAddon align="inline-end">
          <InputGroupText>GiB</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </>
  ),
};

export const Buttons: Story = {
  render: () => (
    <>
      <InputGroup>
        <InputGroupInput
          aria-label="Connection string"
          className="font-mono"
          readOnly
          defaultValue="postgresql://app@db.example.internal/main"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="Copy the connection string">
            <CopyIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput aria-label="Search tables" defaultValue="orders" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="Clear the search">
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <InputGroup>
        <InputGroupInput aria-label="Branch name" defaultValue="preview-checkout" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton>Rename</InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </>
  ),
};

export const States: Story = {
  render: () => (
    <>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput aria-label="Invalid" defaultValue="orders archive" aria-invalid />
      </InputGroup>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput aria-label="Disabled" defaultValue="orders" disabled />
      </InputGroup>
    </>
  ),
};

// Addons above and below a text area, as in a message box.
export const WithTextarea: Story = {
  render: () => (
    <InputGroup>
      <InputGroupAddon align="block-start">
        <InputGroupText>Note for the audit log</InputGroupText>
      </InputGroupAddon>
      <InputGroupTextarea
        aria-label="Note for the audit log"
        defaultValue="Restored after the failed migration of 14 November."
      />
      <InputGroupAddon align="block-end">
        <InputGroupText>51 of 500 characters</InputGroupText>
        <InputGroupButton className="ml-auto" variant="default">
          Save
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  ),
};
