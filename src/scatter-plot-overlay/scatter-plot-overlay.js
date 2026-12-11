import React from 'react'
import PropTypes from 'prop-types'
import Highcharts from 'highcharts'
import HighchartsReact from 'highcharts-react-official'
import './scatter-plot-overlay.styl'
import { student_t_two_tailed_p_value } from '../utils/student-t-p-value.js'
import ScatterPlotSettingsPanel from './scatter-plot-settings-panel'
import { resolve_point_color } from './scatter-plot-point-color-utils.js'
import {
  build_scatter_data_labels,
  SCATTER_LABEL_FONT_SIZE
} from './scatter-plot-data-labels.js'
import {
  build_tier_series,
  clip_oriented_tier_segment
} from './scatter-plot-tier-overlay.js'
import {
  build_cluster_series,
  derive_scatter_clusters
} from './scatter-plot-clusters.js'
import ScatterPlotClusterSummary from './scatter-plot-cluster-summary.js'
import { format_column_params } from '../utils/format-column-params.js'
import { resolve_field } from '../utils/resolve-table-state-columns.js'
import { export_chart_png } from '../utils/export-chart-png.js'
import { resolve_chart_colors } from '../utils/chart-colors.js'
import { with_alpha } from '../utils/resolve-token-color.js'
import { use_host_theme } from '../utils/use-host-theme.js'
// highcharts-more supplies the polygon series used for cluster regions.
import 'highcharts/highcharts-more'
// Highcharts 12: exporting modules self-compose at import time; no initializer call.
import 'highcharts/modules/exporting'
import 'highcharts/modules/offline-exporting'

const get_trend_line = (x_values, y_values) => {
  const n = x_values.length
  const sum_x = x_values.reduce((a, b) => a + b, 0)
  const sum_y = y_values.reduce((a, b) => a + b, 0)
  const sum_xy = x_values.reduce((sum, x, i) => sum + x * y_values[i], 0)
  const sum_xx = x_values.reduce((sum, x) => sum + x * x, 0)

  const slope = (n * sum_xy - sum_x * sum_y) / (n * sum_xx - sum_x * sum_x)
  const intercept = (sum_y - slope * sum_x) / n

  const min_x = Math.min(...x_values)
  const max_x = Math.max(...x_values)

  return [
    [min_x, min_x * slope + intercept],
    [max_x, max_x * slope + intercept]
  ]
}

const calculate_regression_stats = ({ x_values, y_values }) => {
  const sample_size = x_values.length
  const sum_x = x_values.reduce((acc, val) => acc + val, 0)
  const sum_y = y_values.reduce((acc, val) => acc + val, 0)
  const sum_xy = x_values.reduce((sum, x, i) => sum + x * y_values[i], 0)
  const sum_x_squared = x_values.reduce((sum, x) => sum + x * x, 0)

  const regression_slope =
    (sample_size * sum_xy - sum_x * sum_y) /
    (sample_size * sum_x_squared - sum_x * sum_x)
  const regression_intercept = (sum_y - regression_slope * sum_x) / sample_size

  const y_mean = sum_y / sample_size
  const total_sum_squares = y_values.reduce(
    (sum, y) => sum + Math.pow(y - y_mean, 2),
    0
  )
  const residual_sum_squares = y_values.reduce((sum, y, i) => {
    const predicted_y = regression_slope * x_values[i] + regression_intercept
    return sum + Math.pow(y - predicted_y, 2)
  }, 0)
  const r_squared = 1 - residual_sum_squares / total_sum_squares

  // Degrees of freedom and error calculations
  const degrees_of_freedom = sample_size - 2
  const mean_squared_error = residual_sum_squares / degrees_of_freedom
  const standard_error_slope = Math.sqrt(
    mean_squared_error / (sum_x_squared - (sum_x * sum_x) / sample_size)
  )
  const t_statistic = regression_slope / standard_error_slope

  const p_value = student_t_two_tailed_p_value(t_statistic, degrees_of_freedom)

  return {
    slope: regression_slope,
    intercept: regression_intercept,
    r_squared,
    p_value,
    t_stat: t_statistic
  }
}

const format_stat_value = ({ value, threshold = 0.0001 }) => {
  return Math.abs(value) < threshold ? value.toExponential(4) : value.toFixed(4)
}

