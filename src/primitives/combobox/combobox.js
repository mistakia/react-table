import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'

import Popper from '../popper/index.js'

import './combobox.styl'

// A TEXT INPUT THAT FILTERS A LIST, single or `multiple`, after the WAI-ARIA
// combobox pattern with a listbox popup. It replaces MUI's Autocomplete at the
// two places the lib used it — a column picker over a long list, and the row
// axes as chips — and keeps that component's callback shape, so `onChange`
// receives `(event, value)` and a call site moves by renaming its props.
//
// FOCUS NEVER LEAVES THE INPUT. The highlighted option is named to assistive
// tech through `aria-activedescendant` rather than by moving focus onto it,
// which is what lets the reader keep typing to narrow the list while the
// arrows walk it. An option is chosen on click, but its mousedown is
// cancelled, so the input does not blur (and close the list) under the press.
//
// THE LISTBOX IS A POPPER, anchored to the whole field rather than to the
// input, so the list lines up with the chips' left edge and is at least the
// field's width. `fit_height` holds it inside the viewport on whichever side
// has more room. The field is the popper's `ignore_el`, so a click into the
// input or on a chip is not an outside click.

const default_get_option_label = (option) =>
  option === null || option === undefined ? '' : String(option)
const default_is_option_equal = (option, value) => option === value
const never_disabled = () => false

