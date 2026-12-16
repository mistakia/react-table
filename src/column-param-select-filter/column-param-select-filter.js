import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'

import TextField from '../primitives/text-field/index.js'
import FilterBase from '#src/filter-base'
import SelectPickerPanel from '#src/select-picker-panel'
import { format_column_params } from '#src/utils/format-column-params.js'
import { filter_param_values_for_row_grain } from '#src/utils/is-param-definition-enabled.js'

export default function ColumnParamSelectFilter({
  column_param_name,
  column_param_definition: declared_param_definition,
  selected_param_values,
  handle_change = () => {},
  mixed_state = false,
  row_axes = [],
  row_grain = null
}) {
  // Values the active grain cannot answer are not offered.
  const column_param_definition = Array.isArray(
    declared_param_definition?.values
  )
    ? {
        ...declared_param_definition,
        values: filter_param_values_for_row_grain({
          values: declared_param_definition.values,
          row_grain
        })
      }
    : declared_param_definition
  const label = column_param_definition?.label || column_param_name
  const single = is_single_select({ column_param_definition, row_axes })
  const default_value = column_param_definition?.default_value

  // selected_param_values is a list by contract, but a stored scalar (a legacy
  // view, a malformed table_state) must render as that single value rather than
  // crash the filter, which forEach/includes/some over the prop.
  const normalized_param_values = Array.isArray(selected_param_values)
    ? selected_param_values
    : selected_param_values == null
      ? null
      : [selected_param_values]
  const is_column_param_defined = Boolean(normalized_param_values)

  const [trigger_close, set_trigger_close] = useState(null)
  const [dynamic_values, set_dynamic_values] = useState({})

  useEffect(() => {
    update_dynamic_values({
      selected_param_values: normalized_param_values,
      set_dynamic_values
    })
  }, [selected_param_values])

  const preset_values = create_preset_values({
    column_param_definition,
    selected_param_values: normalized_param_values,
    mixed_state
  })
  const dynamic_filter_values = create_dynamic_values({
    column_param_definition,
    selected_param_values: normalized_param_values,
    mixed_state
  })
  const static_values = create_static_values({
    column_param_definition,
    selected_param_values: normalized_param_values,
    mixed_state
  })
  const all_filter_values = [
    ...preset_values,
    ...dynamic_filter_values,
    ...static_values
  ]

  const count = all_filter_values.filter((v) => v.selected).length
  const all_selected =
    !single && (!is_column_param_defined || count === all_filter_values.length)
  const set_null_on_all_click = !single && !default_value

  // TODO should probably always set it to null
  const handle_all_click = (filtered_items) => {
    if (!filtered_items || filtered_items.length === all_filter_values.length) {
      const values = all_filter_values.map((i) => i.value).flat(Infinity)
      return handle_change(set_null_on_all_click ? null : values)
    }
    const filtered_values = filtered_items
      .map((it) => all_filter_values[it._orig_index]?.value)
      .filter((v) => v !== undefined)
      .flat(Infinity)
    const existing = Array.isArray(normalized_param_values)
      ? normalized_param_values
      : []
    handle_change([...new Set([...existing, ...filtered_values])])
  }

  const handle_clear_click = () => {
    handle_change([])
  }

  const handle_select = (index) => {
    if (mixed_state) {
      return handle_mixed_state_select({
        index,
        single,
        all_filter_values,
        handle_change
      })
    }

    if (all_filter_values[index].is_dynamic) {
      return handle_dynamic_select({
        index,
        all_filter_values,
        selected_param_values: normalized_param_values,
        dynamic_values,
        handle_change,
        single
      })
    }

    if (single) {
      return handle_change([all_filter_values[index].value])
    }

    if (all_filter_values[index].is_preset) {
      return handle_preset_select({
        index,
        all_filter_values,
        selected_param_values: normalized_param_values,
        handle_change
      })
    }

    handle_static_select({
      index,
      all_filter_values,
      selected_param_values: normalized_param_values,
      all_selected,
      handle_change
    })
  }

  const handle_dynamic_value_change = (dynamic_type, value) => {
    const new_value = value.trim() === '' ? null : value
    set_dynamic_values((prev) => ({
      ...prev,
      [dynamic_type]: new_value
    }))

    const new_values =
      normalized_param_values?.filter(
        (v) => typeof v !== 'object' || v.dynamic_type !== dynamic_type
      ) || []

    if (new_value !== null) {
      new_values.push({ dynamic_type, value: new_value })
    }

    handle_change(new_values)
  }

  const spp_items = create_spp_items({
    preset_values,
    dynamic_filter_values,
    static_values,
    mixed_state,
    single,
    is_column_param_defined,
    default_value,
    dynamic_values,
    all_selected,
    handle_dynamic_value_change
  })

  const selected_label = create_selected_label({
    mixed_state,
    all_selected,
    single,
    is_column_param_defined,
    all_filter_values,
    default_value,
    column_param_name,
    column_param_definition,
    selected_param_values: normalized_param_values
  })

  const value_groups = column_param_definition?.value_groups

  const body = (
    <SelectPickerPanel
      chromeless
      items={spp_items}
      value_groups={value_groups}
      is_multi={!single}
      is_single={single}
      on_select={(item) => handle_select(item._orig_index)}
      on_select_all={!single ? handle_all_click : undefined}
      on_clear={!single ? handle_clear_click : undefined}
      on_close={!single ? () => set_trigger_close((prev) => !prev) : undefined}
    />
  )

  return <FilterBase {...{ label, selected_label, body, trigger_close }} />
}

