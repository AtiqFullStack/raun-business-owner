import { create } from 'zustand';

export type ConfirmTone = 'danger' | 'primary' | 'info';

export type ConfirmOptions = {
  title: string;
  message?: string;
  /** Label of the main button, e.g. "Archive". */
  confirmLabel?: string;
  /** Label of the cancel button; `null` shows only the main button (a notice). */
  cancelLabel?: string | null;
  /** danger: red, for steps that remove or close something. */
  tone?: ConfirmTone;
};

type Request = ConfirmOptions & { id: number };

type ConfirmState = {
  request: Request | null;
  ask: (options: ConfirmOptions) => Promise<boolean>;
  answer: (yes: boolean) => void;
};

let resolve: ((yes: boolean) => void) | null = null;
let seq = 0;

export const useConfirm = create<ConfirmState>(set => ({
  request: null,
  ask: options =>
    new Promise<boolean>(done => {
      // A new question replaces one still open; the old one counts as cancelled.
      resolve?.(false);
      resolve = done;
      set({ request: { ...options, id: ++seq } });
    }),
  answer: yes => {
    const done = resolve;
    resolve = null;
    set({ request: null });
    done?.(yes);
  },
}));

/** Asks before a step; resolves true when the person taps the main button. Shown by <ConfirmDialog />. */
export const confirm = (options: ConfirmOptions) =>
  useConfirm.getState().ask(options);

/** Runs `onYes` only after the person confirms. */
export const confirmThen = (
  options: ConfirmOptions,
  onYes: () => unknown,
): void => {
  confirm(options).then(yes => {
    if (yes) onYes();
  });
};

/** A message with one button, in the same style as the confirm dialog. */
export const notice = (title: string, message?: string) =>
  confirm({ title, message, cancelLabel: null, tone: 'info' });
