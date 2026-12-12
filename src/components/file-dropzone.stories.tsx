import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FileDropzone } from "./file-dropzone";
import { fileSize } from "./file-rules";

const meta: Meta = { title: "Patterns/FileDropzone" };
export default meta;
type Story = StoryObj;

const RULES = { extensions: [".csv", ".tsv", ".json", ".jsonl", ".parquet"], maxBytes: 100 * 1024 * 1024 };

function Dropzone({ error, disabled }: { error?: string; disabled?: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  return (
    <div className="grid max-w-2xl gap-3">
      <FileDropzone
        hint="CSV, TSV, JSON, JSON Lines or Parquet, up to 100 MiB"
        rules={RULES}
        onFile={setFile}
        error={error}
        disabled={disabled}
      />
      <output className="text-xs text-muted-foreground">
        {file ? `Taken: ${file.name}, ${fileSize(file.size)}` : "No file yet."}
      </output>
    </div>
  );
}

export const Empty: Story = { render: () => <Dropzone /> };

// What went wrong after the file was taken comes from the page.
export const WithAnError: Story = {
  render: () => <Dropzone error="orders.csv could not be read: line 4,812 has 9 columns and the header has 8." />,
};

export const Disabled: Story = { render: () => <Dropzone disabled /> };

export const Narrow: Story = {
  render: () => (
    <div className="w-64">
      <Dropzone />
    </div>
  ),
};