// Helper functions

function is_single_select({ column_param_definition, row_axes }) {
  return (
    Boolean(column_param_definition?.single) &&
    !(
      column_param_definition?.enable_multi_on_split &&
      row_axes.some((row_axis) =>
        column_param_definition?.enable_multi_on_split?.includes(row_axis)
      )
    )
  )
}

function update_dynamic_values({ selected_param_values, set_dynamic_values }) {
  const new_dynamic_values = {}
  selected_param_values?.forEach((value) => {
    if (value && typeof value === 'object' && value.dynamic_type) {
      new_dynamic_values[value.dynamic_type] = value.value
    }
  })
  set_dynamic_values(new_dynamic_values)
}

function create_static_values({
  column_param_definition,
  selected_param_values,
  mixed_state
}) {
  return (column_param_definition?.values || []).map((param_value) => {
    const is_object = typeof param_value === 'object' && param_value !== null
    const value = is_object
      ? param_value.value !== undefined
        ? param_value.value
        : null
      : param_value
    return {
      label: is_object ? param_value.label : param_value,
      value,
      icon: is_object ? param_value.icon : null,
      group: is_object ? param_value.group : null,
      selected:
        !mixed_state &&
        ((Array.isArray(selected_param_values) &&
          selected_param_values.length === 0 &&
          value === null) ||
          (Array.isArray(selected_param_values) &&
            selected_param_values.includes(value)))
    }
  })
}

function create_dynamic_values({
  column_param_definition,
  selected_param_values,
  mixed_state
}) {
  return (column_param_definition?.dynamic_values || []).map(
    (dynamic_value) => ({
      label: dynamic_value.label,
      value: dynamic_value.dynamic_type,
      is_dynamic: true,
      default_value: dynamic_value.default_value,
      has_value_field: dynamic_value.has_value_field,
      selected:
        !mixed_state &&
        selected_param_values?.some(
          (v) =>
            typeof v === 'object' &&
            v !== null &&
            v.dynamic_type === dynamic_value.dynamic_type
        )
    })
  )
}

function create_preset_values({
  column_param_definition,
  selected_param_values,
  mixed_state
}) {
  return (column_param_definition?.preset_values || []).map((preset) => {
    // Flatten preset.values to prevent nested arrays
    const flat_values = Array.isArray(preset.values)
      ? preset.values.flat(Infinity)
      : [preset.values]

    return {
      label: preset.label,
      value: flat_values,
      is_preset: true,
      selected:
        !mixed_state &&
        flat_values.every((v) => selected_param_values?.includes(v))
    }
  })
}

function handle_mixed_state_select({
  index,
  single,
  all_filter_values,
  handle_change
}) {
  if (single) {
    return handle_change([all_filter_values[index].value])
  } else {
    const new_values = all_filter_values.map((v, i) => ({
      ...v,
      selected: i === index
    }))
    const filtered_values = new_values
      .filter((i) => i.selected)
      .map((i) => i.value)
    return handle_change(filtered_values)
  }
}

function handle_dynamic_select({
  index,
  all_filter_values,
  selected_param_values,
  dynamic_values,
  handle_change,
  single
}) {
  const dynamic_type = all_filter_values[index].value
  const is_currently_selected = selected_param_values?.some(
    (v) => v && typeof v === 'object' && v.dynamic_type === dynamic_type
  )

  let new_values
  if (single) {
    const dynamic_value =
      dynamic_values[dynamic_type] || all_filter_values[index].default_value
    new_values = [{ dynamic_type, value: dynamic_value }]
  } else {
    if (is_currently_selected) {
      new_values = selected_param_values.filter(
        (v) => typeof v !== 'object' || v.dynamic_type !== dynamic_type
      )
    } else {
      const dynamic_value =
        dynamic_values[dynamic_type] || all_filter_values[index].default_value
      new_values = [
        ...(selected_param_values || []),
        { dynamic_type, value: dynamic_value }
      ]
    }
  }
  return handle_change(new_values)
}

