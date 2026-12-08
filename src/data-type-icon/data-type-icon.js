import React from 'react'
import PropTypes from 'prop-types'

import Icon from '../primitives/icon/index.js'

import { TABLE_DATA_TYPES } from '#src/constants.mjs'

export default function DataTypeIcon({ data_type }) {
  switch (data_type) {
    case TABLE_DATA_TYPES.NUMBER:
      return <Icon name='numbers' />
    case TABLE_DATA_TYPES.TEXT:
      return <Icon name='short-text' />
    case TABLE_DATA_TYPES.BOOLEAN:
      return <Icon name='check-box' />
    case TABLE_DATA_TYPES.JSON:
      return <Icon name='data-object' />
    case TABLE_DATA_TYPES.DATE:
      return <Icon name='calendar-month' />
    case TABLE_DATA_TYPES.BINARY_UUID:
      return <Icon name='fingerprint' />
    case TABLE_DATA_TYPES.SELECT:
      return <Icon name='arrow-drop-down-circle' />
    case TABLE_DATA_TYPES.DURATION:
      return <Icon name='timer-outlined' />
    default:
      return null
  }
}

DataTypeIcon.propTypes = {
  data_type: PropTypes.number
}
