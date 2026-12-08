import React from 'react'
import PropTypes from 'prop-types'

import './alert.styl'

// A NOTICE SET APART BY A SEVERITY WASH, ported from league's alert. The wash
// carries the severity and the text stays in --rt-text. No glyph: the fill
// says what MUI's glyph said.
//
// `filled` is a solid severity colour with --rt-on-fill type, for a notice that
// floats over the page rather than sitting in it.
//
// THE ROLE FOLLOWS THE SEVERITY. An error or warning interrupts a screen
// reader (`alert`); info and success wait their turn (`status`). MUI set
// `alert` on every severity, so a panel opening on an info notice read it over
// whatever the reader was doing. A caller may pass `role` itself.
export default function Alert({
  severity = 'info',
  variant = 'standard',
  title,
  action,
  className,
  role,
  children
}) {
  const class_names = ['rt-alert', `rt-alert--${severity}`]
  if (variant === 'filled') class_names.push('rt-alert--filled')
  if (className) class_names.push(className)

  const default_role =
    severity === 'error' || severity === 'warning' ? 'alert' : 'status'

  return (
    <div className={class_names.join(' ')} role={role || default_role}>
      <div className='rt-alert__message'>
        {title && <div className='rt-alert__title'>{title}</div>}
        {children}
      </div>
      {action && <div className='rt-alert__action'>{action}</div>}
    </div>
  )
}

Alert.propTypes = {
  severity: PropTypes.oneOf(['error', 'warning', 'info', 'success']),
  variant: PropTypes.oneOf(['standard', 'filled']),
  title: PropTypes.node,
  action: PropTypes.node,
  className: PropTypes.string,
  role: PropTypes.string,
  children: PropTypes.node
}
