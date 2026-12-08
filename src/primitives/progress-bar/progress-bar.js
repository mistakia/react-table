import React from 'react'
import PropTypes from 'prop-types'

import './progress-bar.styl'

// A THIN PROGRESS LINE, replacing MUI's LinearProgress. Without a `value` it
// is indeterminate: a segment sweeps the rail and no aria-valuenow is set,
// which is how assistive tech tells "busy" from "40% done". With a value
// (0..100) the bar fills to it.
//
// `label` names the bar for a screen reader; the table's loading row passes
// what is loading.
export default function ProgressBar({ value, label, className }) {
  const is_indeterminate = value === undefined || value === null
  const clamped = is_indeterminate ? null : Math.min(100, Math.max(0, value))

  const class_names = ['rt-progress-bar']
  if (is_indeterminate) class_names.push('rt-progress-bar--indeterminate')
  if (className) class_names.push(className)

  return (
    <div
      className={class_names.join(' ')}
      role='progressbar'
      aria-label={label}
      aria-valuemin={is_indeterminate ? undefined : 0}
      aria-valuemax={is_indeterminate ? undefined : 100}
      aria-valuenow={is_indeterminate ? undefined : clamped}>
      <div
        className='rt-progress-bar__bar'
        style={is_indeterminate ? undefined : { width: `${clamped}%` }}
      />
    </div>
  )
}

ProgressBar.propTypes = {
  value: PropTypes.number,
  label: PropTypes.string,
  className: PropTypes.string
}
