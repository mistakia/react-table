import React from 'react'
import PropTypes from 'prop-types'

import './range-slider.styl'

// A SLIDER ON NATIVE RANGE INPUTS, replacing MUI's Slider. A number `value`
// gives one thumb; a `[lo, hi]` pair gives two inputs overlaid on one rail,
// and the filled track between them. Native inputs bring keyboard stepping,
// focus and the slider role for free.
//
// THE CALLBACK IS MUI'S SHAPE, `onChange(event, value)`, with `value` in the
// shape it came in: a number for one thumb, a pair for two. A thumb dragged
// past the other stops at it, so a pair never comes back inverted.
//
// The overlaid inputs ignore the pointer everywhere but their thumbs (see the
// styl), so either thumb can be grabbed through the other input's rail.
const to_percent = (value, min, max) =>
  max === min ? 0 : ((value - min) / (max - min)) * 100

export default function RangeSlider({
  min = 0,
  max = 100,
  step = 1,
  value,
  onChange,
  disabled = false,
  thumb_labels = ['Minimum', 'Maximum'],
  'aria-label': aria_label,
  className
}) {
  const is_pair = Array.isArray(value)
  const [lo, hi] = is_pair ? value : [value, value]

  const class_names = ['rt-range-slider']
  if (is_pair) class_names.push('rt-range-slider--pair')
  if (disabled) class_names.push('rt-range-slider--disabled')
  if (className) class_names.push(className)

  const track_style = is_pair
    ? {
        left: `${to_percent(lo, min, max)}%`,
        width: `${to_percent(hi, min, max) - to_percent(lo, min, max)}%`
      }
    : undefined

  const handle_single = (event) => {
    if (onChange) onChange(event, Number(event.target.value))
  }

  const handle_lo = (event) => {
    const next_lo = Math.min(Number(event.target.value), hi)
    if (onChange) onChange(event, [next_lo, hi])
  }

  const handle_hi = (event) => {
    const next_hi = Math.max(Number(event.target.value), lo)
    if (onChange) onChange(event, [lo, next_hi])
  }

  const shared = { type: 'range', min, max, step, disabled }

  // Two thumbs parked together at the top of the range would leave the upper
  // input on top and immovable (it cannot go higher), so the lower thumb is
  // raised over it once it sits in the upper half.
  const lo_on_top = is_pair && to_percent(lo, min, max) > 50

  return (
    <div className={class_names.join(' ')}>
      <div className='rt-range-slider__rail' aria-hidden='true' />
      {is_pair && (
        <div
          className='rt-range-slider__track'
          aria-hidden='true'
          style={track_style}
        />
      )}
      {is_pair ? (
        <>
          <input
            {...shared}
            className={
              lo_on_top
                ? 'rt-range-slider__input rt-range-slider__input--raised'
                : 'rt-range-slider__input'
            }
            value={lo}
            onChange={handle_lo}
            aria-label={thumb_labels[0]}
          />
          <input
            {...shared}
            className='rt-range-slider__input'
            value={hi}
            onChange={handle_hi}
            aria-label={thumb_labels[1]}
          />
        </>
      ) : (
        <input
          {...shared}
          className='rt-range-slider__input'
          value={value ?? min}
          onChange={handle_single}
          aria-label={aria_label}
        />
      )}
    </div>
  )
}

RangeSlider.propTypes = {
  min: PropTypes.number,
  max: PropTypes.number,
  step: PropTypes.number,
  value: PropTypes.oneOfType([
    PropTypes.number,
    PropTypes.arrayOf(PropTypes.number)
  ]),
  onChange: PropTypes.func,
  disabled: PropTypes.bool,
  thumb_labels: PropTypes.arrayOf(PropTypes.string),
  'aria-label': PropTypes.string,
  className: PropTypes.string
}