const calculate_std_dev = (values, mean) => {
  const sum_sq = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0)
  return Math.sqrt(sum_sq / values.length)
}

const build_mean_plot_line = ({ enabled, value, color }) => {
  if (!enabled) return []
  return [
    {
      color: with_alpha(color, 0.8),
      dashStyle: 'dash',
      value,
      width: 1,
      label: {
        text: `avg ${value.toFixed(2)}`,
        align: 'left',
        style: {
          color: with_alpha(color, 0.9),
          fontSize: '11px',
          fontWeight: 'bold'
        }
      }
    }
  ]
}

const build_reference_plot_lines = ({ reference_lines, axis }) =>
  (reference_lines || [])
    .filter((line) => line.axis === axis && isFinite(line.value))
    .map((line) => ({
      value: line.value,
      color: line.color,
      width: 1,
      dashStyle: 'Dash',
      label: {
        text: line.label,
        style: { color: line.color }
      }
    }))

export { resolve_point_color } from './scatter-plot-point-color-utils.js'
export { build_scatter_data_labels } from './scatter-plot-data-labels.js'

// Recompute tier line endpoints against the chart's *current* axis extremes
// so the dotted tier guides extend through any visible padding and follow the
// user when they zoom into a sub-region. Identifies tier series by the
// custom.tier_k field stamped on them in build_tier_series.
//
// Guarded against re-entry and against thrashing when extremes haven't moved.
// Called only from `load` and `axis.afterSetExtremes` — never from the chart's
// generic `redraw` event, since setData will itself trigger a redraw and
// looping there hangs the page.
const refit_tier_segments_to_axes = (chart) => {
  if (!chart || !chart.xAxis || !chart.yAxis) return
  if (chart._tier_refit_running) return
  const x_axis = chart.xAxis[0]
  const y_axis = chart.yAxis[0]
  if (!x_axis || !y_axis) return
  const { min: x_min, max: x_max } = x_axis.getExtremes()
  const { min: y_min, max: y_max } = y_axis.getExtremes()
  if (
    !isFinite(x_min) ||
    !isFinite(x_max) ||
    !isFinite(y_min) ||
    !isFinite(y_max)
  ) {
    return
  }

  const last = chart._tier_refit_last_bounds
  if (
    last &&
    last.x_min === x_min &&
    last.x_max === x_max &&
    last.y_min === y_min &&
    last.y_max === y_max
  ) {
    return
  }

  chart._tier_refit_running = true
  try {
    let any_changed = false
    chart.series.forEach((series) => {
      const custom = series.userOptions?.custom
      const k = custom?.tier_k
      if (typeof k !== 'number') return

      const segment = clip_oriented_tier_segment({
        k,
        x_min,
        x_max,
        y_min,
        y_max,
        x_sign: custom.tier_x_sign ?? 1,
        y_sign: custom.tier_y_sign ?? 1
      })
      series.setData(segment || [], false)
      any_changed = true
    })

    chart._tier_refit_last_bounds = { x_min, x_max, y_min, y_max }
    if (any_changed) chart.redraw(false)
  } finally {
    chart._tier_refit_running = false
  }
}

