import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import Select from '../../src/primitives/select/index.js'

let _roots = []

const render = async (element) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  _roots.push({ root, container })
  await act(async () => root.render(element))
  return container
}

afterEach(async () => {
  for (const { root, container } of _roots) {
    await act(async () => root.unmount())
    container.remove()
  }
  _roots = []
})

const choose = async (select, index) => {
  await act(async () => {
    select.value = String(index)
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

describe('Select primitive', () => {
  const options = [
    { value: 2024, label: '2024' },
    { value: 2025, label: '2025' },
    { value: null, label: 'Any', disabled: true }
  ]

  it('returns the chosen option typed value, not its string', async () => {
    const seen = []
    const container = await render(
      <Select
        label='Year'
        value={2024}
        options={options}
        on_change={(value) => seen.push(value)}
      />
    )
    const select = container.querySelector('select')
    expect(select.value).to.equal('0')
    await choose(select, 1)
    expect(seen).to.deep.equal([2025])
    expect(typeof seen[0]).to.equal('number')
    expect(container.querySelector('label').getAttribute('for')).to.equal(
      select.id
    )
  })

  it('marks a disabled option and shows a blank for an unknown value', async () => {
    const container = await render(
      <Select value={1999} options={options} on_change={() => {}} />
    )
    const select = container.querySelector('select')
    expect(select.value).to.equal('')
    const rendered = select.querySelectorAll('option')
    expect(rendered.length).to.equal(4)
    expect(rendered[3].disabled).to.equal(true)
  })

  it('spreads an aria-label onto the select', async () => {
    const container = await render(
      <Select
        aria-label='Season'
        value={2024}
        options={options}
        on_change={() => {}}
      />
    )
    expect(
      container.querySelector('select').getAttribute('aria-label')
    ).to.equal('Season')
  })
})
