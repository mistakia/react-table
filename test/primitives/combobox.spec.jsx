import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import PropTypes from 'prop-types'

import Combobox from '../../src/primitives/combobox/index.js'

let roots = []

const render = async (element) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push({ root, container })
  await act(async () => {
    root.render(element)
  })
  return container
}

const dispatch = (el, event) =>
  act(async () => {
    el.dispatchEvent(event)
  })

const key_down = (el, key) =>
  dispatch(el, new KeyboardEvent('keydown', { key, bubbles: true }))

const click = (el) => dispatch(el, new MouseEvent('click', { bubbles: true }))

// React tracks a controlled input's value through the native setter, so a
// spec sets it there before firing `input`, as a keystroke would.
const type = (input, text) =>
  act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    ).set
    setter.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })

afterEach(async () => {
  for (const { root, container } of roots) {
    await act(async () => root.unmount())
    container.remove()
  }
  roots = []
})

const COLUMNS = [
  { id: 'passing_yards', label: 'Passing Yards' },
  { id: 'rushing_yards', label: 'Rushing Yards' },
  { id: 'receptions', label: 'Receptions' },
  { id: 'targets', label: 'Targets' }
]

function Harness({ multiple = false, initial, changes, ...props }) {
  const [value, set_value] = useState(initial ?? (multiple ? [] : null))
  return (
    <Combobox
      label='Column'
      options={COLUMNS}
      value={value}
      multiple={multiple}
      get_option_label={(option) => option.label}
      is_option_equal={(option, selected) => option.id === selected.id}
      onChange={(event, next) => {
        changes.push(next)
        set_value(next)
      }}
      {...props}
    />
  )
}

Harness.propTypes = {
  multiple: PropTypes.bool,
  initial: PropTypes.any,
  changes: PropTypes.array
}

const input_of = (container) => container.querySelector('[role="combobox"]')
const listbox = () => document.querySelector('[role="listbox"]')
const option_labels = () =>
  Array.from(document.querySelectorAll('[role="option"]')).map(
    (el) => el.textContent
  )
const active_option = (input) =>
  document.getElementById(input.getAttribute('aria-activedescendant'))

