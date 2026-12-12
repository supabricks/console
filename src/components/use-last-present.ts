import { useState } from "react";

// The value, or the last one there was while there is none.
//
// A sheet or a dialog that shows "the selected row" is closed by clearing the
// selection, and then slides away for a moment with nothing to show. Reading
// the selection through this keeps what it showed until it is gone:
//
//   const shown = useLastPresent(selected);
//   <DetailSheet open={selected !== null} title={shown?.name} ...>
export function useLastPresent<T>(value: T | null | undefined): T | null | undefined {
  const [last, setLast] = useState(value);
  if (value !== null && value !== undefined && value !== last) setLast(value);
  return value ?? last;
}
