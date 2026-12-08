import React, { forwardRef, useCallback, useEffect, useRef } from 'react'
import PropTypes from 'prop-types'

import './checkbox.styl'

// A NATIVE CHECKBOX WITH A DRAWN BOX, ported from league's checkbox. The input
// itself is the box (appearance none); the tick and the indeterminate dash are
// SVGs laid over it so their stroke takes a token and follows the theme.
// Checked fills with --rt-text and the mark is --rt-bg: no chromatic accent.
//
// `indeterminate` is a DOM property with no attribute, so it is set on the
// element after each render; the browser then exposes the box as mixed.
//
// With a `label`, the root is a <label> wrapping the box and the text, so the
// whole label toggles it. Without one, the box stands alone -- the shape a
// clickable row uses, where the row's own handler does the toggling and the
// box only shows the state. Such a box is given `checked` and no `onChange`,
// so it is made `readOnly` here unless the caller says otherwise: a click on
// it still bubbles to the row, and React does not warn about an uncontrolled
// switch.
//
// Every prop it does not name is spread onto the input.
const Checkbox = forwardRef(function Checkbox(
  {
    label,
    indeterminate = false,
    size = 'small',
    className,
    readOnly,
    ...input_props
  },
  ref
) {
  const input_el = useRef(null)

  const set_input_el = useCallback(
    (el) => {
      input_el.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref]
  )

  useEffect(() => {
    if (input_el.current) input_el.current.indeterminate = indeterminate
  }, [indeterminate])

  const read_only =
    readOnly ??
    (input_props.checked !== undefined && !input_props.onChange
      ? true
      : undefined)

  const box_class_names = ['rt-checkbox', `rt-checkbox--${size}`]
  if (!label && className) box_class_names.push(className)

  const box = (
    <span className={box_class_names.join(' ')}>
      <input
        type='checkbox'
        className='rt-checkbox__input'
        ref={set_input_el}
        readOnly={read_only}
        {...input_props}
      />
      <svg className='rt-checkbox__tick' viewBox='0 0 16 16' aria-hidden='true'>
        <path d='M3.5 8.5l3 3 6-6' />
      </svg>
      <svg className='rt-checkbox__dash' viewBox='0 0 16 16' aria-hidden='true'>
        <path d='M4 8h8' />
      </svg>
    </span>
  )

  if (!label) return box

  const class_names = ['rt-checkbox-label']
  if (className) class_names.push(className)

  return (
    <label className={class_names.join(' ')}>
      {box}
      <span className='rt-checkbox-label__text'>{label}</span>
    </label>
  )
})

Checkbox.propTypes = {
  label: PropTypes.node,
  indeterminate: PropTypes.bool,
  size: PropTypes.oneOf(['small', 'medium']),
  className: PropTypes.string,
  readOnly: PropTypes.bool,
  checked: PropTypes.bool,
  onChange: PropTypes.func
}

export default Checkbox
