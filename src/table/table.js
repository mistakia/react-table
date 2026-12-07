import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import {
  useReactTable,
  flexRender,
  getCoreRowModel,
  createColumnHelper
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import PropTypes from 'prop-types'
// import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
// import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import LinearProgress from '@mui/material/LinearProgress'
import Tooltip from '@mui/material/Tooltip'
// import IconButton from '@mui/material/IconButton'
// import CloseIcon from '@mui/icons-material/Close'

import TableCell from '#src/table-cell'
import TableHeader from '#src/table-header'
import TableFooter from '#src/table-footer'
import TableAverageRow from '#src/table-average-row'
import TableColumnControls from '#src/table-column-controls'
import TableRowAxesControls from '#src/table-row-axes-controls/table-row-axes-controls.js'
import TableSkeletonRows from '#src/table-skeleton-rows'
import TableSegmentedSelect from '#src/table-segmented-select/table-segmented-select.js'
import TableViewController from '#src/table-view-controller'
import TableFilterControls from '#src/table-filter-controls'
import TableQuickFilter from '#src/table-quick-filter'
import TableSearchInput from '#src/search/table-search-input.js'
import TableMenu from '#src/table-menu'
import TableMetadata from '#src/table-metadata'
import TableRankAggregationControls from '#src/table-rank-aggregation-controls'
import {
  get_string_from_object,
  get_scroll_parent,
  throttle_leading_edge,
  group_columns_by_groups,
  use_scroll_parent_width,
  resolve_sticky_column_ids,
  resolve_table_state_columns,
  find_columns_with_no_data,
  build_new_view,
  validate_table_state,
  is_valid_table_state_structure
} from '#src/utils'
import { remap_sort_for_removed_column_positions } from '#src/utils/remap-sort-for-column-change.js'
import get_row_axis_label from '#src/utils/get-row-axis-label.js'
import { drop_inactive_row_axis_where } from '#src/utils/row-axis-where.js'
import {
  resolve_chart_column,
  toggle_chart_column
} from '#src/utils/resolve-chart-column.js'
import { table_context } from '#src/table-context'
import { ADD_COLUMN_ACTION_WIDTH, COLUMN_INDEX_WIDTH } from '#src/constants.mjs'
import ScatterPlotOverlay from '#src/scatter-plot-overlay/scatter-plot-overlay'
import BarChartOverlay from '#src/bar-chart-overlay/bar-chart-overlay'

import '../styles/mui-unstyled-popper.styl'
import '../styles/table-expanding-control-container.styl'
import '../styles/table-control-column-item.styl'
import '../styles/button.styl'
import './table.styl'

const is_mobile = window.innerWidth < 500
const column_helper = createColumnHelper()
const EMPTY_HIGHLIGHTS = Object.freeze({})
// A stable default, so the state-change callback is not rebuilt every render.
const NO_ROW_AXIS_VALUES = Object.freeze({})
// Module-level so the default keeps one identity across renders.
const default_get_row_id = (row) => row.id
const defaultColumn = {
  minWidth: 50,
  width: 150,
  maxWidth: 400,
  cell: TableCell,
  header: TableHeader,
  footer: TableFooter,
  sortType: 'alphanumericFalsyLast'
}

// A row is clickable only when the consumer passes `on_row_click`. Alt-click is
// left to the cell, which copies its value, so the copy gesture survives on a
// clickable table.
const MemoizedRow = React.memo(
  ({ row, is_selected, on_row_click }) => {
    const class_names = ['row', row.original.className || '']
    if (on_row_click) class_names.push('row--clickable')
    if (is_selected) class_names.push('row--selected')
    const handle_click = on_row_click
      ? (event) => {
          if (event.altKey) return
          on_row_click(row.original)
        }
      : undefined
    const handle_key_down = on_row_click
      ? (event) => {
          if (event.key === 'Enter') on_row_click(row.original)
        }
      : undefined
    return (
      <div
        className={class_names.join(' ')}
        onClick={handle_click}
        onKeyDown={handle_key_down}
        tabIndex={on_row_click ? 0 : undefined}
        aria-selected={on_row_click ? Boolean(is_selected) : undefined}>
        {row.getAllCells().map((cell) =>
          flexRender(cell.column.columnDef.cell, {
            key: cell.column.id,
            ...cell.getContext()
          })
        )}
      </div>
    )
  },
  (prevProps, nextProps) =>
    prevProps.row.original === nextProps.row.original &&
    prevProps.is_selected === nextProps.is_selected &&
    prevProps.on_row_click === nextProps.on_row_click
)

MemoizedRow.displayName = 'MemoizedRow'
MemoizedRow.propTypes = {
  row: PropTypes.object.isRequired,
  is_selected: PropTypes.bool,
  on_row_click: PropTypes.func
}

// A row of group bands may wrap to two lines: a band is as wide as the columns
// under it, so a band over one column clipped its label at about six
// characters, and a view repeating one column under several situations read
// as identical bands. Leaf-header rows keep their fixed height.
const MemoizedHeader = React.memo(({ headerGroup }) => (
  <div
    className={
      headerGroup.headers.some((header) => header.column.columns.length)
        ? 'row group-row'
        : 'row'
    }>
    {headerGroup.headers.map((header, index) => (
      <TableHeader key={index} {...header.getContext()} />
    ))}
  </div>
))

MemoizedHeader.displayName = 'MemoizedHeader'
MemoizedHeader.propTypes = {
  headerGroup: PropTypes.object.isRequired
}

export default function Table({
  data = [],
  on_view_change = () => {},
  on_save_view = () => {},
  table_state = {},
  saved_table_state = null,
  on_revert_view,
  all_columns = {},
  selected_view = {},
  views = [],
  select_view = () => {},
  fetch_more = () => {},
  // use is_fetching_more instead of is_fetching
  is_fetching = false,
  is_fetching_more = false,
  is_loading = false,
  disable_create_view = false,
  disable_edit_view = false,
  total_rows_fetched,
  total_row_count,
  delete_view = () => {},
  disable_rank_aggregation = false,
  rank_aggregation_presets = null,
  disable_row_axes = false,
  row_axes_label = 'Row axes',
  // How a row axis cell reads, as ({ row_axis, row }) => value. An axis whose
  // value alone is ambiguous -- a week number shared by a regular-season and a
  // postseason week -- needs a field beside it to read; null shows the raw
  // value, which is what every axis showed before. Exports read it too.
  format_row_axis_value = null,
  no_row_axes_available_label = 'No row axes available for selected columns',
  style = {},
  percentiles = {},
  // Per-column means over the whole matched set, keyed like a cell's value
  // (`${accessorKey}_${occurrence}`). Present only on a consumer that can
  // compute them past the loaded page; see TableAverageRow.
  column_averages = null,
  enable_duplicate_column_ids = false,
  season_unavailable_column_ids,
  row_axis_values = NO_ROW_AXIS_VALUES,
  new_view_prefix_columns = [],
  shorten_url,
  share_link_pathname = null,
  is_selected_view_editable = false,
  is_view_building = false,
  table_username = 'system',
  reset_cache = null,
  get_export_api_url = () => {},
  get_scatter_point_label = (row) => '',
  get_scatter_point_image = null,
  get_scatter_point_color = null,
  get_scatter_point_label_suffix = null,
  is_scatter_plot_point_label_enabled = () => true,
  get_bar_chart_label = (row) => '',
  get_bar_chart_image = null,
  get_bar_chart_color = null,
  bar_chart_footer_text = null,
  metadata = {},
  enable_validation_warnings = false,
  row_highlights = null,
  on_row_click = null,
  selected_row_ids = null,
  get_row_id = default_get_row_id,
  filter_controls_open: controlled_filter_controls_open,
  set_filter_controls_open: controlled_set_filter_controls_open,
  controls_extension = null,
  empty_state = null,
  clear_local_cache = null,
  menu_items = null,
  row_grain_options = null,
  on_row_grain_change = null,
  row_grain_label = null,
  row_grain_tooltip = null,
  favorite_view_ids,
  tags_by_view_id,
  derive_auto_tags,
  on_toggle_favorite,
  on_add_user_tag,
  on_remove_user_tag,
  render_system_views,
  extra_view_sections
}) {
  useEffect(() => {
    if (!enable_validation_warnings || !table_state) return

    if (!is_valid_table_state_structure(table_state)) {
      console.warn('Table: Invalid table_state structure detected', table_state)
      return
    }

    const result = validate_table_state(table_state)
    if (!result.valid) {
      console.group('Table: table_state validation errors')
      console.warn('Table state:', table_state)
      console.warn('Validation errors:', result.errors)
      console.groupEnd()
    }
  }, [table_state, enable_validation_warnings])

  // Use is_fetching as a fallback only if is_fetching_more wasn't explicitly set to true
  const effective_is_fetching_more = is_fetching_more || is_fetching

  const INITIAL_LOAD_NUMBER = 50
  const OVERSCAN_COUNT = 5
  const ROWS_ADDED_ON_SCROLL = is_mobile ? 10 : 25
  const SCROLL_DISTANCE_THRESHOLD = window.innerHeight * 0.5
  const SLICE_SIZE_INCREMENT_DELAY = 2000

  const [slice_size, set_slice_size] = useState(INITIAL_LOAD_NUMBER)
  const [is_quick_filters_expanded, set_is_quick_filters_expanded] =
    useState(false)
  const [internal_filter_controls_open, internal_set_filter_controls_open] =
    useState(false)
  const is_filter_controls_open_controlled =
    controlled_filter_controls_open !== undefined &&
    typeof controlled_set_filter_controls_open === 'function'
  const filter_controls_open = is_filter_controls_open_controlled
    ? controlled_filter_controls_open
    : internal_filter_controls_open
  const set_filter_controls_open = is_filter_controls_open_controlled
    ? controlled_set_filter_controls_open
    : internal_set_filter_controls_open
  const table_container_ref = useRef()
  const scroll_parent_width = use_scroll_parent_width(table_container_ref)
  const [column_controls_open, set_column_controls_open] = useState(false)
  const [filters_local_table_state, set_filters_local_table_state] =
    useState(table_state)
  const [show_scatter_plot, set_show_scatter_plot] = useState(false)
  const [show_bar_chart, set_show_bar_chart] = useState(false)
  const [client_filter, set_client_filter] = useState(null)
  const [local_highlights, set_local_highlights] = useState(null)

  const memoized_all_columns = useMemo(
    () => Object.values(all_columns),
    [all_columns]
  )

  const memoized_visible_columns = useMemo(
    () => memoized_all_columns.filter((column) => !column.hidden),
    [memoized_all_columns]
  )

  const throttled_set_slice_size = useCallback(
    throttle_leading_edge(() => {
      set_slice_size(slice_size + ROWS_ADDED_ON_SCROLL)
    }, SLICE_SIZE_INCREMENT_DELAY),
    [slice_size]
  )

  // `change_params` rides along to the consumer untouched. The only member it
  // needs to understand today is `is_display_only_change`, which says the
  // change altered how the CURRENT rows are drawn and not which rows they are
  // -- a chart's orientation, its title, its axis labels. The state still has
  // to persist (Save, the URL, browser history all read it), so this is not
  // `view_state_changed: false`; it is a narrower claim beside it, and a
  // consumer that ignores it behaves exactly as before.
  const on_table_state_change = useCallback(
    (next_table_state, change_params = {}) => {
      const { view_id, view_name, view_username, view_description } =
        selected_view

      let { where } = next_table_state
      const { columns, row_axes } = next_table_state

      // cleanup state

      // check if any params are set to disable on row_axes and remove them
      if (row_axes && row_axes.length > 0) {
        const remove_disabled_params = (item) => {
          if (item && typeof item === 'object' && item.params) {
            const column_definition = all_columns[item.column_id]
            if (column_definition && column_definition.column_params) {
              Object.keys(item.params).forEach((param_name) => {
                const param_definition =
                  column_definition.column_params[param_name]
                if (param_definition && param_definition.disable_on_row_axes) {
                  delete item.params[param_name]
                }
              })
            }
          }
        }

        columns && columns.forEach(remove_disabled_params)
        where && where.forEach(remove_disabled_params)
      }

      // A filter on a row axis means nothing once that axis is gone, and left
      // in place it would sit in `where` with no header to show or clear it.
      if (where) {
        where = drop_inactive_row_axis_where({
          where,
          row_axes,
          row_axis_ids: Object.keys(row_axis_values)
        })
      }

      // remove any where items where the operator is not IS NULL or IS NOT NULL and has a null, undefined, or empty string value
      if (where) {
        where = where.filter(
          (item) =>
            item.operator === 'IS NULL' ||
            item.operator === 'IS NOT NULL' ||
            (item.value !== null &&
              item.value !== undefined &&
              item.value !== '')
        )
      }

      on_view_change(
        {
          view_id,
          view_name,
          view_username,
          view_description,
          // Preserve every field the caller passed -- including
          // consumer-specific extras (e.g. parcels' coverage-shrinkage
          // rank_aggregation_prior_weight / rank_aggregation_prior_mean) -- and
          // override only the fields cleaned above. A whitelist rebuild here
          // silently dropped any table_state key not enumerated, so those
          // extras vanished on the first table interaction.
          table_state: { ...next_table_state, where }
        },
        {
          view_state_changed: true,
          ...change_params
        }
      )
    },
    [selected_view, on_view_change, row_axis_values]
  )

  const is_table_state_changed = useMemo(
    () =>
      !saved_table_state ||
      JSON.stringify(table_state) !== JSON.stringify(saved_table_state),
    [table_state, saved_table_state]
  )

  const enriched_views = useMemo(
    () =>
      views.map((view) => {
        const is_owned =
          Boolean(table_username) &&
          view.view_username === table_username &&
          table_username !== 'system'
        const is_selected = view.view_id === selected_view.view_id
        return {
          ...view,
          is_editable: is_owned,
          is_table_state_changed: is_selected ? is_table_state_changed : false
        }
      }),
    [views, table_username, selected_view.view_id, is_table_state_changed]
  )

  const save_table_state_change = useCallback(() => {
    if (is_table_state_changed) {
      const { view_id, view_name, view_description } = selected_view
      on_save_view({
        view_id,
        view_name,
        view_description,
        table_state
      })
    }
  }, [table_state, selected_view, on_save_view, is_table_state_changed])

  const discard_table_state_changes = useCallback(() => {
    if (saved_table_state == null) return
    if (on_revert_view) {
      on_revert_view({ view_id: selected_view.view_id })
      return
    }
    const { view_id, view_name, view_description, view_username } =
      selected_view
    on_view_change(
      {
        view_id,
        view_name,
        view_description,
        view_username,
        // Restore the full saved table_state, preserving consumer-specific
        // extras (e.g. rank_aggregation_prior_weight / rank_aggregation_prior_mean)
        // a whitelist rebuild would drop.
        table_state: { ...saved_table_state }
      },
      {
        view_state_changed: true
      }
    )
  }, [selected_view, on_view_change, on_revert_view, saved_table_state])

  const set_table_sort = useCallback(
    ({ column_id, desc, multi, column_index = 0 }) => {
      const column_definition = memoized_all_columns.find(
        (column) => column.column_id === column_id
      )

      // Check if it's a row_axis column when no column definition is found
      const is_split_column =
        !column_definition &&
        table_state.row_axes &&
        table_state.row_axes.includes(column_id)

      if (!column_definition && !is_split_column) {
        console.error(`Column with id ${column_id} not found`)
        return
      }

      // Force single-column sort when disable_multi_sort is enabled
      const effective_multi = multi && !table_state?.disable_multi_sort

      const table_sort = table_state.sort || []
      const table_sort_map = new Map(
        table_sort.map((item) => [
          `${item.column_id}-${item.column_index}`,
          item
        ])
      )

      const key = `${column_id}-${column_index}`
      if (table_sort_map.has(key)) {
        const existing_sort = table_sort_map.get(key)
        if (existing_sort.desc === desc) {
          table_sort_map.delete(key)
        } else {
          table_sort_map.set(key, { column_id, desc, column_index })
        }
      } else {
        if (!effective_multi) {
          table_sort_map.clear()
        }
        table_sort_map.set(key, { column_id, desc, column_index })
      }

      on_table_state_change({
        ...table_state,
        sort: Array.from(table_sort_map.values())
      })
    },
    [memoized_all_columns, table_state, on_table_state_change]
  )

  const set_column_hidden_by_index = useCallback(
    (index) => {
      const columns = [...(table_state.columns || [])]

      // Nothing to remove. Callers resolve the index by findIndex over
      // table_state.columns, so a column that is not in it (a prefix column)
      // arrives as -1, which splice would read as the LAST column.
      if (index < 0 || index >= columns.length) {
        return
      }

      // Carry the sort across the removal. Matching on column_id alone would
      // also drop a sort belonging to another column that shares the id.
      const sort = remap_sort_for_removed_column_positions({
        sort: table_state.sort,
        previous_columns: columns,
        removed_positions: [index]
      })

      // Remove the column by index
      columns.splice(index, 1)

      on_table_state_change({ ...table_state, columns, sort })
    },
    [table_state, on_table_state_change]
  )

  // Deps are the two table_state fields the resolver reads, not table_state
  // itself, which changes identity on every unrelated state edit.
  const table_state_columns = useMemo(
    () => resolve_table_state_columns({ table_state, all_columns }),
    [table_state.columns, table_state.prefix_columns, all_columns]
  )

  const grouped_columns = useMemo(
    () => group_columns_by_groups(table_state_columns, table_state.columns),
    [table_state_columns, table_state.columns]
  )

  const prefix_columns = useMemo(() => {
    const columns = []
    let index = 0
    for (const column of table_state.prefix_columns || []) {
      const column_id = typeof column === 'string' ? column : column.column_id
      const column_def = all_columns[column_id]
      if (!column_def) {
        continue
      }

      columns.push({
        ...column_def,
        id: `prefix-${column_id}`,
        index,
        prefix: true,
        sticky: true
      })
      index += 1
    }
    return columns
  }, [table_state.prefix_columns, all_columns])

  // Stabilize on the row_axes contents (a short closed-set string list), not the
  // array reference: callers that pass an inline array would otherwise bust this
  // memo every render and cascade into table_columns / the TanStack column model.
  const row_axes_key = (table_state.row_axes || []).join(',')
  const row_axes_columns = useMemo(() => {
    if (!row_axes_key) {
      return null
    }

    const columns = []
    for (const row_axis of row_axes_key.split(',')) {
      columns.push(
        column_helper.display({
          id: row_axis,
          header_label: get_row_axis_label({ row_axis, all_columns }),
          is_split: true,
          format_row_axis_value: format_row_axis_value
            ? (row) => format_row_axis_value({ row_axis, row })
            : null,
          size: 70
        })
      )
    }
    return column_helper.group({
      header: row_axes_label,
      columns
    })
  }, [row_axes_key, row_axes_label, all_columns, format_row_axis_value])

  const table_columns = useMemo(
    () =>
      [
        column_helper.display({
          id: 'column_index',
          size: COLUMN_INDEX_WIDTH
        }),
        ...prefix_columns,
        row_axes_columns,
        ...grouped_columns,
        column_helper.display({
          id: 'add_column_action',
          size: ADD_COLUMN_ACTION_WIDTH
        })
      ].filter(Boolean),
    [prefix_columns, row_axes_columns, grouped_columns]
  )

  const effective_row_highlights = useMemo(
    () => row_highlights || local_highlights || EMPTY_HIGHLIGHTS,
    [row_highlights, local_highlights]
  )

  const table_meta = useMemo(
    () => ({
      row_highlights: effective_row_highlights,
      // Cells read this to hand a plain click to the row instead of copying.
      has_row_click: Boolean(on_row_click)
    }),
    [effective_row_highlights, on_row_click]
  )

  const selected_row_id_set = useMemo(
    () => new Set(selected_row_ids || []),
    [selected_row_ids]
  )

  const filtered_data = useMemo(() => {
    if (typeof client_filter !== 'function') return data
    return client_filter(data)
  }, [data, client_filter])

  // Keys that came back null on every loaded row. A column of nothing reads
  // exactly like a column of zeroes at a glance, so the header marks it rather
  // than leaving the reader to infer it from the cells.
  const columns_with_no_data = useMemo(
    () => find_columns_with_no_data(filtered_data),
    [filtered_data]
  )

  // Optional, and deliberately only a REASON. The consumer supplies accessor
  // keys it knows to be empty for an attributable cause -- a season its source
  // has not published -- and the header uses it to pick the tooltip wording.
  // Which columns are actually empty stays decided here, from the loaded rows,
  // because no caller can see those.
  const season_unavailable_keys = useMemo(
    () => new Set(season_unavailable_column_ids || []),
    [season_unavailable_column_ids]
  )

  const table = useReactTable({
    columns: table_columns,
    data: filtered_data,
    defaultColumn,
    state: table_state,
    getCoreRowModel: getCoreRowModel(),
    columnResizeMode: 'onChange',
    meta: table_meta
  })

  const rows = useMemo(() => table.getRowModel().rows, [filtered_data])

  // A view nobody has picked a column for yet. Prefix columns still resolve --
  // consumers seed them on a new view -- so the header row is NOT empty in this
  // case: it draws a ruled strip of Name / Team / Pos labels over blank page,
  // above an empty state whose whole job is to say the view has no columns. The
  // header answers a question about data that is not there.
  const has_selected_columns = table_state_columns.length > 0
  const is_view_empty = !has_selected_columns && rows.length === 0

  // Whether saving is a real offer. `is_table_state_changed` is true whenever
  // there is no saved state at all, so on a fresh empty view it puts a green
  // Save in the toolbar for a view holding nothing -- the loudest control on
  // screen, attached to the one action with no effect worth having. Saved
  // columns count too: emptying a saved view is a change worth reverting, and
  // gating on the CURRENT columns alone would strand the user with no Reset.
  const has_saved_columns = Boolean(saved_table_state?.columns?.length)
  const is_view_state_saveable =
    is_table_state_changed && (has_selected_columns || has_saved_columns)

  // Creating a view is withheld from an UNTOUCHED DRAFT, and that is the whole
  // rule. A view holding nothing already IS the new view, so offering to start
  // another from it says nothing about what the button does and leaves an empty
  // draft behind.
  //
  // Gating on `saved_table_state != null` alone said "has been persisted", which
  // is a different question and got the stranding case backwards. A consumer can
  // restore a view the user built and never saved -- league keeps one in
  // localStorage and hydrates it before (or without) any server list, so
  // saved_table_state stays null for the life of the page. That view carries the
  // user's real columns, it is emphatically not the new view, and the old gate
  // withheld the one control that would let them start over.
  const is_untouched_draft = saved_table_state == null && !has_selected_columns
  const handle_create_new_view = useCallback(() => {
    on_view_change(
      build_new_view({ table_username, new_view_prefix_columns }),
      {
        view_state_changed: true,
        is_new_view: true
      }
    )
  }, [on_view_change, table_username, new_view_prefix_columns])
  const on_create_new_view =
    disable_create_view || is_untouched_draft
      ? undefined
      : handle_create_new_view

  const fetch_more_on_bottom_reached = useCallback(
    (container_ref) => {
      if (container_ref) {
        const container_is_body = container_ref === document.body
        const scroll_height = container_ref.scrollHeight
        const scroll_top = container_is_body
          ? document.documentElement.scrollTop
          : container_ref.scrollTop
        const client_height = container_is_body
          ? window.innerHeight
          : container_ref.clientHeight

        if (
          scroll_height - scroll_top - client_height <
          SCROLL_DISTANCE_THRESHOLD
        ) {
          if (slice_size < rows.length) {
            throttled_set_slice_size()
            return
          }

          if (
            !effective_is_fetching_more &&
            total_rows_fetched < total_row_count
          ) {
            const { view_id } = selected_view
            fetch_more({ view_id })
          }
        }
      }
    },
    [
      fetch_more,
      effective_is_fetching_more,
      total_rows_fetched,
      total_row_count,
      slice_size,
      rows.length,
      throttled_set_slice_size,
      selected_view
    ]
  )

  useEffect(() => {
    const scroll_parent = get_scroll_parent(table_container_ref.current)
    const container_is_body = document.body === scroll_parent
    const onscroll = is_mobile
      ? throttle_leading_edge(
          () => fetch_more_on_bottom_reached(scroll_parent),
          150
        )
      : () => fetch_more_on_bottom_reached(scroll_parent)

    if (container_is_body) {
      window.removeEventListener('scroll', onscroll)
      window.addEventListener('scroll', onscroll, { passive: true })
    } else {
      scroll_parent.removeEventListener('scroll', onscroll)
      scroll_parent.addEventListener('scroll', onscroll, { passive: true })
    }

    return () => {
      if (container_is_body) {
        window.removeEventListener('scroll', onscroll)
      } else {
        scroll_parent.removeEventListener('scroll', onscroll)
      }
    }
  }, [fetch_more_on_bottom_reached])

  useEffect(() => {
    const timeout = setTimeout(() => {
      set_slice_size(slice_size + ROWS_ADDED_ON_SCROLL)
    }, SLICE_SIZE_INCREMENT_DELAY)
    return () => clearTimeout(timeout)
  }, [])

  const row_virtualizer = useVirtualizer({
    getScrollElement: () => table_container_ref.current,
    estimateSize: () => 32,
    count: Math.min(data.length, slice_size),
    overscan: OVERSCAN_COUNT
  })
  const virtual_rows = row_virtualizer.getVirtualItems()

  const is_table_resizing = useCallback(() => {
    for (const headerGroup of table.getHeaderGroups()) {
      for (const header of headerGroup.headers) {
        if (header.column.getIsResizing()) {
          return true
        }
      }
    }
    return false
  }, [table])

  // const state_items = useMemo(() => {
  //   const items = []
  //   const table_sort = table_state.sort || []
  //   if (table_sort.length) {
  //     for (const sort of table_sort) {
  //       // get label from column
  //       items.push(
  //         <div key={sort.id} className='table-state-item'>
  //           <div className='table-state-item-content'>
  //             {sort.desc ? <ArrowDownwardIcon /> : <ArrowUpwardIcon />}
  //             <span>{sort.id}</span>
  //           </div>
  //         </div>
  //       )
  //     }
  //   }

  //   const where_params = table_state.where || []
  //   if (where_params.length) {
  //     where_params.forEach((where, index) => {
  //       const { column_id, column_name, operator, value } = where

  //       items.push(
  //         <div key={index} className='table-state-item'>
  //           <div className='table-state-item-content'>
  //             <span>{`${column_id || column_name} ${operator} ${value}`}</span>
  //             <IconButton
  //               size='small'
  //               onClick={() => {
  //                 const new_where_params = [...where_params]
  //                 new_where_params.splice(index, 1)
  //                 on_table_state_change({
  //                   ...table_state,
  //                   where: new_where_params
  //                 })
  //               }}>
  //               <CloseIcon />
  //             </IconButton>
  //           </div>
  //         </div>
  //       )
  //     })
  //   }
  //   return items
  // }, [table_state, on_table_state_change])

  const view_quick_filters = useMemo(() => {
    const filters = []
    for (const view_filter of selected_view.view_filters || []) {
      const column_id =
        typeof view_filter === 'string' ? view_filter : view_filter.column_id
      const column = all_columns[column_id]

      filters.push(
        <TableQuickFilter
          key={column_id}
          {...{ column, table_state, on_table_state_change }}
        />
      )
    }
    return filters
  }, [
    selected_view.view_filters,
    all_columns,
    table_state,
    on_table_state_change
  ])

  // The averages describe the server's matched set, so the row stands down
  // while a client-side filter narrows the loaded rows below that set -- it
  // would otherwise sit above rows it no longer describes. An average of a
  // single matched row is that row again, so it needs at least two; the count
  // is the matched set's, not the loaded page's.
  const show_average_row =
    !is_view_empty &&
    !is_loading &&
    rows.length > 0 &&
    (total_row_count ?? rows.length) > 1 &&
    typeof client_filter !== 'function' &&
    Boolean(column_averages) &&
    Object.keys(column_averages).length > 0

  const header_items = useMemo(() => {
    return table
      .getHeaderGroups()
      .map((headerGroup, index) => (
        <MemoizedHeader key={index} headerGroup={headerGroup} />
      ))
  }, [table_state])

  const row_items = useMemo(() => {
    return virtual_rows.map((virtual_row) => {
      const row = rows[virtual_row.index]
      return (
        <MemoizedRow
          key={virtual_row.index}
          row={row}
          is_selected={selected_row_id_set.has(get_row_id(row.original))}
          on_row_click={on_row_click}
        />
      )
    })
  }, [virtual_rows, rows, selected_row_id_set, get_row_id, on_row_click])

  // Depend on table_columns (not just `table`): TanStack returns a stable
  // `table` reference across re-renders, so a memo keyed only on `table`
  // never recomputes when prefix_columns change (e.g. on row_grain toggle).
  // That left the previous grain's prefix columns inhabiting sticky_columns
  // and produced phantom sticky_left offsets like 320px under team grain.
  const sticky_columns = useMemo(
    () => table.getAllLeafColumns().filter((col) => col.columnDef.sticky),
    [table, table_columns]
  )

  const sticky_column_sizes = useMemo(() => {
    return sticky_columns.map((col) => col.getSize())
  }, [sticky_columns, table.getState().columnSizingInfo])

  // Pinning is only worth its width while it leaves room for the data it is
  // pinned beside; the budget decides how much of the declared-sticky set the
  // current viewport can afford. Depends on sticky_column_sizes so a resize of
  // a pinned column re-runs admission.
  const sticky_column_ids = useMemo(
    () =>
      resolve_sticky_column_ids({
        sticky_columns,
        container_width: scroll_parent_width
      }),
    [sticky_columns, sticky_column_sizes, scroll_parent_width]
  )

  const is_sticky_column = useCallback(
    (column) => sticky_column_ids.has(column.id),
    [sticky_column_ids]
  )

  const sticky_left = useCallback(
    (column) => {
      if (!sticky_column_ids.has(column.id)) return 0

      let total_width = 0
      for (const col of sticky_columns) {
        if (col.id === column.id) break
        total_width += col.getSize()
      }

      return total_width
    },
    [sticky_columns, sticky_column_sizes, sticky_column_ids]
  )

  // Chart columns live in table_state, not component state, so a saved view or
  // share link reopens with its chart ready -- otherwise every persisted chart
  // option is unreachable until the reader reselects columns by hand. Selecting
  // one redraws rows already in hand, hence the display-only flag.
  const leaf_column_defs = table
    .getAllLeafColumns()
    .map((leaf_column) => leaf_column.columnDef)
  const resolve_table_chart_column = (reference) =>
    resolve_chart_column({
      reference,
      leaf_column_defs,
      table_state_columns: table_state.columns || [],
      all_columns,
      enable_duplicate_column_ids
    })
  const scatter_x = resolve_table_chart_column(
    table_state.scatter_plot_columns?.x
  )
  const scatter_y = resolve_table_chart_column(
    table_state.scatter_plot_columns?.y
  )
  const bar_chart = resolve_table_chart_column(table_state.bar_chart_column)

  // Clicking the already-selected column clears it, in both charts.
  const set_selected_scatter_column = useCallback(
    ({ axis, column_id, column_index }) => {
      const { [axis]: current, ...other_axes } =
        table_state.scatter_plot_columns || {}
      const next = toggle_chart_column(current, { column_id, column_index })
      on_table_state_change(
        {
          ...table_state,
          scatter_plot_columns: next
            ? { ...other_axes, [axis]: next }
            : other_axes
        },
        { is_display_only_change: true }
      )
    },
    [table_state, on_table_state_change]
  )

  // Exchange the columns on the two axes in one action. A direct assignment
  // rather than set_selected_scatter_column, whose toggle clears an axis when
  // the incoming reference equals the current one (the same-column-both-axes
  // case). Missing axes write the empty-reference shape the chart uses.
  const flip_scatter_axes = useCallback(() => {
    on_table_state_change(
      {
        ...table_state,
        scatter_plot_columns: {
          x: table_state.scatter_plot_columns?.y || {},
          y: table_state.scatter_plot_columns?.x || {}
        }
      },
      { is_display_only_change: true }
    )
  }, [table_state, on_table_state_change])

  const open_scatter_plot = useCallback(() => {
    if (scatter_x && scatter_y) {
      set_show_scatter_plot(true)
    }
  }, [scatter_x, scatter_y])

  const close_scatter_plot = useCallback(() => {
    set_show_scatter_plot(false)
  }, [])

  const set_selected_bar_chart_column = useCallback(
    ({ column_id, column_index }) => {
      const { bar_chart_column, ...other_state } = table_state
      const next = toggle_chart_column(bar_chart_column, {
        column_id,
        column_index
      })
      on_table_state_change(
        next ? { ...other_state, bar_chart_column: next } : other_state,
        { is_display_only_change: true }
      )
    },
    [table_state, on_table_state_change]
  )

  const open_bar_chart = useCallback(() => {
    if (bar_chart) {
      set_show_bar_chart(true)
    }
  }, [bar_chart])

  const close_bar_chart = useCallback(() => {
    set_show_bar_chart(false)
  }, [])

  return (
    <table_context.Provider
      value={{
        enable_duplicate_column_ids,
        percentiles,
        columns_with_no_data,
        season_unavailable_column_ids: season_unavailable_keys,
        row_axis_values,
        table_state,
        on_table_state_change,
        set_column_controls_open,
        set_filter_controls_open,
        set_table_sort,
        set_column_hidden_by_index,
        shorten_url,
        share_link_pathname,
        filters_local_table_state,
        set_filters_local_table_state,
        all_columns,
        table_username,
        sticky_left,
        is_sticky_column,
        sticky_columns,
        sticky_column_sizes,
        disable_edit_view,
        get_export_api_url,
        set_selected_scatter_column,
        open_scatter_plot,
        set_selected_bar_chart_column,
        open_bar_chart
      }}>
      <div
        ref={table_container_ref}
        style={style}
        className={get_string_from_object({
          table: true,
          noselect: is_table_resizing()
        })}>
        <div
          className={get_string_from_object({
            'table-top-container': true,
            '-view-building': is_view_building
          })}>
          {Boolean(views.length) && (
            <TableViewController
              {...{
                select_view,
                selected_view,
                views: enriched_views,
                on_view_change,
                delete_view,
                disable_edit_view,
                on_create_new_view,
                favorite_view_ids,
                tags_by_view_id,
                derive_auto_tags,
                on_toggle_favorite,
                on_add_user_tag,
                on_remove_user_tag,
                render_system_views,
                extra_view_sections,
                on_save_current_view: is_view_state_saveable
                  ? save_table_state_change
                  : undefined,
                on_reset_current_view: is_view_state_saveable
                  ? discard_table_state_changes
                  : undefined
              }}
            />
          )}
          {/* A VIEW BEING BUILT ELSEWHERE HAS NOTHING TO EDIT YET. The agent's
              answer replaces whatever is on screen when it lands, so the
              strip that edits the view -- grain, columns, filters, save --
              is withheld until then rather than offered to be thrown away.
              The view card above and the consumer's extension below stay. */}
          {!is_view_building && (
            <div className='table-search-and-controls-container'>
              <TableMenu
                {...{
                  data,
                  table_state,
                  all_columns,
                  selected_view,
                  table_username,
                  reset_cache,
                  clear_local_cache,
                  menu_items,
                  format_row_axis_value
                }}
              />
              {selected_view.search && (
                <TableSearchInput
                  view_search_config={selected_view.search}
                  table_state={table_state}
                  current_rows={data}
                  on_table_state_change={on_table_state_change}
                  on_client_filter_change={set_client_filter}
                  on_highlights_change={set_local_highlights}
                />
              )}
              {row_grain_options &&
                row_grain_options.length > 0 &&
                on_row_grain_change && (
                  <TableSegmentedSelect
                    value={(table_state.row_grain || ['player'])[0]}
                    options={row_grain_options}
                    on_change={on_row_grain_change}
                    label={row_grain_label}
                    tooltip={row_grain_tooltip}
                    aria_label={row_grain_label || 'Row grain'}
                  />
                )}
              <div
                className={get_string_from_object({
                  'table-controls-container': true,
                  'rank-aggregation-controls-visible': !disable_rank_aggregation
                })}>
                {!disable_rank_aggregation && (
                  <TableRankAggregationControls
                    {...{
                      table_state,
                      on_table_state_change,
                      all_columns: memoized_visible_columns, // TODO
                      rank_aggregation_presets
                    }}
                  />
                )}
                {!table_state?.disable_column_controls && (
                  <TableColumnControls
                    {...{
                      table_state,
                      all_columns: memoized_visible_columns, // TODO
                      on_table_state_change,
                      prefix_columns,
                      column_controls_open
                    }}
                  />
                )}
                <TableFilterControls
                  {...{
                    filter_controls_open,
                    set_filter_controls_open,
                    table_state,
                    on_table_state_change,
                    all_columns: memoized_visible_columns // TODO
                  }}
                />
                {!disable_row_axes &&
                  table_state_columns.some(
                    (col) => col.row_axes && col.row_axes.length > 0
                  ) && (
                    <TableRowAxesControls
                      {...{
                        table_state,
                        on_table_state_change,
                        table_state_columns,
                        all_columns,
                        row_axes_label,
                        no_row_axes_available_label
                      }}
                    />
                  )}
                <div className='table-top-lead-buttons-container'>
                  {is_view_state_saveable && (
                    <>
                      {Boolean(saved_table_state) && (
                        <div
                          className='table-top-lead-button discard'
                          onClick={discard_table_state_changes}>
                          Reset
                        </div>
                      )}
                      {is_selected_view_editable ? (
                        <div
                          className='table-top-lead-button save'
                          onClick={save_table_state_change}>
                          Save
                        </div>
                      ) : (
                        <Tooltip
                          title='Duplicate this view to save your changes'
                          placement='top'
                          enterDelay={700}
                          enterNextDelay={300}>
                          <span>
                            <div className='table-top-lead-button save -disabled'>
                              Save
                            </div>
                          </span>
                        </Tooltip>
                      )}
                    </>
                  )}
                  {scatter_x && scatter_y && (
                    <div
                      className='table-top-lead-button show-plot'
                      onClick={open_scatter_plot}>
                      Show Plot
                    </div>
                  )}
                  {bar_chart && (
                    <div
                      className='table-top-lead-button show-plot'
                      onClick={open_bar_chart}>
                      Show Bar Chart
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          {/* <div className='table-state-container'>{state_items}</div> */}
          <TableMetadata created_at={metadata?.created_at} />
        </div>
        {controls_extension && (
          <div className='table-controls-extension'>{controls_extension}</div>
        )}
        {selected_view.view_filters &&
          selected_view.view_filters.length > 0 && (
            <div
              className={get_string_from_object({
                'table-quick-filters': true,
                '-open': is_quick_filters_expanded
              })}>
              <div
                onClick={() =>
                  set_is_quick_filters_expanded(!is_quick_filters_expanded)
                }
                className='filters-expand-button'>
                {is_quick_filters_expanded ? 'Hide' : 'Quick Filters'}
                <KeyboardArrowDownIcon />
              </div>
              {is_quick_filters_expanded && (
                <div className='quick-filter-items'>{view_quick_filters}</div>
              )}
            </div>
          )}
        <div className='header'>
          {!is_view_empty && header_items}
          {show_average_row && (
            <TableAverageRow {...{ table, column_averages }} />
          )}
          {(effective_is_fetching_more || is_loading) && (
            <div className='table-loading-container'>
              <LinearProgress />
            </div>
          )}
        </div>
        {/* The body and footer both render only on a non-empty row set, so
            without this slot an empty table is a header over blank page with
            nothing saying why. The lib supplies the placement and leaves the
            copy to the consumer -- what an empty result MEANS is a consumer
            question (no columns picked yet, no rows matched, no access). */}
        {!is_loading && rows.length === 0 && empty_state && (
          <div className='table-empty-state'>{empty_state}</div>
        )}
        {/* While a read is in flight the body holds placeholder rows at the
            visible columns' widths, so the rows that land replace them in
            place instead of pushing the page down. */}
        {is_loading && !is_view_empty && <TableSkeletonRows table={table} />}
        {!is_loading && rows.length > 0 && (
          <div className='body'>{row_items}</div>
        )}
        {!is_loading && rows.length > 0 && (
          <div className='footer'>
            {/* Only the leaf group, which TanStack returns first for footers.
                The group rows above it hold nothing a footer renders -- every
                cell in them is a group header or a placeholder, both of which
                render null -- so they came out as empty rows that still took a
                row's height each and pushed the row-count metadata below the
                footer. */}
            <div className='row'>
              {table.getFooterGroups()[0]?.headers.map((footer, index) =>
                footer.isPlaceholder
                  ? null
                  : flexRender(footer.column.columnDef.footer, {
                      key: index,
                      ...footer.getContext(),
                      width: footer.column.getSize()
                    })
              )}
            </div>
            {total_row_count && (
              <div className='table-footer-metadata'>
                {data?.length < total_row_count
                  ? `${data?.length?.toLocaleString()} of ${total_row_count?.toLocaleString()} rows loaded`
                  : `${total_row_count?.toLocaleString()} total rows`}
              </div>
            )}
          </div>
        )}
      </div>
      {show_scatter_plot && scatter_x && scatter_y && (
        <ScatterPlotOverlay
          data={data}
          x_column={scatter_x.column}
          x_accessor_path={scatter_x.accessor_path}
          x_column_params={scatter_x.column_params}
          y_column={scatter_y.column}
          y_accessor_path={scatter_y.accessor_path}
          y_column_params={scatter_y.column_params}
          get_point_label={get_scatter_point_label}
          get_point_image={get_scatter_point_image}
          get_point_color={get_scatter_point_color}
          get_scatter_point_label_suffix={get_scatter_point_label_suffix}
          scatter_plot_options={table_state.scatter_plot_options || {}}
          on_scatter_plot_options_change={(next_options) =>
            on_table_state_change(
              {
                ...table_state,
                scatter_plot_options: next_options
              },
              { is_display_only_change: true }
            )
          }
          is_scatter_plot_point_label_enabled={
            is_scatter_plot_point_label_enabled
          }
          on_flip_scatter_axes={flip_scatter_axes}
          on_close={close_scatter_plot}
        />
      )}
      {show_bar_chart && bar_chart && (
        <BarChartOverlay
          data={data}
          column={bar_chart.column}
          accessor_path={bar_chart.accessor_path}
          get_label={get_bar_chart_label}
          get_image={get_bar_chart_image}
          get_color={get_bar_chart_color}
          footer_text={bar_chart_footer_text}
          bar_chart_options={table_state.bar_chart_options || {}}
          on_bar_chart_options_change={(next_options) =>
            on_table_state_change(
              {
                ...table_state,
                bar_chart_options: next_options
              },
              { is_display_only_change: true }
            )
          }
          on_close={close_bar_chart}
        />
      )}
    </table_context.Provider>
  )
}

Table.propTypes = {
  data: PropTypes.array,
  on_view_change: PropTypes.func,
  table_state: PropTypes.object,
  all_columns: PropTypes.object,
  selected_view: PropTypes.object,
  select_view: PropTypes.func,
  views: PropTypes.array,
  fetch_more: PropTypes.func,
  is_fetching: PropTypes.bool,
  is_fetching_more: PropTypes.bool,
  is_loading: PropTypes.bool,
  total_row_count: PropTypes.number,
  total_rows_fetched: PropTypes.number,
  delete_view: PropTypes.func,
  disable_rank_aggregation: PropTypes.bool,
  rank_aggregation_presets: PropTypes.array,
  style: PropTypes.object,
  percentiles: PropTypes.object,
  column_averages: PropTypes.object,
  disable_create_view: PropTypes.bool,
  disable_edit_view: PropTypes.bool,
  on_save_view: PropTypes.func,
  saved_table_state: PropTypes.object,
  on_revert_view: PropTypes.func,
  enable_duplicate_column_ids: PropTypes.bool,
  season_unavailable_column_ids: PropTypes.oneOfType([
    PropTypes.arrayOf(PropTypes.string),
    PropTypes.instanceOf(Set)
  ]),
  // Row axis id to the values its split column's header filter offers, as
  // plain values or `{ value, label }`. An axis absent here gets no filter.
  row_axis_values: PropTypes.objectOf(PropTypes.array),
  new_view_prefix_columns: PropTypes.array,
  shorten_url: PropTypes.func,
  share_link_pathname: PropTypes.string,
  is_selected_view_editable: PropTypes.bool,
  is_view_building: PropTypes.bool,
  table_username: PropTypes.string,
  reset_cache: PropTypes.func,
  get_export_api_url: PropTypes.func,
  get_scatter_point_label: PropTypes.func,
  get_scatter_point_image: PropTypes.func,
  get_scatter_point_color: PropTypes.func,
  get_scatter_point_label_suffix: PropTypes.func,
  is_scatter_plot_point_label_enabled: PropTypes.func,
  get_bar_chart_label: PropTypes.func,
  get_bar_chart_image: PropTypes.func,
  get_bar_chart_color: PropTypes.func,
  bar_chart_footer_text: PropTypes.string,
  metadata: PropTypes.object,
  disable_row_axes: PropTypes.bool,
  row_axes_label: PropTypes.string,
  format_row_axis_value: PropTypes.func,
  no_row_axes_available_label: PropTypes.string,
  enable_validation_warnings: PropTypes.bool,
  row_highlights: PropTypes.object,
  // Called with the row's data on a click or Enter. When set, a plain click on
  // a cell no longer copies its value; Alt-click still does.
  on_row_click: PropTypes.func,
  // Controlled selection: ids of the rows to mark selected, matched through
  // get_row_id(row_data).
  selected_row_ids: PropTypes.array,
  get_row_id: PropTypes.func,
  filter_controls_open: PropTypes.bool,
  set_filter_controls_open: PropTypes.func,
  controls_extension: PropTypes.node,
  empty_state: PropTypes.node,
  clear_local_cache: PropTypes.func,
  menu_items: PropTypes.arrayOf(
    PropTypes.shape({
      item_key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      title: PropTypes.string,
      is_checked: PropTypes.bool.isRequired,
      on_change: PropTypes.func.isRequired
    })
  ),
  row_grain_options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      tooltip: PropTypes.string
    })
  ),
  on_row_grain_change: PropTypes.func,
  row_grain_label: PropTypes.string,
  row_grain_tooltip: PropTypes.string,
  favorite_view_ids: PropTypes.object,
  tags_by_view_id: PropTypes.object,
  derive_auto_tags: PropTypes.func,
  on_toggle_favorite: PropTypes.func,
  on_add_user_tag: PropTypes.func,
  on_remove_user_tag: PropTypes.func,
  // The host's own rendering of the system views, in place of one flat row per
  // view. See TableViewController.
  render_system_views: PropTypes.func,
  // Sections the host lists itself in the view panel's rail, beside the
  // reader's own. See TableViewController.
  extra_view_sections: PropTypes.arrayOf(PropTypes.object)
}
