import React, { forwardRef, useId, useLayoutEffect, useRef } from 'react'
import PropTypes from 'prop-types'

import './text-field.styl'

// THE LIB'S TEXT FIELD, ported from league's text-field. It replaces MUI's
// outlined TextField, and the shape is MUI's minus the floating label: the
// label sits OVER the box as a micro-caption, because a label animating into
// the border is Material motion nothing else in this lib has.
//
// IT OWNS THE WIRING, which is why it is a component and not a class name: the
// label's `htmlFor`, the help line's `aria-describedby`, and `aria-invalid` on
// error all point at ids generated here.
//
// THE BOX IS A WRAPPER, NOT THE INPUT, so an adornment sits inside the border
// beside the text -- a search glyph, a clear button, a unit. The box draws
// focus through `:focus-within` for exactly this case, as a neutral border
// (STYLE.md § Inputs: no chromatic ring).
//
// A MULTILINE FIELD GROWS WITH ITS TEXT, from `min_rows` up, as MUI's did: text
// written into a fixed box scrolls out of sight as it is typed. The height is
// measured after each change of value.
//
// Every prop it does not name is spread onto the input or textarea, so
// `maxLength`, `autoComplete`, `placeholder` and `aria-label` go where MUI's
// `inputProps` used to send them. `type='number'` still hands back a string in
// `event.target.value`, as a native input does -- the caller parses it. The
// forwarded ref is the ROOT, which is what MUI's was and what a popper anchors
// on; `input_ref` reaches the element itself.

const TextField = forwardRef(function TextField(
  {
    label,
    helper_text,
    error = false,
    disabled = false,
    multiline = false,
    min_rows = 3,
    start_adornment,
    end_adornment,
    full_width = false,
    size = 'small',
    type = 'text',
    className,
    input_ref,
    id,
    ...input_props
  },
  ref
) {
  const generated_id = useId()
  const input_id = id || generated_id
  const help_id = `${input_id}-help`
  const textarea_el = useRef(null)

  useLayoutEffect(() => {
    const el = textarea_el.current
    if (!multiline || !el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [multiline, input_props.value])

  const set_input_el = (el) => {
    textarea_el.current = el
    if (typeof input_ref === 'function') input_ref(el)
    else if (input_ref) input_ref.current = el
  }

  const class_names = ['rt-text-field', `rt-text-field--${size}`]
  if (full_width) class_names.push('rt-text-field--full-width')
  if (error) class_names.push('rt-text-field--error')
  if (disabled) class_names.push('rt-text-field--disabled')
  if (className) class_names.push(className)

  const control_props = {
    ...input_props,
    id: input_id,
    ref: set_input_el,
    disabled,
    className: 'rt-text-field__input',
    'aria-invalid': error || undefined,
    'aria-describedby': helper_text ? help_id : undefined
  }

  return (
    <div className={class_names.join(' ')} ref={ref}>
      {label && (
        <label className='rt-text-field__label' htmlFor={input_id}>
          {label}
        </label>
      )}
      <div className='rt-text-field__box'>
        {start_adornment && (
          <span className='rt-text-field__adornment'>{start_adornment}</span>
        )}
        {multiline ? (
          <textarea rows={min_rows} {...control_props} />
        ) : (
          <input type={type} {...control_props} />
        )}
        {end_adornment && (
          <span className='rt-text-field__adornment'>{end_adornment}</span>
        )}
      </div>
      {helper_text && (
        <div className='rt-text-field__help' id={help_id}>
          {helper_text}
        </div>
      )}
    </div>
  )
})

TextField.propTypes = {
  label: PropTypes.node,
  helper_text: PropTypes.node,
  error: PropTypes.bool,
  disabled: PropTypes.bool,
  multiline: PropTypes.bool,
  min_rows: PropTypes.number,
  start_adornment: PropTypes.node,
  end_adornment: PropTypes.node,
  full_width: PropTypes.bool,
  size: PropTypes.oneOf(['small', 'medium']),
  type: PropTypes.string,
  className: PropTypes.string,
  input_ref: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  id: PropTypes.string
}

export default TextField