function handle_preset_select({
  index,
  all_filter_values,
  selected_param_values,
  handle_change
}) {
  const preset_values = all_filter_values[index].value
  const is_currently_selected = preset_values.every((v) =>
    selected_param_values?.includes(v)
  )

  let new_values
  if (is_currently_selected) {
    new_values = selected_param_values.filter((v) => !preset_values.includes(v))
  } else {
    new_values = [
      ...new Set([...(selected_param_values || []), ...preset_values])
    ]
  }
  return handle_change(new_values)
}

function handle_static_select({
  index,
  all_filter_values,
  selected_param_values,
  all_selected,
  handle_change
}) {
  const static_values = all_filter_values.map((v, i) =>
    index === i
      ? { ...v, selected: all_selected ? false : !v.selected }
      : all_selected
        ? { ...v, selected: true }
        : v
  )

  const new_static_values = static_values
    .filter((v) => v.selected && !v.is_dynamic)
    .map((v) => v.value)

  const existing_dynamic_values =
    selected_param_values?.filter((v) => v && typeof v === 'object') || []

  const filtered_values = [...new_static_values, ...existing_dynamic_values]

  handle_change(filtered_values)
}

function create_spp_items({
  preset_values,
  dynamic_filter_values,
  static_values,
  mixed_state,
  single,
  is_column_param_defined,
  default_value,
  dynamic_values,
  all_selected,
  handle_dynamic_value_change
}) {
  const is_implicit_selected = (v, index) =>
    !mixed_state &&
    (v.selected ||
      all_selected ||
      (single && !is_column_param_defined && v.value === default_value) ||
      (single && !is_column_param_defined && !default_value && index === 0))

  const preset_items = preset_values.map((v, index) => ({
    id: `preset:${v.label}`,
    label: v.label,
    kind: 'preset',
    tag: 'Preset',
    selected: is_implicit_selected(v, index),
    mixed: mixed_state,
    _orig_index: index
  }))

  const dynamic_items = dynamic_filter_values.map((v, idx) => {
    const orig_index = preset_values.length + idx
    return {
      id: `dynamic:${v.value}`,
      label: v.label,
      kind: 'dynamic',
      selected: is_implicit_selected(v, orig_index),
      mixed: mixed_state,
      _orig_index: orig_index,
      suffix: v.has_value_field ? (
        <TextField
          size='small'
          value={dynamic_values[v.value] ?? ''}
          onChange={(e) => handle_dynamic_value_change(v.value, e.target.value)}
          onClick={(e) => e.stopPropagation()}
          placeholder={v.default_value?.toString() || ''}
          aria-label={`${v.label} value`}
        />
      ) : null
    }
  })

  const static_items = static_values.map((v, idx) => {
    const orig_index = preset_values.length + dynamic_filter_values.length + idx
    return {
      id: v.value ?? `static:${v.label}`,
      label: v.label,
      icon: v.icon,
      group: v.group,
      tag: v.value === default_value ? 'Default' : undefined,
      selected: is_implicit_selected(v, orig_index),
      mixed: mixed_state,
      _orig_index: orig_index
    }
  })

  return [...preset_items, ...dynamic_items, ...static_items]
}

function create_selected_label({
  mixed_state,
  all_selected,
  single,
  is_column_param_defined,
  all_filter_values,
  default_value,
  column_param_name,
  column_param_definition,
  selected_param_values
}) {
  if (mixed_state) return '-'
  if (all_selected) return 'ALL'
  if (single && !is_column_param_defined) {
    return (
      all_filter_values.find((v) => v.value === default_value)?.label ||
      all_filter_values[0]?.label
    )
  }
  return format_column_params({
    column_def: {
      column_params: { [column_param_name]: column_param_definition }
    },
    column_state_params: { [column_param_name]: selected_param_values },
    variant: 'short'
  })
}

ColumnParamSelectFilter.propTypes = {
  handle_change: PropTypes.func,
  column_param_name: PropTypes.string,
  column_param_definition: PropTypes.object,
  selected_param_values: PropTypes.array,
  mixed_state: PropTypes.bool,
  row_axes: PropTypes.array,
  row_grain: PropTypes.string
}
