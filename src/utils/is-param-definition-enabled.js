// Whether a param's control is offered under the table's row axes and row
// grain. A param keyed on something a row may lack -- a year to offset from, a
// team or player to attribute to -- declares where it applies, and is hidden
// everywhere else:
//
//   enable_on_row_axes   offered only when one of these axes is active
//   disable_on_row_axes  offered only when no axis is active
//   enable_on_row_grains offered only at one of these row grains
//   disable_on_param_values
//                        hidden while a sibling param of the same instance
//                        holds one of the listed values, e.g.
//                        { team_game_metric: ['record'] } -- a record takes no
//                        output, so the output control is withdrawn under it
//
// A definition that declares none of them is offered everywhere. `row_grain`
// is the active grain id (`table_state.row_grain[0]`); with none known the
// grain gate stands aside rather than hiding every grain-scoped control.
// Whether a sibling param's value withdraws this one. A list value matches
// when any member is listed. Unlike the axis and grain gates this one is also
// a STRIP rule: table.js deletes a param it withdraws, because a value left
// under a hidden control is one the reader can neither see nor clear.
export const is_param_disabled_by_param_values = ({
  param_definition,
  selected_params = {}
}) => {
  const gate = param_definition?.disable_on_param_values
  if (!gate) return false
  return Object.entries(gate).some(([sibling_name, disabling_values]) => {
    const selected = selected_params?.[sibling_name]
    const selected_list = Array.isArray(selected) ? selected : [selected]
    return selected_list.some((value) => disabling_values.includes(value))
  })
}

// Delete, in place, every param of a table-state column or where item that a
// sibling's value withdraws: its control is gone, so a value left behind could
// be neither seen nor cleared. Called by table.js on every state change.
export const strip_params_disabled_by_param_values = ({
  item,
  all_columns = {}
}) => {
  if (!item || typeof item !== 'object' || !item.params) return
  const param_definitions = all_columns[item.column_id]?.column_params || {}
  for (const param_name of Object.keys(item.params)) {
    if (
      is_param_disabled_by_param_values({
        param_definition: param_definitions[param_name],
        selected_params: item.params
      })
    ) {
      delete item.params[param_name]
    }
  }
}

// A SELECT value may carry its own `enable_on_row_grains`, offered only at
// those grains, for a value one grain cannot answer while its siblings can.
export const filter_param_values_for_row_grain = ({
  values = [],
  row_grain = null
}) =>
  row_grain
    ? values.filter(
        (value) =>
          !value?.enable_on_row_grains ||
          value.enable_on_row_grains.includes(row_grain)
      )
    : values

export const is_param_definition_enabled = ({
  param_definition,
  row_axes = [],
  row_grain = null,
  selected_params = {}
}) => {
  if (
    is_param_disabled_by_param_values({ param_definition, selected_params })
  ) {
    return false
  }

  if (param_definition?.enable_on_row_axes) {
    const is_axis_enabled = (row_axes || []).some((row_axis) =>
      param_definition.enable_on_row_axes.includes(row_axis)
    )
    if (!is_axis_enabled) return false
  }

  if (param_definition?.disable_on_row_axes && (row_axes || []).length) {
    return false
  }

  if (
    param_definition?.enable_on_row_grains &&
    row_grain &&
    !param_definition.enable_on_row_grains.includes(row_grain)
  ) {
    return false
  }

  return true
}
