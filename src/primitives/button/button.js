import React, { forwardRef } from 'react'
import PropTypes from 'prop-types'

import '../../styles/button.styl'
import './button.styl'

// THE LIB'S BUTTON: a native <button type='button'> on the shared treatments in
// src/styles/button.styl. `type` is fixed to 'button' unless the caller says
// otherwise, because a bare <button> inside a consumer's <form> submits it.
//
// The variant picks one of the three STYLE.md § Buttons patterns. None carries
// a chromatic fill. The ref is forwarded to the element, since a popper is
// anchored on the button that opens it.
//
// Every prop it does not name is spread onto the button.

const VARIANT_CLASS = {
  ghost: null,
  subtle: 'rt-button--subtle',
  primary: 'rt-button--primary'
}

const Button = forwardRef(function Button(
  {
    variant = 'ghost',
    size = 'medium',
    full_width = false,
    type = 'button',
    className,
    children,
    ...button_props
  },
  ref
) {
  const class_names = ['rt-button']
  if (VARIANT_CLASS[variant]) class_names.push(VARIANT_CLASS[variant])
  if (size === 'small') class_names.push('rt-button--small')
  if (full_width) class_names.push('rt-button--full-width')
  if (className) class_names.push(className)

  return (
    <button
      type={type}
      ref={ref}
      className={class_names.join(' ')}
      {...button_props}>
      {children}
    </button>
  )
})

Button.propTypes = {
  variant: PropTypes.oneOf(['ghost', 'subtle', 'primary']),
  size: PropTypes.oneOf(['small', 'medium']),
  full_width: PropTypes.bool,
  type: PropTypes.oneOf(['button', 'submit', 'reset']),
  className: PropTypes.string,
  children: PropTypes.node
}

export default Button
