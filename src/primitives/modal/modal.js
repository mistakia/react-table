import React from 'react'
import { createPortal } from 'react-dom'
import PropTypes from 'prop-types'

import useDialogChrome from './use-dialog-chrome.js'

import './modal.styl'

// THE LIB'S DIALOG. Ported from league's modal (app/views/components/modal),
// minus its title-and-actions signature: the view modal and the chart
// settings modal each draw a header of their own, so the caller owns the
// panel's content and names it through `aria-label` or `aria-labelledby`.
//
// The focus restore, the scroll lock and the Escape/Tab handling are not here
// but in `useDialogChrome`, exported beside this for an overlay whose shape
// cannot reuse this component's.
//
// It portals to document.body. The layering tokens are only meaningful for a
// node that is not trapped in some ancestor's stacking context, and
// `transform`, `filter`, `opacity < 1`, `will-change` and `contain` all make
// one — silently, and undetectably from any static sweep. Portaling is what
// makes var(--rt-z-modal) mean what it says.

export default function Modal({
  open,
  on_close,
  className,
  children,
  'aria-label': aria_label,
  'aria-labelledby': aria_labelledby
}) {
  const { panel_ref, handle_key_down } = useDialogChrome({ open, on_close })

  if (!open) return null

  const class_names = ['rt-modal']
  if (className) class_names.push(className)

  return createPortal(
    <div className={class_names.join(' ')}>
      {/* The scrim is a sibling of the panel rather than its parent, so a
          click on the panel cannot reach it and no stopPropagation is needed
          to keep the dialog from closing when its own content is clicked. */}
      <div className='rt-modal__scrim' onClick={on_close} aria-hidden='true' />
      <div
        ref={panel_ref}
        className='rt-modal__panel'
        role='dialog'
        aria-modal='true'
        aria-label={aria_label}
        aria-labelledby={aria_labelledby}
        tabIndex={-1}
        onKeyDown={handle_key_down}>
        {children}
      </div>
    </div>,
    document.body
  )
}

Modal.propTypes = {
  open: PropTypes.bool,
  on_close: PropTypes.func.isRequired,
  className: PropTypes.string,
  children: PropTypes.node,
  'aria-label': PropTypes.string,
  'aria-labelledby': PropTypes.string
}