describe('primitives/combobox', () => {
  it('wires the combobox and listbox roles to each other', async () => {
    const changes = []
    const container = await render(<Harness changes={changes} />)
    const input = input_of(container)
    expect(input.getAttribute('aria-expanded')).to.equal('false')
    expect(listbox()).to.equal(null)

    await key_down(input, 'ArrowDown')
    expect(input.getAttribute('aria-expanded')).to.equal('true')
    expect(input.getAttribute('aria-controls')).to.equal(listbox().id)
    expect(container.querySelector('label').htmlFor).to.equal(input.id)
    expect(active_option(input).textContent).to.equal('Passing Yards')
    expect(listbox().closest('.rt-popper')).to.not.equal(null)
  })

  it('filters by label, case-insensitive, as the reader types', async () => {
    const changes = []
    const container = await render(<Harness changes={changes} />)
    const input = input_of(container)
    await type(input, 'YARDS')
    expect(option_labels()).to.deep.equal(['Passing Yards', 'Rushing Yards'])
    await type(input, 'zzz')
    expect(option_labels()).to.deep.equal([])
    expect(listbox().textContent).to.equal('No options')
  })

  it('selects with the arrows and Enter, then closes and shows the label', async () => {
    const changes = []
    const container = await render(<Harness changes={changes} />)
    const input = input_of(container)
    await key_down(input, 'ArrowDown')
    await key_down(input, 'ArrowDown')
    await key_down(input, 'ArrowDown')
    await key_down(input, 'ArrowUp')
    expect(active_option(input).textContent).to.equal('Rushing Yards')
    await key_down(input, 'End')
    expect(active_option(input).textContent).to.equal('Targets')
    await key_down(input, 'Home')
    expect(active_option(input).textContent).to.equal('Passing Yards')
    await key_down(input, 'ArrowDown')
    await key_down(input, 'Enter')
    expect(changes).to.deep.equal([COLUMNS[1]])
    expect(listbox()).to.equal(null)
    expect(input.value).to.equal('Rushing Yards')
  })

  it('selects the first match on Enter after typing', async () => {
    const changes = []
    const container = await render(<Harness changes={changes} />)
    const input = input_of(container)
    await type(input, 'rec')
    await key_down(input, 'Enter')
    expect(changes).to.deep.equal([COLUMNS[2]])
  })

  it('closes on Escape without selecting', async () => {
    const changes = []
    const container = await render(<Harness changes={changes} />)
    const input = input_of(container)
    await key_down(input, 'ArrowDown')
    await key_down(input, 'Escape')
    expect(listbox()).to.equal(null)
    expect(changes).to.deep.equal([])
  })

  it('skips a disabled option with the arrows and ignores a click on it', async () => {
    const changes = []
    const container = await render(
      <Harness
        changes={changes}
        get_option_disabled={(option) => option.id === 'rushing_yards'}
      />
    )
    const input = input_of(container)
    await key_down(input, 'ArrowDown')
    await key_down(input, 'ArrowDown')
    expect(active_option(input).textContent).to.equal('Receptions')
    const disabled = document.querySelectorAll('[role="option"]')[1]
    expect(disabled.getAttribute('aria-disabled')).to.equal('true')
    await click(disabled)
    expect(changes).to.deep.equal([])
    expect(listbox()).to.not.equal(null)
  })

  it('selects on click', async () => {
    const changes = []
    const container = await render(<Harness changes={changes} />)
    await click(input_of(container))
    await click(document.querySelectorAll('[role="option"]')[3])
    expect(changes).to.deep.equal([COLUMNS[3]])
  })

  it('adds chips in multiple mode, toggles a chosen option off, and Backspace removes the last', async () => {
    const changes = []
    const container = await render(
      <Harness changes={changes} multiple keep_open_on_select />
    )
    const input = input_of(container)
    await key_down(input, 'ArrowDown')
    await key_down(input, 'Enter')
    await key_down(input, 'ArrowDown')
    await key_down(input, 'Enter')
    const chips = () =>
      Array.from(container.querySelectorAll('.rt-combobox__chip-label')).map(
        (el) => el.textContent
      )
    expect(chips()).to.deep.equal(['Passing Yards', 'Rushing Yards'])
    expect(listbox().getAttribute('aria-multiselectable')).to.equal('true')
    const selected = Array.from(
      document.querySelectorAll('[role="option"][aria-selected="true"]')
    ).map((el) => el.textContent)
    expect(selected).to.deep.equal(['Passing Yards', 'Rushing Yards'])

    await key_down(input, 'Backspace')
    expect(chips()).to.deep.equal(['Passing Yards'])

    await click(container.querySelector('[aria-label="Remove Passing Yards"]'))
    expect(chips()).to.deep.equal([])
    expect(changes.at(-1)).to.deep.equal([])
  })

  it('does not remove a chip on Backspace while the input holds text', async () => {
    const changes = []
    const container = await render(
      <Harness changes={changes} multiple initial={[COLUMNS[0]]} />
    )
    const input = input_of(container)
    await type(input, 'r')
    await key_down(input, 'Backspace')
    expect(changes).to.deep.equal([])
  })

  it('keeps the list open after a selection only with keep_open_on_select', async () => {
    const changes = []
    const closing = await render(<Harness changes={changes} multiple />)
    await key_down(input_of(closing), 'ArrowDown')
    await key_down(input_of(closing), 'Enter')
    expect(listbox()).to.equal(null)

    const staying = await render(
      <Harness changes={changes} multiple keep_open_on_select />
    )
    await key_down(input_of(staying), 'ArrowDown')
    await key_down(input_of(staying), 'Enter')
    expect(listbox()).to.not.equal(null)
  })

  it('opens on focus only with open_on_focus', async () => {
    const changes = []
    const plain = await render(<Harness changes={changes} />)
    await act(async () => input_of(plain).focus())
    expect(listbox()).to.equal(null)
    await act(async () => input_of(plain).blur())

    const eager = await render(<Harness changes={changes} open_on_focus />)
    await act(async () => input_of(eager).focus())
    expect(listbox()).to.not.equal(null)
  })

  it('renders an option through render_option with its state', async () => {
    const changes = []
    const container = await render(
      <Harness
        changes={changes}
        initial={COLUMNS[0]}
        render_option={(option, { selected }) =>
          `${selected ? '[x]' : '[ ]'} ${option.label}`
        }
      />
    )
    await key_down(input_of(container), 'ArrowDown')
    expect(option_labels().slice(0, 2)).to.deep.equal([
      '[x] Passing Yards',
      '[ ] Rushing Yards'
    ])
  })
})
