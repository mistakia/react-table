import React, { forwardRef } from 'react'
import PropTypes from 'prop-types'

import './switch.styl'

// AN ON/OFF SWITCH, ported from league's switch-control: a native checkbox
// carrying `role='switch'`, transparent over a track this component draws, so
// a click anywhere on the switch lands on the real control and the track reads
// its state from the sibling selector. On fills with --rt-text and the thumb
// is --rt-bg: no chromatic accent.
//
// With a `label`, the root is a <label> and the whole label toggles it;
// `label_placement='top'` stacks the label over the track. Without one the
// root is a <span>, for a caller whose own <label> already wraps it -- a label
// may not nest inside another.
//
// Every prop it does not name is spread onto the input.
const Switch = forwardRef(function Switch(
  { label, label_placement = 'end', size = 'small', className, ...input_props },
  ref
) {
  const class_names = ['rt-switch', `rt-switch--${size}`]
  if (label) class_names.push(`rt-switch--label-${label_placement}`)
  if (className) class_names.push(className)

  const Root = label ? 'label' : 'span'

  return (
    <Root className={class_names.join(' ')}>
      <span className='rt-switch__box'>
        <input
          type='checkbox'
          role='switch'
          className='rt-switch__input'
          ref={ref}
          {...input_props}
        />
        <span className='rt-switch__track' aria-hidden='true'>
          <span className='rt-switch__thumb' />
        </span>
      </span>
      {label && <span className='rt-switch__label'>{label}</span>}
    </Root>
  )
})

Switch.propTypes = {
  label: PropTypes.node,
  label_placement: PropTypes.oneOf(['end', 'top']),
  size: PropTypes.oneOf(['small', 'medium']),
  className: PropTypes.string
}

export default Switch
