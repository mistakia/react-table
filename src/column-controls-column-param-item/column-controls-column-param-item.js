import React from 'react'
import PropTypes from 'prop-types'

import ColumnParamSelectFilter from '#src/column-param-select-filter'
import ColumnParamSelectFilterWithOverrides from '#src/column-param-select-filter-with-overrides'
import ColumnParamRangeFilter from '#src/column-param-range-filter'
import ColumnParamBooleanFilter from '#src/column-param-boolean-filter'
import ColumnParamDateFilter from '#src/column-param-date-filter'
import { TABLE_DATA_TYPES } from '#src/constants.mjs'
import { is_param_definition_enabled } from '#src/utils/is-param-definition-enabled.js'

const ColumnControlsColumnParamItem = ({
  column_param_name,
  column_param_definition,
  set_local_table_state,
  column_index,
  column,
  row_axes = [],
  row_grain = null
}) => {
  if (
    !is_param_definition_enabled({
      param_definition: column_param_definition,
      row_axes,
      row_grain,
      selected_params: column.selected_params
    })
  ) {
    return null
  }

  const { data_type } = column_param_definition

  const handle_change = (values) => {
    const new_column = {
      column_id: column.column_id,
      params: {
        ...column.selected_params,
        [column_param_name]: values
      }
    }
    set_local_table_state((prev_state) => ({
      ...prev_state,
      columns: [
        ...prev_state.columns.slice(0, column_index),
        new_column,
        ...prev_state.columns.slice(column_index + 1)
      ]
    }))
  }

  const selected_param_values = column.selected_params[column_param_name]

  const param_props = {
    column_param_name,
    column_param_definition,
    selected_param_values,
    handle_change,
    row_axes,
    row_grain
  }

  if (typeof column_param_definition.component === 'function') {
    const CustomComponent = column_param_definition.component
    return <CustomComponent {...param_props} />
  }

  switch (data_type) {
    case TABLE_DATA_TYPES.SELECT:
      if (column_param_definition.param_override_config) {
        return (
          <ColumnParamSelectFilterWithOverrides
            {...param_props}
            column={column}
            column_index={column_index}
            set_local_table_state={set_local_table_state}
            render_param_item={render_column_param_item}
          />
        )
      }
      return <ColumnParamSelectFilter {...param_props} />
    case TABLE_DATA_TYPES.BOOLEAN:
      return <ColumnParamBooleanFilter {...param_props} />
    case TABLE_DATA_TYPES.RANGE:
      return <ColumnParamRangeFilter {...param_props} />
    case TABLE_DATA_TYPES.DATE:
      return <ColumnParamDateFilter {...param_props} />
    default:
      return null
  }
}

ColumnControlsColumnParamItem.displayName = 'ColumnControlsColumnParamItem'
ColumnControlsColumnParamItem.propTypes = {
  column_param_name: PropTypes.string.isRequired,
  column_param_definition: PropTypes.object.isRequired,
  set_local_table_state: PropTypes.func.isRequired,
  column_index: PropTypes.number.isRequired,
  column: PropTypes.object.isRequired,
  row_axes: PropTypes.array,
  row_grain: PropTypes.string
}

// The renderer the override panel uses for each overridable sibling param. It
// is exported because the panel is composed from more than one place and a
// missing renderer is invisible: the panel still draws its group headers and
// simply omits every control.
export const render_column_param_item = ({ key, ...props }) => (
  <ColumnControlsColumnParamItem key={key} {...props} />
)

export default React.memo(ColumnControlsColumnParamItem)
