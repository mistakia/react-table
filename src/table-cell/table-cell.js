import React, { useMemo, useCallback, useContext } from 'react'
import PropTypes from 'prop-types'

import { get_string_from_object, copy_to_clipboard } from '#src/utils'
import { table_context } from '#src/table-context'
import AddColumnActionSpacer from '#src/add-column-action-spacer'
import { get_column_occurrence_index } from '#src/utils/get-column-occurrence-index.js'

// A percentile's heat wash: the token at that strength over the row. A token
// rather than a literal so a host's theme reaches it (STYLE.md Token Contract);
// a mix toward transparent is the token at an opacity.
const heat_wash = (token, strength) =>
  `color-mix(in srgb, var(${token}) ${Math.min(100, strength * 100)}%, transparent)`

const TableCell = ({ getValue, column, row, table }) => {
  const { sticky_left, is_sticky_column, table_state } =
    useContext(table_context)

  if (column.columnDef.id === 'add_column_action') {
    return <AddColumnActionSpacer {...{ table_state }} />
  }

  if (column.columnDef.id === 'column_index') {
    return (
      <div className='cell column-index'>
        <div className='cell-content'>{row.index + 1}</div>
      </div>
    )
  }

  const { enable_duplicate_column_ids, percentiles } = useContext(table_context)

  const column_index = useMemo(
    () => get_column_occurrence_index({ table, column }),
    [column, table]
  )

  // Declared sticky is the intent; the table's width budget decides whether it
  // is honored on this viewport.
  const is_sticky = is_sticky_column(column)
  const sticky_left_value = sticky_left(column)

  // `sort` is an optional table_state key, so it can be absent (e.g. a
  // browser-snapshot restore that predates a default). The header reads
  // `table_state.sort || []`; read it the same way rather than calling
  // `.find` on an undefined sort.
  const sort = (table.getState() || {}).sort || []
  const is_sorted = Boolean(
    sort.find(
      (s) =>
        s.column_id === column.columnDef.column_id &&
        (s.column_index || 0) === column_index
    )
  )

  // Cells center by default, via the .cell stylesheet rule. A column can opt
  // out per cell by declaring `justify_content`, a CSS justify-content value
  // (e.g. 'flex-start' for left-aligned text). The inline style wins over the
  // rule; when a column declares nothing, nothing is set and the rule applies.
  const justify_content_style = column.columnDef.justify_content
    ? { justifyContent: column.columnDef.justify_content }
    : null

  let value
  const value_key = enable_duplicate_column_ids
    ? `${column.columnDef.accessorKey}_${column_index}`
    : column.columnDef.accessorKey

  if (column.columnDef.is_split) {
    value = column.columnDef.format_row_axis_value
      ? column.columnDef.format_row_axis_value(row.original)
      : row.original[column.columnDef.id]
  } else if (enable_duplicate_column_ids) {
    value = row.original[value_key]
  } else {
    value = getValue()
  }

  if (column.columnDef.component) {
    const Component = column.columnDef.component
    return (
      <div
        {...{
          className: get_string_from_object({
            cell: true,
            sorted: is_sorted,
            sticky: is_sticky
          }),
          style: {
            width: column.getSize(),
            left: sticky_left_value,
            ...(justify_content_style || {})
          }
        }}>
        <Component {...{ row, column, column_index, value, table }} />
      </div>
    )
  }

  // What the row holds, before the display coercions below turn it into text.
  const raw_value = value

  if (value !== undefined && value !== null && typeof value === 'object') {
    value = 'invalid value'
  }

  if (typeof value === 'boolean') {
    value = value ? 'true' : 'false'
  }

  if (
    typeof value === 'number' &&
    !Number.isInteger(value) &&
    column.columnDef.fixed !== undefined
  ) {
    const fixed_places = column.columnDef.fixed
    value = value.toFixed(fixed_places)
  }

  // Let a column (or the table) decide what a missing cell shows. When value is
  // null/undefined, defer to column.columnDef.render_null (else
  // table.options.meta?.render_null), which receives the full row so it can
  // disambiguate "no value" states. Without a hook, null renders blank as before.
  //
  // A present value may be shown as something other than itself: a column
  // declares `format_value`, called with the instance's params and the row key
  // the cell read, so a consumer can read sibling fields of the row and
  // decide per instance. A record sorts and washes by its win percentage and
  // displays as 6-7-0. Only the display changes: the wash above and the sort
  // stay on the value, which is why this is not a `component`.
  // A hook returning undefined leaves the default display, so a column that
  // formats only some instances does not restate the default for the rest.
  let display_value = value
  if (value != null && column.columnDef.format_value) {
    const formatted = column.columnDef.format_value({
      value: raw_value,
      row,
      column,
      column_index,
      column_params: column.columnDef.instance_params || {},
      value_key,
      table
    })
    if (formatted !== undefined) display_value = formatted
  }
  if (value == null) {
    const render_null =
      column.columnDef.render_null || table.options.meta?.render_null
    if (render_null) {
      display_value = render_null({ value, row, column, column_index, table })
    }
  }

  const has_row_click = Boolean(table.options.meta?.has_row_click)
  const handle_click = useCallback(
    (event) => {
      // On a clickable table a plain click belongs to the row; Alt copies.
      if (has_row_click && !event?.altKey) return
      if (value !== undefined && value !== null) {
        // What the reader sees, when it is text: a formatted record copies as
        // 6-7-0, not as the win percentage it sorts by.
        const copied =
          typeof display_value === 'string' || typeof display_value === 'number'
            ? display_value
            : value
        copy_to_clipboard(`${copied}`).then((ok) => {
          if (!ok) {
            console.error('Failed to copy text to clipboard')
          }
        })
      }
    },
    [value, display_value, has_row_click]
  )

  const is_grouped = Boolean(column.parent?.columns.length)
  const is_group_end =
    is_grouped &&
    column.parent.columns[column.parent.columns.length - 1].id === column.id

  // The wash reads the column's `better`, resolved per instance: the high
  // tint on the subject's good-news end, the low tint on the other, nothing
  // on a column with no better end or none declared. Breakpoints arrive
  // ascending whichever way the column points, so direction is decided here
  // and only here.
  const better = column.columnDef.better
  const color = useMemo(() => {
    if (better !== 'high' && better !== 'low') return undefined
    const percentile = percentiles[value_key]
    if (!percentile || value == null || Number.isNaN(value)) return undefined

    // How far past a quartile toward its extreme, damped so only the far
    // tail reaches full strength.
    const reach = (distance, span) => Math.max(0, distance / span / 1.5) || 0
    const below = reach(percentile.p25 - value, percentile.p25 - percentile.min)
    const above = reach(value - percentile.p75, percentile.max - percentile.p75)
    if (value < percentile.p25) {
      return heat_wash(
        better === 'low' ? '--rt-heat-high' : '--rt-heat-low',
        below
      )
    }
    return heat_wash(
      better === 'low' ? '--rt-heat-low' : '--rt-heat-high',
      above
    )
  }, [percentiles, column.id, value, better])

  return (
    <div
      {...{
        className: get_string_from_object({
          cell: true,
          sorted: is_sorted,
          group_end: is_group_end,
          sticky: is_sticky
        }),
        style: {
          width: column.getSize(),
          left: sticky_left_value,
          backgroundColor: color,
          ...(justify_content_style || {})
        },
        onClick: handle_click
      }}>
      <div
        className='cell-content'
        style={{
          padding: '5px 8px 6px',
          minHeight: '32px',
          // TODO dynamically calculate based on largest character count in this column
          minWidth: `min(${column.columnDef.size}px, 100%)`
        }}>
        {display_value}
      </div>
    </div>
  )
}

TableCell.propTypes = {
  getValue: PropTypes.func,
  column: PropTypes.object,
  row: PropTypes.object,
  table: PropTypes.object,
  percentiles: PropTypes.object,
  enable_duplicate_column_ids: PropTypes.bool
}

export default React.memo(TableCell)