const ScatterPlotOverlay = ({
  data,
  x_column,
  y_column,
  x_accessor_path,
  x_column_params,
  y_accessor_path,
  y_column_params,
  get_point_label,
  on_close,
  get_point_image = null,
  get_point_color = null,
  get_scatter_point_label_suffix = null,
  is_scatter_plot_point_label_enabled = () => true,
  scatter_plot_options = {},
  on_scatter_plot_options_change = null,
  on_flip_scatter_axes = null,
  logo_size_ratio = 3
}) => {
  const logo_size = SCATTER_LABEL_FONT_SIZE * logo_size_ratio

  const [local_scatter_plot_options, set_local_scatter_plot_options] =
    React.useState(() => scatter_plot_options || {})

  // Parents commonly pass a fresh object literal each render. Keying the
  // mirror effect on the serialized content lets React's primitive dep
  // equality skip both the effect body and the state update when nothing
  // has actually changed, without clobbering pending optimistic edits.
  const scatter_plot_options_serialized = JSON.stringify(
    scatter_plot_options || {}
  )
  React.useEffect(() => {
    set_local_scatter_plot_options(scatter_plot_options || {})
  }, [scatter_plot_options_serialized])

  const x_axis_base =
    x_column.short_label || x_column.header_label || x_column.name || 'X Axis'
  const y_axis_base =
    y_column.short_label || y_column.header_label || y_column.name || 'Y Axis'

  const x_short = format_column_params({
    column_def: x_column,
    column_state_params: x_column_params,
    variant: 'short',
    exclude_defaults: true
  })
  const y_short = format_column_params({
    column_def: y_column,
    column_state_params: y_column_params,
    variant: 'short',
    exclude_defaults: true
  })
  const x_long = format_column_params({
    column_def: x_column,
    column_state_params: x_column_params,
    variant: 'long',
    exclude_defaults: true
  })
  const y_long = format_column_params({
    column_def: y_column,
    column_state_params: y_column_params,
    variant: 'long',
    exclude_defaults: true
  })

  const x_label_computed = x_short ? `${x_axis_base} (${x_short})` : x_axis_base
  const y_label_computed = y_short ? `${y_axis_base} (${y_short})` : y_axis_base
  const x_label =
    local_scatter_plot_options.custom_x_axis_title || x_label_computed
  const y_label =
    local_scatter_plot_options.custom_y_axis_title || y_label_computed

  const has_subtitle = Boolean(x_long || y_long)

  // Filter out rows whose x or y value is null/undefined, zero, or non-finite.
  // Zero and null cluster against the axis edges and visually swamp the chart;
  // doing the filter once here keeps means, regression, tier cuts, and rendered
  // points in sync.
  const {
    filtered_data,
    x_values,
    y_values,
    x_average,
    y_average,
    x_std_dev,
    y_std_dev
  } = React.useMemo(() => {
    const filtered = data.filter((row) => {
      const xv = row[x_accessor_path]
      const yv = row[y_accessor_path]
      if (xv == null || yv == null) return false
      const x = Number(xv)
      const y = Number(yv)
      if (!isFinite(x) || !isFinite(y)) return false
      if (x === 0 || y === 0) return false
      return true
    })
    const xs = filtered.map((row) => Number(row[x_accessor_path]))
    const ys = filtered.map((row) => Number(row[y_accessor_path]))
    const x_avg = xs.reduce((sum, x) => sum + x, 0) / xs.length
    const y_avg = ys.reduce((sum, y) => sum + y, 0) / ys.length
    return {
      filtered_data: filtered,
      x_values: xs,
      y_values: ys,
      x_average: x_avg,
      y_average: y_avg,
      x_std_dev: calculate_std_dev(xs, x_avg),
      y_std_dev: calculate_std_dev(ys, y_avg)
    }
  }, [data, x_accessor_path, y_accessor_path])

  const is_outlier = (x, y) => {
    const x_distance = Math.abs(x - x_average) / (x_std_dev || 1)
    const y_distance = Math.abs(y - y_average) / (y_std_dev || 1)
    const combined_distance = Math.sqrt(
      x_distance * x_distance + y_distance * y_distance
    )
    return combined_distance > 1.0
  }

  const [show_regression, set_show_regression] = React.useState(false)
  const [regression_stats, set_regression_stats] = React.useState(null)

  // Ref to the live Highcharts chart instance, captured via chart.events.load.
  const chart_instance_ref = React.useRef(null)

  // Read from local state so settings-panel changes take effect immediately without a prop change.
  const point_color_mode = local_scatter_plot_options?.point_color_mode

  const handle_scatter_plot_options_change = (next_options) => {
    set_local_scatter_plot_options(next_options)
    if (on_scatter_plot_options_change) {
      on_scatter_plot_options_change(next_options)
    }
  }

  const handle_download_png = () => {
    export_chart_png(chart_instance_ref.current)
  }

  // A column declares `better` ('high', 'low' or 'none'), possibly as a
  // function of its params. A 'low' column (less is the row subject's good
  // news) renders on a reversed axis, so better is always up and to the
  // right, and the tier grid orients to match. An axis with no better end
  // gets no tier grid, since the grid claims one corner is best.
  const x_better = resolve_field(x_column.better, x_column_params || {})
  const y_better = resolve_field(y_column.better, y_column_params || {})
  const x_reversed = x_better === 'low'
  const y_reversed = y_better === 'low'
  const is_tier_grid_meaningful = x_better !== 'none' && y_better !== 'none'

  // Highcharts takes resolved colours, so they are read again when the host's
  // theme changes, and the chart is keyed to the theme below.
  const theme = use_host_theme()
  const colors = React.useMemo(() => resolve_chart_colors(), [theme])

  const show_tier_grid =
    local_scatter_plot_options.show_tier_grid && is_tier_grid_meaningful
  const tier_series = React.useMemo(
    () =>
      show_tier_grid
        ? build_tier_series({
            x_values,
            y_values,
            x_reversed,
            y_reversed,
            guide_color: colors.tier_guide
          })
        : [],
    [x_values, y_values, x_reversed, y_reversed, show_tier_grid, colors]
  )
  const { cluster_method, cluster_count, natural_breaks_axis, cluster_names } =
    local_scatter_plot_options
  const cluster_names_serialized = JSON.stringify(cluster_names || null)
  const cluster_result = React.useMemo(
    () =>
      derive_scatter_clusters({
        x_values,
        y_values,
        x_reversed,
        y_reversed,
        x_label: x_axis_base,
        y_label: y_axis_base,
        scatter_plot_options: {
          cluster_method,
          cluster_count,
          natural_breaks_axis,
          cluster_names
        },
        palette: colors.clusters
      }),
    [
      x_values,
      y_values,
      x_reversed,
      y_reversed,
      x_axis_base,
      y_axis_base,
      cluster_method,
      cluster_count,
      natural_breaks_axis,
      cluster_names_serialized,
      colors
    ]
  )
  const cluster_color_mode = point_color_mode === 'cluster'
  // Logo markers ignore point.color, so a halo carries cluster membership.
  const show_halos = cluster_color_mode && Boolean(get_point_image)
  const cluster_series = React.useMemo(() => {
    if (!cluster_result) return []
    const halo_radii = show_halos
      ? filtered_data.map((row) => {
          const image_data = get_point_image({ row, logo_size })
          if (!image_data) return 5
          const size = Math.max(image_data.width || 32, image_data.height || 32)
          return size / 2 + 3
        })
      : []
    return build_cluster_series({
      clusters: cluster_result.clusters,
      x_values,
      y_values,
      assignments: cluster_result.assignments,
      show_cluster_regions:
        local_scatter_plot_options.show_cluster_regions !== false,
      show_halos,
      halo_radii,
      surface: colors.halo,
      label_ink: colors.label
    })
  }, [
    cluster_result,
    local_scatter_plot_options.show_cluster_regions,
    show_halos,
    filtered_data,
    get_point_image,
    logo_size,
    colors
  ])

  React.useEffect(() => {
    if (show_regression) {
      // x_values / y_values are derived from the scatter data series only,
      // so tier series are already excluded from the regression computation.
      set_regression_stats(calculate_regression_stats({ x_values, y_values }))
    }
  }, [show_regression])

  // Add ESC key handler to close the overlay
  React.useEffect(() => {
    const handle_key_down = (event) => {
      if (event.key === 'Escape') {
        on_close()
      }
    }

    document.addEventListener('keydown', handle_key_down)

    return () => {
      document.removeEventListener('keydown', handle_key_down)
    }
  }, [on_close])

  const labels_enabled = is_scatter_plot_point_label_enabled({ rows: data })

  const font_family = local_scatter_plot_options.font_family || null

  const options = {
    chart: {
      type: 'scatter',
      zoomType: 'xy',
      height: 600,
      ...(font_family ? { style: { fontFamily: font_family } } : {}),
      events: {
        load: function () {
          chart_instance_ref.current = this
          refit_tier_segments_to_axes(this)
        }
      }
    },
    title: {
      text:
        local_scatter_plot_options.custom_title ||
        `${x_axis_base} vs ${y_axis_base}`
    },
    subtitle: (() => {
      if (local_scatter_plot_options.custom_subtitle) {
        return {
          text: local_scatter_plot_options.custom_subtitle,
          style: { fontSize: '10px', fontWeight: 'normal' }
        }
      }
      if (has_subtitle) {
        const lines = []
        if (x_long) lines.push(`X: ${x_long}`)
        if (y_long) lines.push(`Y: ${y_long}`)
        return {
          text: lines.join('<br/>'),
          style: { fontSize: '10px', fontWeight: 'normal' }
        }
      }
      return undefined
    })(),
    xAxis: {
      title: {
        text: x_label
      },
      reversed: x_reversed,
      gridLineWidth: 1,
      events: {
        afterSetExtremes: function () {
          refit_tier_segments_to_axes(this.chart)
        }
      },
      plotLines: [
        ...build_mean_plot_line({
          enabled: local_scatter_plot_options.show_x_mean_line !== false,
          value: x_average,
          color: colors.mean
        }),
        ...build_reference_plot_lines({
          reference_lines: local_scatter_plot_options.reference_lines,
          axis: 'x'
        })
      ]
    },
    yAxis: {
      title: {
        text: y_label
      },
      reversed: y_reversed,
      events: {
        afterSetExtremes: function () {
          refit_tier_segments_to_axes(this.chart)
        }
      },
      plotLines: [
        ...build_mean_plot_line({
          enabled: local_scatter_plot_options.show_y_mean_line !== false,
          value: y_average,
          color: colors.mean
        }),
        ...build_reference_plot_lines({
          reference_lines: local_scatter_plot_options.reference_lines,
          axis: 'y'
        })
      ]
    },
    tooltip: {
      formatter: function () {
        const point_label = get_point_label(this.point.options.original_data)
        const cluster_name = this.point.options.cluster_name
        const cluster_line = cluster_name ? `<br/>Group: ${cluster_name}` : ''
        return `<b>${point_label}</b><br/>${x_label}: ${this.x}<br/>${y_label}: ${this.y}${cluster_line}`
      },
      style: {
        zIndex: 1000
      }
    },
    legend: {
      enabled: false
    },
    plotOptions: {
      scatter: {
        dataLabels: build_scatter_data_labels({
          labels_enabled,
          show_all_labels: Boolean(local_scatter_plot_options.show_all_labels),
          get_scatter_point_label_suffix,
          font_family
        }),
        marker: {
          radius: 5,
          fillOpacity: 0.6,
          states: {
            hover: {
              enabled: true,
              lineColor: colors.point_hover
            }
          }
        },
        states: {
          hover: {
            marker: {
              enabled: false
            }
          }
        }
      }
    },
    // Scatter must stay at series index 0. Highcharts' index-based series.update
    // path (used by HighchartsReact on options change) loses the per-point
    // marker.symbol = url(...) config when the scatter series shifts position
    // as tier_series toggles. Keeping scatter first preserves the logos.
    series: [
      {
        id: 'scatter-plot-points',
        type: 'scatter',
        color: with_alpha(colors.point, 0.5),
        // Above cluster regions and halos, below centroid markers.
        zIndex: 2,
        data: filtered_data.map((row, index) => {
          const x = Number(row[x_accessor_path])
          const y = Number(row[y_accessor_path])
          const point = {
            x,
            y,
            label: get_point_label(row),
            original_data: row,
            is_outlier: is_outlier(x, y)
          }

          // filtered_data and cluster_result.assignments share one index space.
          const cluster = cluster_result
            ? cluster_result.clusters[cluster_result.assignments[index]]
            : null
          if (cluster) point.cluster_name = cluster.name

          const resolved_color = resolve_point_color({
            row,
            point_color_mode,
            get_point_color,
            cluster_color: cluster?.color
          })
          if (resolved_color) {
            // Set marker fill color only. Data label color is handled via the series-level
            // dataLabels.color callback in build_scatter_data_labels, which reads this.point.color.
            // Per-point dataLabels objects would overwrite the series formatter and allowOverlap config.
            point.color = resolved_color
          }

          if (get_point_image) {
            const image_data = get_point_image({
              row,
              logo_size
            })
            if (image_data) {
              point.marker = {
                symbol: `url(${image_data.url})`,
                width: image_data.width || 32,
                height: image_data.height || 32
              }
            } else {
              point.marker = {
                symbol: 'circle',
                radius: 1,
                fillColor: resolved_color || colors.point,
                lineWidth: 1,
                lineColor: colors.point_edge
              }
            }
          }

          return point
        })
      },
      ...tier_series,
      ...cluster_series,
      show_regression && {
        type: 'line',
        name: 'Trend Line',
        data: get_trend_line(x_values, y_values),
        marker: {
          enabled: false
        },
        states: {
          hover: {
            lineWidth: 0
          }
        },
        enableMouseTracking: false,
        color: with_alpha(colors.regression, 0.5),
        lineWidth: 3
      }
    ].filter(Boolean),
    credits: {
      enabled: false
    },
    // Opt in explicitly so consumers that globally disable exporting (to keep
    // the burger menu off small/inline charts) still get the multi-format
    // export menu on this analytical overlay.
    exporting: {
      enabled: true
    }
  }

  // Backdrop click: only close when the click target is the overlay element
  // itself (the scrim), not a descendant. Replaces MUI ClickAwayListener.
  const handle_backdrop_click = (event) => {
    if (event.target === event.currentTarget) on_close()
  }

  return (
    <div className='scatter-plot-overlay' onMouseDown={handle_backdrop_click}>
      <div className='scatter-plot-container'>
        <button
          className='scatter-plot-close-button'
          type='button'
          onClick={on_close}
          aria-label='Close scatter plot'>
          &times;
        </button>
        <ScatterPlotSettingsPanel
          scatter_plot_options={local_scatter_plot_options}
          on_change={handle_scatter_plot_options_change}
          show_regression={show_regression}
          on_toggle_regression={() => set_show_regression(!show_regression)}
          on_download_png={handle_download_png}
          on_flip_scatter_axes={on_flip_scatter_axes}
          cluster_automatic_names={
            cluster_result
              ? cluster_result.clusters.map((cluster) => cluster.automatic_name)
              : []
          }
        />
        {/* Keyed to the theme so a theme change builds a new chart, which
            reads the global defaults a host re-applies with it (axis lines,
            title, tooltip); an update would take only the option colours. */}
        <HighchartsReact
          key={theme}
          highcharts={Highcharts}
          options={options}
        />
        {cluster_result &&
          local_scatter_plot_options.show_cluster_summary !== false && (
            <ScatterPlotClusterSummary
              cluster_result={cluster_result}
              x_label={x_label}
              y_label={y_label}
            />
          )}
        {cluster_method && !cluster_result && (
          <p className='cluster-summary-footer'>
            Not enough plotted points to form the requested groups.
          </p>
        )}
        {show_regression && regression_stats && (
          <div className='regression-stats'>
            <h4 className='regression-stats-title'>Regression statistics</h4>
            <dl className='regression-stats-grid'>
              <div className='regression-stat'>
                <dt>Slope</dt>
                <dd>{format_stat_value({ value: regression_stats.slope })}</dd>
              </div>
              <div className='regression-stat'>
                <dt>Y-intercept</dt>
                <dd>
                  {format_stat_value({ value: regression_stats.intercept })}
                </dd>
              </div>
              <div className='regression-stat'>
                <dt>R²</dt>
                <dd>
                  {format_stat_value({ value: regression_stats.r_squared })}
                </dd>
              </div>
              <div className='regression-stat'>
                <dt>p value</dt>
                <dd>
                  {format_stat_value({ value: regression_stats.p_value })}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </div>
  )
}

ScatterPlotOverlay.propTypes = {
  data: PropTypes.array.isRequired,
  x_column: PropTypes.object,
  y_column: PropTypes.object,
  x_column_params: PropTypes.object,
  y_column_params: PropTypes.object,
  x_accessor_path: PropTypes.string,
  y_accessor_path: PropTypes.string,
  get_point_label: PropTypes.func,
  on_close: PropTypes.func.isRequired,
  get_point_image: PropTypes.func,
  get_point_color: PropTypes.func,
  get_scatter_point_label_suffix: PropTypes.func,
  is_scatter_plot_point_label_enabled: PropTypes.func,
  scatter_plot_options: PropTypes.object,
  on_scatter_plot_options_change: PropTypes.func,
  on_flip_scatter_axes: PropTypes.func,
  logo_size_ratio: PropTypes.number
}

export default ScatterPlotOverlay
