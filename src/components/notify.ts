import { toast } from "@/ui/toast";

// What an operation acts on. Its kind and name are the key of its toast:
// what is said next about the same thing takes the place of what was said
// before, and does not pile up under it.
export interface Resource {
  // "database", "pipeline", "branch".
  readonly kind: string;
  readonly name: string;
}

export interface NotifyOptions {
  // A second line: what it means, or what to do.
  readonly description?: string;
  // The thing it is about, when it should replace what was last said of it.
  readonly on?: Resource;
  // One thing to do about it: "Open", "Try again".
  readonly action?: { readonly label: string; readonly onClick: () => void };
}

const key = (on: Resource) => `${on.kind}/${on.name}`;

function options({ description, on, action }: NotifyOptions) {
  return {
    ...(description === undefined ? {} : { description }),
    ...(on === undefined ? {} : { id: key(on) }),
    ...(action === undefined ? {} : { action }),
  };
}

// What stays until it is dismissed: something went wrong, and reading why
// should not be a race.
const STAYS = { duration: Infinity, closeButton: true } as const;

// The console's toasts. Pages and hooks use this and not `toast` itself,
// so that every toast of one kind behaves as the others do.
//
// A toast repeats what the page already shows, for someone looking
// elsewhere. It is never the only place a thing is said.
export const notify = {
  // Something worth knowing that is neither: why a key did nothing.
  note(message: string, more: NotifyOptions = {}): void {
    toast(message, options(more));
  },

  // Something was done.
  success(message: string, more: NotifyOptions = {}): void {
    toast.success(message, options(more));
  },

  // Something could not be done. It stays until it is dismissed.
  error(message: string, more: NotifyOptions = {}): void {
    toast.error(message, { ...options(more), ...STAYS });
  },

  // An operation on a thing has begun, and will take a while: "Resizing
  // orders-db…". It stays, turning, until `finished` or `failed` is said
  // of the same thing.
  started(on: Resource, message: string, more: Omit<NotifyOptions, "on"> = {}): void {
    toast.loading(message, options({ ...more, on }));
  },

  // The operation is done. Takes the place of `started`.
  finished(on: Resource, message: string, more: Omit<NotifyOptions, "on"> = {}): void {
    toast.success(message, options({ ...more, on }));
  },

  // The operation failed. Takes the place of `started`, and stays.
  failed(on: Resource, message: string, more: Omit<NotifyOptions, "on"> = {}): void {
    toast.error(message, { ...options({ ...more, on }), ...STAYS });
  },

  // Take away what was said of a thing: it has gone, or the page that
  // shows it has been opened.
  dismiss(on: Resource): void {
    toast.dismiss(key(on));
  },
};
