import React, { forwardRef } from 'react'
import PropTypes from 'prop-types'

import TextField from '../text-field/text-field.js'
import './date-field.styl'

// A DATE ON A NATIVE <input type='date'>, replacing MUI's DatePicker and its
// dayjs adapter. The browser draws the calendar, so nothing floats above the
// lib's layers -- the DatePicker's popup portaled at MUI's modal rung and had
// to be pinned back onto --rt-z-popper by hand.
//
// THE VALUE IS THE WIRE FORMAT: 'YYYY-MM-DD' or null, which is what the date
// param already stores, so a caller no longer round-trips through dayjs.
// `onChange` receives that string, or null when the field is cleared.
//
// `disable_future` replaces `datepicker_props: { disableFuture: true }`: it caps
// `max` at today's LOCAL date (an input's date has no zone, and UTC would let
// tomorrow through for an evening reader west of Greenwich). An explicit `max`
// earlier than today still wins.
//
// It is a TextField underneath, so label, helper text, error and the box come
// from there; every prop it does not name is spread onto the input.
export const today_local_date = (now = new Date()) => {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const DateField = forwardRef(function DateField(
  { value, onChange, disable_future = false, min, max, className, ...props },
  ref
) {
  let effective_max = max
  if (disable_future) {
    const today = today_local_date()
    // ISO dates compare correctly as strings.
    effective_max = max && max < today ? max : today
  }

  const class_names = ['rt-date-field']
  if (className) class_names.push(className)

  return (
    <TextField
      {...props}
      ref={ref}
      type='date'
      className={class_names.join(' ')}
      value={value ?? ''}
      min={min}
      max={effective_max}
      onChange={(event) => {
        if (onChange) onChange(event.target.value || null)
      }}
    />
  )
})

DateField.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func,
  disable_future: PropTypes.bool,
  min: PropTypes.string,
  max: PropTypes.string,
  className: PropTypes.string
}

export default DateField
