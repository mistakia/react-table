import './helpers/resolve-src-imports.js' // must precede any #src/* component import
import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import FilterItem from '../src/table-filter-controls-filter-item/table-filter-controls-filter-item.js'
import TableRowAxesControls from '../src/table-row-axes-controls/table-row-axes-controls.js'
import { TABLE_DATA_TYPES } from '../src/constants.mjs'

let containers = []

const mount = async (element) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  containers.push({ container, root })
  await act(async () => root.render(element))
  return container
}

afterEach(async () => {
  for (const { container, root } of containers) {
    await act(async () => root.unmount())
    container.remove()
  }
  containers = []
})

const set_value = (el, value) => {
  const proto = Object.getPrototypeOf(el)
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
}

const render_filter_item = async ({ column_definition, where }) => {
  const calls = []
  const container = await mount(
    <FilterItem
      column_definition={column_definition}
      local_table_state={{ columns: [], where }}
      set_local_table_state={(next) => calls.push(next)}
      where_index={0}
      selected_where_indexes={[]}
      set_selected_where_indexes={() => {}}
    />
  )
  return { container, calls }
}

describe('FilterItem on the house primitives', () => {
  const number_column = {
    column_id: 'yards',
    column_title: 'Yards',
    data_type: TABLE_DATA_TYPES.NUMBER
  }

  it('lists the operators by label and emits the chosen operator value', async () => {
    const { container, calls } = await render_filter_item({
      column_definition: number_column,
      where: [{ column_id: 'yards', operator: '=', value: '10' }]
    })
    const select = container.querySelector(
      '.filter-item-operator-control select'
    )
    const labels = Array.from(select.options).map((o) => o.textContent)
    expect(labels).to.include('Equal to')
    expect(labels).to.include('Greater than')
    expect(select.options[select.selectedIndex].textContent).to.equal(
      'Equal to'
    )

    const index = labels.indexOf('Greater than')
    await act(async () => {
      set_value(select, String(index))
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(calls).to.have.length(1)
    expect(calls[0].where[0].operator).to.equal('>')
  })

  it('emits a typed value from the value field', async () => {
    const { container, calls } = await render_filter_item({
      column_definition: number_column,
      where: [{ column_id: 'yards', operator: '=', value: '' }]
    })
    const input = container.querySelector('.filter-item-value-control input')
    await act(async () => {
      set_value(input, '42')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(calls.at(-1).where[0].value).to.equal('42')
  })

  it('removes the filter from its remove button', async () => {
    const { container, calls } = await render_filter_item({
      column_definition: number_column,
      where: [{ column_id: 'yards', operator: '=', value: '1' }]
    })
    const button = container.querySelector('button[aria-label="Remove filter"]')
    await act(async () => button.click())
    expect(calls.at(-1).where).to.deep.equal([])
  })

  it('opens the value picker on the trigger and closes it on an outside click', async () => {
    const { container, calls } = await render_filter_item({
      column_definition: {
        column_id: 'team',
        column_title: 'Team',
        data_type: TABLE_DATA_TYPES.SELECT,
        column_values: ['BUF', 'KC']
      },
      where: [{ column_id: 'team', operator: '=', value: '' }]
    })
    const trigger = container.querySelector('.rt-value-picker-trigger')
    await act(async () => trigger.click())
    const popper = document.querySelector('.rt-popper.rt-value-picker-popper')
    expect(popper).to.not.equal(null)

    const option = Array.from(popper.querySelectorAll('*')).find(
      (el) => el.children.length === 0 && el.textContent === 'KC'
    )
    await act(async () => option.click())
    expect(calls.at(-1).where[0].value).to.equal('KC')

    // A single select closes on choice; reopen, then click away.
    await act(async () => trigger.click())
    expect(document.querySelector('.rt-value-picker-popper')).to.not.equal(null)
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
    await act(async () => document.body.click())
    expect(document.querySelector('.rt-value-picker-popper')).to.equal(null)
  })
})

describe('TableRowAxesControls on the house primitives', () => {
  it('toggles an axis from the combobox and applies it', async () => {
    const changes = []
    const table_state = { columns: ['yards'], row_axes: [] }
    const container = await mount(
      <TableRowAxesControls
        table_state={table_state}
        on_table_state_change={(next) => changes.push(next)}
        table_state_columns={[{ column_id: 'yards', row_axes: ['week'] }]}
        all_columns={{}}
      />
    )
    const toggle = container.querySelector('.table-expanding-control-button')
    await act(async () => toggle.click())

    const input = container.querySelector('input[role="combobox"]')
    await act(async () => input.click())
    const option = document.querySelector('[role="option"]')
    expect(option.querySelector('.rt-checkbox')).to.not.equal(null)
    await act(async () => option.click())
    // Kept open on select, and the option now reads as selected.
    expect(
      document.querySelector('[role="option"]').getAttribute('aria-selected')
    ).to.equal('true')

    const apply = container.querySelector('.controls-apply')
    await act(async () => apply.click())
    expect(changes.at(-1).row_axes).to.deep.equal(['week'])
  })
})
