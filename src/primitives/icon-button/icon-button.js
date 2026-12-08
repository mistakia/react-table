import React, { forwardRef } from 'react'
import PropTypes from 'prop-types'

import './icon-button.styl'

// A BUTTON WHOSE ONLY CONTENT IS A GLYPH. A glyph says nothing to a screen
// reader, so `aria-label` is required rather than optional: it is the button's
// whole accessible name.
//
// The child is any node (an <Icon>, a unicode glyph, an inline SVG). Ghost
// treatment, as the toolbar buttons: invisible at rest, border and wash on
// hover. The ref is forwarded to the element so a popper can anchor on it.
//
// Every prop it does not name is spread onto the button.
const IconButton = forwardRef(function IconButton(
  {
    'aria-label': aria_label,
    size = 'small',
    type = 'button',
    className,
    children,
    ...button_props
  },
  ref
) {
  const class_names = ['rt-icon-button', `rt-icon-button--${size}`]
  if (className) class_names.push(className)

  return (
    <button
      type={type}
      ref={ref}
      aria-label={aria_label}
      className={class_names.join(' ')}
      {...button_props}>
      {children}
    </button>
  )
})

IconButton.propTypes = {
  'aria-label': PropTypes.string.isRequired,
  size: PropTypes.oneOf(['small', 'medium']),
  type: PropTypes.oneOf(['button', 'submit', 'reset']),
  className: PropTypes.string,
  children: PropTypes.node
}

export default IconButton
