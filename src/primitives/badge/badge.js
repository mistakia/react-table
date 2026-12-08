import React from 'react'
import PropTypes from 'prop-types'

import './badge.styl'

// A COUNT PINNED TO THE CORNER OF ITS CHILD, replacing MUI's Badge. The child
// is wrapped in a positioned span and the count sits over its top-right corner.
// Without a child the count renders inline on its own, which is how a list row
// shows how many entries sit under it.
//
// NOTHING TO COUNT SHOWS NOTHING: a count of 0, null, undefined or '' hides
// the badge, as MUI's did by default, so a caller passes the raw length and
// never guards it. Above `max` the count reads `max+`.
//
// Neutral fill (--rt-text with --rt-bg ink), not MUI's primary blue: the lib
// carries no chromatic accent.
export default function Badge({
  badge_content,
  max = 99,
  className,
  children
}) {
  const is_invisible =
    badge_content === 0 ||
    badge_content === null ||
    badge_content === undefined ||
    badge_content === '' ||
    badge_content === false

  const display_content =
    typeof badge_content === 'number' && badge_content > max
      ? `${max}+`
      : badge_content

  const content = is_invisible ? null : (
    <span className='rt-badge__content'>{display_content}</span>
  )

  const class_names = ['rt-badge']
  if (children === undefined || children === null)
    class_names.push('rt-badge--standalone')
  if (className) class_names.push(className)

  return (
    <span className={class_names.join(' ')}>
      {children}
      {content}
    </span>
  )
}

Badge.propTypes = {
  badge_content: PropTypes.node,
  max: PropTypes.number,
  className: PropTypes.string,
  children: PropTypes.node
}
