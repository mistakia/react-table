import React from 'react'
import PropTypes from 'prop-types'

import { get_string_from_object } from '#src/utils'
import { resolve_column_filter_state } from '#src/utils/column-filter-state.js'
import FilterBase from '#src/filter-base'
import Checkbox from '../primitives/checkbox/index.js'

export default function TableQuickFilter({
  column,
  table_state,
  on_table_state_change
}) {
  const column_values = column.column_values || []

  const where_param = table_state.where || []
  // Ownership is resolved through the same lens the header panel writes
  // through. Matching on column_id alone made the two surfaces disagree about
  // which row a duplicated column owns -- this widget would claim whichever
  // row came first, including one the header had written for a different
  // column instance or under a different operator.
  const column_filter_state = resolve_column_filter_state({
    where: where_param,
    column_id: column.column_id
  })
  const claimed_filter = column.single_select
    ? column_filter_state.exact_value
    : column_filter_state.value_set
  const where_param_index = claimed_filter ? claimed_filter.where_index : -1
  const filter_where_param = where_param[where_param_index]

  // Helpers to extract value and label from column_value
  // Supports both primitive values and objects with { label, value }
  const get_value = (column_value) =>
    typeof column_value === 'object' && column_value !== null
      ? column_value.value
      : column_value
  const get_label = (column_value) =>
    typeof column_value === 'object' && column_value !== null
      ? column_value.label
      : column_value

  // Helper to get display label for a stored value
  const get_display_label = (val) => {
    const cv = column_values.find((c) => get_value(c) === val)
    return cv ? get_label(cv) : val
  }

  const count =
    where_param_index > -1
      ? filter_where_param.value.length
      : column_values.length
  const all = count === column_values.length
  const selected_label = all
    ? 'ALL'
    : Array.isArray(filter_where_param.value)
      ? filter_where_param.value.map(get_display_label).join(', ')
      : get_display_label(filter_where_param.value)

  const handleAllClick = () => {
    const new_where_param = [...where_param]
    if (where_param_index > -1) {
      new_where_param.splice(where_param_index, 1)
      on_table_state_change({
        ...table_state,
        where: new_where_param
      })
    }
  }

  const handleClearClick = () => {
    const new_where_param = [...where_param]
    if (where_param_index > -1) {
      new_where_param[where_param_index] = {
        ...filter_where_param,
        value: []
      }
    } else {
      new_where_param.push({
        column_id: column.column_id,
        operator: 'IN',
        value: []
      })
    }

    on_table_state_change({
      ...table_state,
      where: new_where_param
    })
  }

  const handleSelect = (event, index) => {
    const column_value = column_values[index]
    const value = get_value(column_value)
    if (column.single_select) {
      const new_where_param = [...where_param]
      if (where_param_index > -1) {
        if (filter_where_param.value === value) {
          new_where_param.splice(where_param_index, 1)
        } else {
          new_where_param[where_param_index] = {
            ...filter_where_param,
            value
          }
        }
      } else {
        new_where_param.push({
          column_id: column.column_id,
          operator: '=',
          value
        })
      }
      on_table_state_change({
        ...table_state,
        where: new_where_param
      })
    } else {
      const new_where_param = [...where_param]
      if (where_param_index > -1) {
        if (filter_where_param.value.includes(value)) {
          const new_value = filter_where_param.value.filter(
            (item) => item !== value
          )
          if (new_value.length === 0) {
            new_where_param.splice(where_param_index, 1)
          } else {
            new_where_param[where_param_index] = {
              ...filter_where_param,
              value: new_value
            }
          }
        } else {
          const new_value = [...filter_where_param.value, value]
          if (new_value.length === column_values.length) {
            new_where_param.splice(where_param_index, 1)
          } else {
            new_where_param[where_param_index] = {
              ...filter_where_param,
              value: new_value
            }
          }
        }
      } else {
        new_where_param.push({
          column_id: column.column_id,
          operator: 'IN',
          value: column_values.map(get_value).filter((item) => item !== value)
        })
      }
      on_table_state_change({
        ...table_state,
        where: new_where_param
      })
    }
  }

  const items = column_values.map((column_value, index) => {
    const class_object = { 'table-filter-item-dropdown-item': true }
    const actual_value = get_value(column_value)
    const display_label = get_label(column_value)
    const is_selected = all || filter_where_param?.value?.includes(actual_value)
    if (is_selected) class_object.selected = true
    return (
      <div
        key={index}
        className={get_string_from_object(class_object)}
        onClick={(e) => handleSelect(e, index)}>
        <Checkbox checked={is_selected} size='small' />
        {display_label}
      </div>
    )
  })

  const body = (
    <>
      {!column.single_select && (
        <div className='table-filter-item-dropdown-head'>
          <div
            className='table-filter-item-dropdown-action'
            onClick={handleAllClick}>
            All
          </div>
          <div
            className='table-filter-item-dropdown-action'
            onClick={handleClearClick}>
            Clear
          </div>
        </div>
      )}
      <div className='table-filter-item-dropdown-body'>{items}</div>
    </>
  )

  return (
    <FilterBase
      label={column.column_title}
      selected_label={selected_label}
      body={body}
    />
  )
}

TableQuickFilter.propTypes = {
  column: PropTypes.object.isRequired,
  table_state: PropTypes.object.isRequired,
  on_table_state_change: PropTypes.func.isRequired
}
