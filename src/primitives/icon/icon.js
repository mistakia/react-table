import React from 'react'
import PropTypes from 'prop-types'

import glyphs from './glyphs.js'

import './icon.styl'

// Inline SVG rather than a sprite: a library cannot rely on a sprite sheet in
// the host's index.html (league's icons live there), and an inline glyph
// inherits currentColor from whatever text it sits beside.
export default function Icon({ name, small = false, className }) {
  const paths = glyphs[name]
  if (!paths) {
    // Rendering nothing keeps a typo from breaking the table in production;
    // outside production the error names the glyph so it is caught early.
    if (process.env.NODE_ENV !== 'production') {
      console.error(`Icon: unknown glyph name "${name}"`)
    }
    return null
  }

  const class_names = ['rt-icon']
  if (small) class_names.push('rt-icon--small')
  if (className) class_names.push(className)

  return (
    <svg
      viewBox='0 0 24 24'
      fill='currentColor'
      aria-hidden='true'
      focusable='false'
      className={class_names.join(' ')}>
      {paths.map((d, index) => (
        <path key={index} d={d} />
      ))}
    </svg>
  )
}

Icon.propTypes = {
  name: PropTypes.string.isRequired,
  small: PropTypes.bool,
  className: PropTypes.string
}

export const icon_names = Object.keys(glyphs)
