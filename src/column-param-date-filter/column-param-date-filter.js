import React, { useState } from 'react'
import PropTypes from 'prop-types'

import Button from '../primitives/button/index.js'
import DateField from '../primitives/date-field/index.js'
import FilterBase from '#src/filter-base'
import { format_column_params } from '#src/utils/format-column-params.js'

export default function ColumnParamDateFilter({
  column_param_name,
  column_param_definition,
  selected_param_values,
  handle_change = () => {},
  mixed_state = false
}) {
  const label = column_param_definition?.label || column_param_name
  // `disable_future` caps the field at the local date today. It replaced
  // `datepicker_props`, which spread MUI DatePicker props through.
  const disable_future = Boolean(column_param_definition?.disable_future)
  const default_label = column_param_definition?.default_label || ''
  // The stored 'YYYY-MM-DD' string, or null: the field takes and returns it.
  const [value, set_value] = useState(
    selected_param_values || column_param_definition.default_value || null
  )
  const [trigger_close, set_trigger_close] = useState(null)

  const handle_set = () => {
    handle_change(value)
  }

  const handle_reset = () => {
    set_value(column_param_definition.default_value || null)
    handle_change(undefined)
  }

  const handle_date_change = (new_value) => {
    set_value(new_value)
  }

  const is_changed = value !== selected_param_values
  const is_default = value === column_param_definition.default_value

  const body = (
    <div className='column-param-date-filter'>
      <div className='column-param-filter-header'>
        <div>{label}</div>
        <div
          className='controls-button'
          onClick={() => set_trigger_close(!trigger_close)}>
          Close
        </div>
      </div>
      <div className='column-param-filter-body'>
        <DateField
          value={value}
          onChange={handle_date_change}
          disable_future={disable_future}
          aria-label={label}
        />
        {!is_default && (
          <div className='column-param-filter-buttons'>
            {is_changed && <Button onClick={handle_set}>Set</Button>}
            <Button onClick={handle_reset}>Reset</Button>
          </div>
        )}
      </div>
    </div>
  )

  const selected_label = mixed_state
    ? '-'
    : format_column_params({
        column_def: {
          column_params: { [column_param_name]: column_param_definition }
        },
        column_state_params: { [column_param_name]: selected_param_values },
        variant: 'short',
        default_label
      })

  return <FilterBase {...{ selected_label, body, label, trigger_close }} />
}

ColumnParamDateFilter.propTypes = {
  handle_change: PropTypes.func,
  column_param_name: PropTypes.string,
  column_param_definition: PropTypes.object,
  selected_param_values: PropTypes.string,
  mixed_state: PropTypes.bool
}
