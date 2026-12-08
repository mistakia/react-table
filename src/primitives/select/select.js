import React, { useId } from 'react'
import PropTypes from 'prop-types'

import './select.styl'

// THE LIB'S CLOSED-LIST PICKER, ported from league's select-field: a native
// <select> replacing MUI's FormControl, InputLabel, Select and MenuItem stack.
//
// OPTIONS ARE DATA, AND THE VALUE COMES BACK TYPED. A native select only holds
// strings, while MUI's Select handed back whatever the MenuItem was given --
// and a number compared with `===` by its handler breaks on a string. So the
// caller passes `options` and gets the option's own value in `on_change`, never
// `event.target.value`. The string on the element is the option's index, which
// is all the DOM needs.
//
// NATIVE, so a phone gets its own picker wheel and nothing here has to rebuild
// keyboard selection, typeahead or the listbox roles.
//
// Every prop it does not name (`aria-label`, `name`, ...) is spread onto the
// select.
export default function Select({
  label,
  value,
  options,
  on_change,
  helper_text,
  error = false,
  disabled = false,
  size = 'small',
  full_width = false,
  className,
  id,
  ...select_props
}) {
  const generated_id = useId()
  const select_id = id || generated_id
  const help_id = `${select_id}-help`
  const selected_index = options.findIndex((option) => option.value === value)

  const class_names = ['rt-select', `rt-select--${size}`]
  if (full_width) class_names.push('rt-select--full-width')
  if (error) class_names.push('rt-select--error')
  if (className) class_names.push(className)

  const handle_change = (event) => {
    const option = options[Number(event.target.value)]
    if (option) on_change(option.value)
  }

  return (
    <div className={class_names.join(' ')}>
      {label && (
        <label className='rt-select__label' htmlFor={select_id}>
          {label}
        </label>
      )}
      <select
        {...select_props}
        id={select_id}
        className='rt-select__select'
        value={selected_index === -1 ? '' : String(selected_index)}
        onChange={handle_change}
        disabled={disabled}
        aria-invalid={error || undefined}
        aria-describedby={helper_text ? help_id : undefined}>
        {/* MUI showed an empty box for a value with no option. A native
            select cannot, so a hidden blank option stands in for it. */}
        {selected_index === -1 && <option value='' disabled hidden />}
        {options.map((option, index) => (
          <option key={index} value={String(index)} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {helper_text && (
        <div className='rt-select__help' id={help_id}>
          {helper_text}
        </div>
      )}
    </div>
  )
}

Select.propTypes = {
  label: PropTypes.node,
  value: PropTypes.any,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.any,
      label: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      disabled: PropTypes.bool
    })
  ).isRequired,
  on_change: PropTypes.func.isRequired,
  helper_text: PropTypes.node,
  error: PropTypes.bool,
  disabled: PropTypes.bool,
  size: PropTypes.oneOf(['small', 'medium']),
  full_width: PropTypes.bool,
  className: PropTypes.string,
  id: PropTypes.string
}
