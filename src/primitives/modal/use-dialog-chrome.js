import { useCallback, useEffect, useRef } from 'react'

// THE THREE THINGS EVERY OVERLAY OWES THE READER, and none of them are about
// what the overlay looks like — which is why they live apart from the modal's
// markup. Ported from league's useDialogChrome (app/core/utils). Focus goes in
// and comes back, the page behind does not scroll, and Escape and Tab behave.
// A second overlay whose SHAPE is different still owes exactly these three,
// and restating them is how one of them goes quietly missing.
//
// The caller owns the markup and the paint. This owns nothing visible.

const focusable_selector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',')

/**
 * @param {{ open: boolean, on_close: (event: object) => void }} params
 * @returns {{ panel_ref: object, handle_key_down: (event: object) => void }}
 *   Spread onto the element carrying `role="dialog"`: the ref makes it the
 *   focus root, the handler makes Escape and Tab work inside it.
 */
export default function useDialogChrome({ open, on_close }) {
  const panel_ref = useRef(null)
  const opener_ref = useRef(null)
  const on_close_ref = useRef(on_close)
  on_close_ref.current = on_close

  // Focus moves into the overlay on open and back to whatever opened it on
  // close. Without the restore, dismissing one drops focus to the top of the
  // document and a keyboard user loses their place in the page.
  useEffect(() => {
    if (!open) return undefined

    opener_ref.current = document.activeElement
    panel_ref.current?.focus()

    return () => {
      const opener = opener_ref.current
      if (opener && typeof opener.focus === 'function') opener.focus()
    }
  }, [open])

  // The page behind must not scroll while an overlay is over it. The previous
  // value is restored rather than cleared, so this cannot strand the body with
  // an overflow it did not have.
  useEffect(() => {
    if (!open) return undefined

    const previous_overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previous_overflow
    }
  }, [open])

  const handle_key_down = useCallback((event) => {
    const panel = panel_ref.current
    // A synthetic key event bubbles along the REACT tree, so a popper or a
    // combobox listbox portaled from inside the dialog delivers its keys here
    // too. Those surfaces own their own Escape — the one that closes a menu
    // must not also close the dialog under it — so a key from a node outside
    // the panel's DOM is theirs, not ours.
    if (!panel || !panel.contains(event.target)) return

    if (event.key === 'Escape') {
      event.stopPropagation()
      if (on_close_ref.current) on_close_ref.current(event)
      return
    }

    if (event.key !== 'Tab') return

    const focusable = panel.querySelectorAll(focusable_selector)
    if (!focusable.length) {
      event.preventDefault()
      return
    }

    const first = focusable[0]
    const last = focusable[focusable.length - 1]

    // Tab out of either end wraps to the other. The panel itself is
    // focusable, so `document.activeElement` can be the panel rather than a
    // control — in which case forward Tab should land on the first control
    // and the browser's default already does that, while Shift+Tab from the
    // panel would leave the dialog and so wraps to the last.
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }, [])

  return { panel_ref, handle_key_down }
}
