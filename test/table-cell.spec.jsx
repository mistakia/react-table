import './helpers/resolve-src-imports.js' // must precede any #src/* component import
import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import TableCell from '../src/table-cell/table-cell.js'
import { table_context } from '../src/table-context.js'

let _containers = []

const make_container = () => {
  const div = document.createElement('div')
  document.body.appendChild(div)
  _containers.push(div)
  return div
}

afterEach(async () => {
  for (const c of _containers) {
    if (c._react_root) {
      await act(async () => {
        c._react_root.unmount()
      })
    }
    c.remove()
  }
  _containers = []
})

// A percentile band that would color any in-band numeric value, used to prove a
// null cell is NOT colored while a real 0 is.
const percentile_band = { min: 0, p25: 5, p75: 10, max: 20 }

const render_cell = async ({
  value,
  columnDef = {},
  percentiles = {},
  tableState = { sort: [] },
  row_fields = {}
}) => {
  const column = {
    id: 'stat',
    columnDef: {
      id: 'stat',
      column_id: 'stat',
      index: 0,
      accessorKey: 'stat',
      ...columnDef
    },
    getSize: () => 100,
    parent: undefined
  }
  const table = {
    getAllLeafColumns: () => [column],
    getState: () => tableState,
    options: { meta: {} }
  }
  const row = { index: 0, original: { stat: value, ...row_fields } }
  const context_value = {
    sticky_left: () => 0,
    is_sticky_column: () => false,
    enable_duplicate_column_ids: false,
    percentiles
  }

  const container = make_container()
  await act(async () => {
    const root = createRoot(container)
    container._react_root = root
    root.render(
      React.createElement(
        table_context.Provider,
        { value: context_value },
        React.createElement(TableCell, {
          getValue: () => value,
          column,
          row,
          table
        })
      )
    )
  })
  return container
}

describe('TableCell null rendering', () => {
  it('renders a null cell blank when no render_null hook is set', async () => {
    const container = await render_cell({ value: null })
    expect(container.querySelector('.cell-content').textContent).to.equal('')
  })

  it('still renders a real 0', async () => {
    const container = await render_cell({ value: 0 })
    expect(container.querySelector('.cell-content').textContent).to.equal('0')
  })

  it('invokes columnDef.render_null for a null cell', async () => {
    const container = await render_cell({
      value: null,
      columnDef: { render_null: () => 'BYE' }
    })
    expect(container.querySelector('.cell-content').textContent).to.equal('BYE')
  })

  it('does not apply percentile color to a null cell', async () => {
    const container = await render_cell({
      value: null,
      percentiles: { stat: percentile_band }
    })
    expect(container.querySelector('.cell').style.backgroundColor).to.equal('')
  })
})

describe('TableCell justify_content', () => {
  it('applies columnDef.justify_content as the cell inline justify-content', async () => {
    const container = await render_cell({
      value: 'a long play description',
      columnDef: { justify_content: 'flex-start' }
    })
    expect(container.querySelector('.cell').style.justifyContent).to.equal(
      'flex-start'
    )
  })

  it('sets no inline justify-content without a declaration (the .cell rule centers)', async () => {
    const container = await render_cell({ value: 'text' })
    expect(container.querySelector('.cell').style.justifyContent).to.equal('')
  })
})

describe('TableCell with a sort-less table_state', () => {
  // Signal 129436: `Cannot read properties of undefined (reading 'find')` from
  // the react-table vendor chunk. A view whose table_state has no `sort` key --
  // e.g. one restored from a browser snapshot that predates a default, or a
  // prefix-only view -- reached `sort.find` with `sort` undefined and threw,
  // taking the whole page body down. `sort` is an optional state key
  // (table-state schema has no `required`), and every other read of it in the
  // library already guards with `|| []`; the cell did not.
  it('renders when table.getState() has no sort key', async () => {
    const container = await render_cell({ value: 'text', tableState: {} })
    expect(container.querySelector('.cell-content').textContent).to.equal(
      'text'
    )
  })

  it('treats an explicitly undefined sort the same way', async () => {
    const container = await render_cell({
      value: 'text',
      tableState: { sort: undefined }
    })
    expect(container.querySelector('.cell-content').textContent).to.equal(
      'text'
    )
  })

  it('still honors an empty sort array', async () => {
    const container = await render_cell({
      value: 'text',
      tableState: { sort: [] }
    })
    expect(container.querySelector('.cell-content').textContent).to.equal(
      'text'
    )
  })
})

describe('TableCell row axis value', () => {
  it('renders a split cell as its raw axis value when no formatter is set', async () => {
    const container = await render_cell({
      value: 2,
      columnDef: { is_split: true }
    })
    expect(container.querySelector('.cell-content').textContent).to.equal('2')
  })

  it('renders a split cell through columnDef.format_row_axis_value', async () => {
    const container = await render_cell({
      value: 2,
      columnDef: {
        is_split: true,
        format_row_axis_value: (row) => `POST ${row.stat}`
      }
    })
    expect(container.querySelector('.cell-content').textContent).to.equal(
      'POST 2'
    )
  })
})

describe('TableCell format_value', () => {
  // A record sorts and washes by its win percentage and reads as W-L-T: the
  // display changes, the value the wash and sort see does not.
  const record_column = {
    better: 'high',
    fixed: 1,
    instance_params: { team_game_metric: 'record' },
    format_value: ({ value, row, column_params, value_key }) =>
      column_params.team_game_metric === 'record'
        ? ['wins', 'losses', 'ties']
            .map((part) => row.original[`${value_key}_${part}`])
            .join('-')
        : value
  }
  const record_fields = { stat_wins: 12, stat_losses: 5, stat_ties: 0 }

  it('displays what format_value returns, reading sibling row fields and the instance params', async () => {
    const container = await render_cell({
      value: 0.7059,
      columnDef: record_column,
      row_fields: record_fields
    })
    expect(container.querySelector('.cell-content').textContent).to.equal(
      '12-5-0'
    )
  })

  it('hands format_value the raw number, not the fixed string', async () => {
    let received
    await render_cell({
      value: 0.7059,
      columnDef: {
        fixed: 1,
        format_value: ({ value }) => {
          received = value
          return 'x'
        }
      }
    })
    expect(received).to.equal(0.7059)
  })

  it('keeps the default display, fixed included, when format_value returns undefined', async () => {
    const container = await render_cell({
      value: 2.345,
      columnDef: { fixed: 1, format_value: () => undefined }
    })
    expect(container.querySelector('.cell-content').textContent).to.equal('2.3')
  })

  it('is not called for a null cell, which render_null still owns', async () => {
    let called = false
    const container = await render_cell({
      value: null,
      columnDef: {
        format_value: () => {
          called = true
          return 'x'
        },
        render_null: () => 'BYE'
      }
    })
    expect(called).to.equal(false)
    expect(container.querySelector('.cell-content').textContent).to.equal('BYE')
  })
})
