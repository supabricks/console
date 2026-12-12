// Shows a toast in the app's Toaster (src/ui/sonner.tsx):
//
//   toast.success("Branch created")
//   toast.error("The restore failed", { description: "The branch is unchanged." })
//
// It is imported from here, not from the package. Pages do not call it:
// they use `notify` in src/components/notify.ts, which decides how long
// each kind of toast stays and which toast replaces which.
export { toast } from "sonner"
