import React from 'react'
import PropTypes from 'prop-types'

import ColumnParamSelectFilter from '#src/column-param-select-filter'
import ColumnParamSelectFilterWithOverrides from '#src/column-param-select-filter-with-overrides'
import ColumnParamRangeFilter from '#src/column-param-range-filter'
import ColumnParamBooleanFilter from '#src/column-param-boolean-filter'
import ColumnParamDateFilter from '#src/column-param-date-filter'
import ColumnParamObjectPresetFilter from '#src/column-param-object-preset-filter'
import { render_column_param_item } from '#src/column-controls-column-param-item'
import { TABLE_DATA_TYPES } from '#src/constants.mjs'
import { is_param_definition_enabled } from '#src/utils/is-param-definition-enabled.js'

import ParametersEditorConflict from './parameters-editor-conflict'

const sanitize_value = (value) => {
  if (value === null || value === undefined) return value
  if (Array.isArray(value)) {
    return value
      .flat(Infinity)
      .filter((v) => v !== undefined && v !== null && v !== '')
  }
  return value
}

const values_equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)

const ParametersEditorItem = ({
  records,
  param_name,
  param_definition,
  conflict = null,
  row_axes = [],
  row_grain = null
}) => {
  if (!records.length) return null

  // Under bulk edit a sibling-value gate withdraws the control only when it
  // withdraws it from EVERY record, as a grain gate lifts when any record
  // declares none: a control some selected column still takes stays offered.
  const sibling_params_of = (record) =>
    Object.fromEntries(
      Object.keys(param_definition?.disable_on_param_values || {}).map(
        (name) => [name, record.get_value(name)]
      )
    )
  const is_enabled = records.some((record) =>
    is_param_definition_enabled({
      param_definition,
      row_axes,
      row_grain,
      selected_params: sibling_params_of(record)
    })
  )
  if (!is_enabled) return null

  const values = records.map((record) => record.get_value(param_name))
  const first = values[0]
  const is_equal = values.every((value) => values_equal(value, first))
  const selected_param_values = is_equal ? first : undefined

  const handle_change = (next_value) => {
    const sanitized = sanitize_value(next_value)
    for (const record of records) {
      record.update(param_name, sanitized)
    }
  }

  const single_column_record =
    records.length === 1 &&
    records[0].kind === 'column' &&
    records[0].column &&
    records[0].column_index !== undefined &&
    records[0].set_local_table_state

  // The single-column handles are what let a control render the sibling-param
  // override panel. They reach the built-in overrides filter as explicit props
  // below; a custom `component` gets them through param_props so it can compose
  // that same panel instead of reimplementing table-state writes. Absent a
  // single column record (bulk edit, where-clause records) they are undefined
  // and a control is expected to degrade to editing its own param only.
  const single_column_props = single_column_record
    ? {
        column: records[0].column,
        column_index: records[0].column_index,
        set_local_table_state: records[0].set_local_table_state
      }
    : {}

  // `param_definition` arrives already resolved across every record by
  // ParametersEditor, values included, so there is nothing left to resolve here
  // and no bulk-versus-single distinction to make.
  const param_props = {
    column_param_name: param_name,
    column_param_definition: param_definition,
    selected_param_values,
    handle_change,
    mixed_state: !is_equal,
    row_axes,
    row_grain
  }

  const render_content = () => {
    if (typeof param_definition.component === 'function') {
      const CustomComponent = param_definition.component
      return <CustomComponent {...param_props} {...single_column_props} />
    }

    const { data_type } = param_definition

    if (
      data_type === TABLE_DATA_TYPES.SELECT &&
      param_definition.param_override_config &&
      single_column_record
    ) {
      return (
        <ColumnParamSelectFilterWithOverrides
          {...param_props}
          {...single_column_props}
          render_param_item={render_column_param_item}
        />
      )
    }

    switch (data_type) {
      case TABLE_DATA_TYPES.SELECT:
        return <ColumnParamSelectFilter {...param_props} />
      case TABLE_DATA_TYPES.RANGE:
        return <ColumnParamRangeFilter {...param_props} />
      case TABLE_DATA_TYPES.BOOLEAN:
        return <ColumnParamBooleanFilter {...param_props} />
      case TABLE_DATA_TYPES.DATE:
        return <ColumnParamDateFilter {...param_props} />
      case TABLE_DATA_TYPES.OBJECT_PRESET:
        return <ColumnParamObjectPresetFilter {...param_props} />
      default:
        return null
    }
  }

  if (conflict) {
    return (
      <ParametersEditorConflict
        conflict={conflict}
        param_label={param_definition?.label || param_name}
      />
    )
  }

  const content = render_content()
  if (!content) return null
  return <div className='parameters-editor-item'>{content}</div>
}

ParametersEditorItem.displayName = 'ParametersEditorItem'
ParametersEditorItem.propTypes = {
  records: PropTypes.array.isRequired,
  param_name: PropTypes.string.isRequired,
  param_definition: PropTypes.object.isRequired,
  conflict: PropTypes.shape({
    reason: PropTypes.string.isRequired,
    field: PropTypes.string,
    groups: PropTypes.arrayOf(
      PropTypes.shape({
        label: PropTypes.string,
        column_titles: PropTypes.arrayOf(PropTypes.string).isRequired
      })
    ).isRequired
  }),
  row_axes: PropTypes.array,
  row_grain: PropTypes.string
}

export default React.memo(ParametersEditorItem)