export default function Combobox({
  options = [],
  value,
  onChange,
  multiple = false,
  get_option_label = default_get_option_label,
  get_option_disabled = never_disabled,
  is_option_equal = default_is_option_equal,
  keep_open_on_select = false,
  open_on_focus = false,
  placeholder,
  label,
  render_option,
  disabled = false,
  className
}) {
  const base_id = useId()
  const input_id = `${base_id}-input`
  const label_id = `${base_id}-label`
  const listbox_id = `${base_id}-listbox`
  const option_id = (index) => `${base_id}-option-${index}`

  const [open, set_open] = useState(false)
  // null while the reader is not typing: the input then shows the selection
  // (single) or nothing (multiple), and the list is unfiltered.
  const [query, set_query] = useState(null)
  const [active_index, set_active_index] = useState(-1)
  const [field_el, set_field_el] = useState(null)
  const input_ref = useRef(null)
  const listbox_ref = useRef(null)

  const selected_values = multiple
    ? Array.isArray(value)
      ? value
      : []
    : value === null || value === undefined
      ? []
      : [value]

  const is_selected = (option) =>
    selected_values.some((selected) => is_option_equal(option, selected))

  const filtered = useMemo(() => {
    if (!query) return options
    const needle = query.toLowerCase()
    return options.filter((option) =>
      get_option_label(option).toLowerCase().includes(needle)
    )
  }, [options, query, get_option_label])

  const is_enabled_index = (index) =>
    index >= 0 &&
    index < filtered.length &&
    !get_option_disabled(filtered[index])

  const enabled_indexes = () =>
    filtered.reduce((acc, option, index) => {
      if (!get_option_disabled(option)) acc.push(index)
      return acc
    }, [])

  // The highlight opens on the selection when there is one, else the first
  // option that can be chosen.
  const initial_active_index = () => {
    const enabled = enabled_indexes()
    const selected = enabled.find((index) => is_selected(filtered[index]))
    if (selected !== undefined) return selected
    return enabled.length ? enabled[0] : -1
  }

  const open_list = () => {
    if (open || disabled) return
    set_open(true)
    set_active_index(initial_active_index())
  }

  const close_list = () => {
    set_open(false)
    set_query(null)
    set_active_index(-1)
  }

  // A filter that narrows the list moves the highlight onto its first
  // choosable option, so Enter after typing takes what the reader sees first.
  useEffect(() => {
    if (query === null) return
    const enabled = enabled_indexes()
    set_active_index(enabled.length ? enabled[0] : -1)
  }, [query, filtered])

  useEffect(() => {
    if (!open || active_index < 0 || !listbox_ref.current) return
    const el =
      listbox_ref.current.querySelectorAll('[role="option"]')[active_index]
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
  }, [open, active_index])

  const select_option = (event, option) => {
    if (get_option_disabled(option)) return
    if (multiple) {
      const next = is_selected(option)
        ? selected_values.filter(
            (selected) => !is_option_equal(option, selected)
          )
        : [...selected_values, option]
      if (onChange) onChange(event, next)
      set_query(null)
    } else if (onChange) {
      onChange(event, option)
    }
    if (keep_open_on_select) {
      set_query(null)
      return
    }
    close_list()
  }

  const remove_value = (event, option) => {
    if (!onChange) return
    onChange(
      event,
      selected_values.filter((selected) => !is_option_equal(option, selected))
    )
  }

  const move_active = (step) => {
    const enabled = enabled_indexes()
    if (!enabled.length) return
    const position = enabled.indexOf(active_index)
    let next
    if (position < 0) next = step > 0 ? enabled[0] : enabled[enabled.length - 1]
    else next = enabled[(position + step + enabled.length) % enabled.length]
    set_active_index(next)
  }

  const handle_key_down = (event) => {
    if (disabled) return
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault()
        if (!open) {
          open_list()
          return
        }
        move_active(event.key === 'ArrowDown' ? 1 : -1)
        return
      }
      case 'Home':
      case 'End': {
        if (!open) return
        const enabled = enabled_indexes()
        if (!enabled.length) return
        event.preventDefault()
        set_active_index(
          event.key === 'Home' ? enabled[0] : enabled[enabled.length - 1]
        )
        return
      }
      case 'Enter': {
        if (!open) return
        event.preventDefault()
        if (is_enabled_index(active_index))
          select_option(event, filtered[active_index])
        return
      }
      case 'Escape': {
        if (!open) return
        // Stopped here so that only the list closes: a dialog or a popper
        // this combobox sits in would otherwise close on the same press.
        event.preventDefault()
        event.stopPropagation()
        close_list()
        return
      }
      case 'Backspace': {
        if (!multiple || (query && query.length) || !selected_values.length)
          return
        remove_value(event, selected_values[selected_values.length - 1])
        break
      }
      default:
    }
  }

  const handle_input_change = (event) => {
    set_query(event.target.value)
    if (!open && !disabled) set_open(true)
  }

  const input_value =
    query !== null
      ? query
      : multiple || !selected_values.length
        ? ''
        : get_option_label(selected_values[0])

  const class_names = ['rt-combobox']
  if (multiple) class_names.push('rt-combobox--multiple')
  if (open) class_names.push('rt-combobox--open')
  if (disabled) class_names.push('rt-combobox--disabled')
  if (className) class_names.push(className)

  const active_descendant =
    open && is_enabled_index(active_index) ? option_id(active_index) : undefined

  return (
    <div className={class_names.join(' ')}>
      {label && (
        <label id={label_id} className='rt-combobox__label' htmlFor={input_id}>
          {label}
        </label>
      )}
      <div
        ref={set_field_el}
        className='rt-combobox__field'
        onMouseDown={(event) => {
          // A press on the field's padding or a chip puts the caret in the
          // input, as a click on a native text field would.
          if (event.target !== input_ref.current) {
            event.preventDefault()
            input_ref.current?.focus()
          }
        }}>
        {multiple &&
          selected_values.map((option, index) => {
            const option_label = get_option_label(option)
            return (
              <span
                key={`${option_label}-${index}`}
                className='rt-combobox__chip'>
                <span className='rt-combobox__chip-label'>{option_label}</span>
                {!disabled && (
                  <button
                    type='button'
                    tabIndex={-1}
                    className='rt-combobox__chip-remove'
                    aria-label={`Remove ${option_label}`}
                    onClick={(event) => remove_value(event, option)}>
                    ×
                  </button>
                )}
              </span>
            )
          })}
        <input
          ref={input_ref}
          id={input_id}
          className='rt-combobox__input'
          type='text'
          role='combobox'
          autoComplete='off'
          aria-autocomplete='list'
          aria-expanded={open}
          aria-controls={listbox_id}
          aria-activedescendant={active_descendant}
          placeholder={
            multiple && selected_values.length ? undefined : placeholder
          }
          disabled={disabled}
          value={input_value}
          onChange={handle_input_change}
          onKeyDown={handle_key_down}
          onFocus={() => {
            if (open_on_focus) open_list()
          }}
          onClick={() => open_list()}
          onBlur={() => close_list()}
        />
      </div>
      <Popper
        open={open}
        anchor_el={field_el}
        on_close={close_list}
        fit_height
        className='rt-combobox__popper'>
        <ul
          ref={listbox_ref}
          id={listbox_id}
          role='listbox'
          aria-multiselectable={multiple || undefined}
          aria-labelledby={label ? label_id : undefined}
          className='rt-combobox__listbox'
          style={field_el ? { minWidth: field_el.offsetWidth } : undefined}
          // Keeps focus in the input under a press anywhere in the list, its
          // scrollbar included.
          onMouseDown={(event) => event.preventDefault()}>
          {filtered.length === 0 && (
            <li className='rt-combobox__empty' role='presentation'>
              No options
            </li>
          )}
          {filtered.map((option, index) => {
            const option_disabled = Boolean(get_option_disabled(option))
            const selected = is_selected(option)
            const active = index === active_index
            const option_class_names = ['rt-combobox__option']
            if (active) option_class_names.push('rt-combobox__option--active')
            return (
              <li
                key={option_id(index)}
                id={option_id(index)}
                role='option'
                aria-selected={selected}
                aria-disabled={option_disabled || undefined}
                className={option_class_names.join(' ')}
                onMouseMove={() => {
                  if (!option_disabled && !active) set_active_index(index)
                }}
                onClick={(event) => select_option(event, option)}>
                {render_option
                  ? render_option(option, {
                      selected,
                      disabled: option_disabled,
                      active
                    })
                  : get_option_label(option)}
              </li>
            )
          })}
        </ul>
      </Popper>
    </div>
  )
}

Combobox.propTypes = {
  options: PropTypes.array,
  value: PropTypes.any,
  onChange: PropTypes.func,
  multiple: PropTypes.bool,
  get_option_label: PropTypes.func,
  get_option_disabled: PropTypes.func,
  is_option_equal: PropTypes.func,
  keep_open_on_select: PropTypes.bool,
  open_on_focus: PropTypes.bool,
  placeholder: PropTypes.string,
  label: PropTypes.node,
  render_option: PropTypes.func,
  disabled: PropTypes.bool,
  className: PropTypes.string
}
