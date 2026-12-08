import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import DateField, {
  today_local_date
} from '../../src/primitives/date-field/index.js'

let _roots = []

const render = async (element) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  _roots.push({ root, container })
  await act(async () => root.render(element))
  return { container, root }
}

afterEach(async () => {
  for (const { root, container } of _roots) {
    await act(async () => root.unmount())
    container.remove()
  }
  _roots = []
})

const type_into = async (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(input),
    'value'
  ).set
  await act(async () => {
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('DateField primitive', () => {
  it('renders a native date input holding a YYYY-MM-DD value', async () => {
    const { container } = await render(
      <DateField value='2025-09-07' onChange={() => {}} label='Date' />
    )
    const input = container.querySelector('input')
    expect(input.getAttribute('type')).to.equal('date')
    expect(input.value).to.equal('2025-09-07')
    expect(input.hasAttribute('max')).to.equal(false)
  })

  it('reports the new string, and null when cleared', async () => {
    const seen = []
    const { container } = await render(
      <DateField value='2025-09-07' onChange={(value) => seen.push(value)} />
    )
    const input = container.querySelector('input')
    await type_into(input, '2025-09-14')
    await type_into(input, '')
    expect(seen).to.deep.equal(['2025-09-14', null])
  })

  it('renders an empty input for a null value', async () => {
    const { container } = await render(
      <DateField value={null} onChange={() => {}} />
    )
    expect(container.querySelector('input').value).to.equal('')
  })

  it('sets max to the local date today when disable_future is set', async () => {
    const { container } = await render(
      <DateField value={null} onChange={() => {}} disable_future />
    )
    expect(container.querySelector('input').getAttribute('max')).to.equal(
      today_local_date()
    )
  })

  it('keeps an explicit max earlier than today and passes min', async () => {
    const { container } = await render(
      <DateField
        value={null}
        onChange={() => {}}
        disable_future
        min='2020-01-01'
        max='2021-12-31'
      />
    )
    const input = container.querySelector('input')
    expect(input.getAttribute('max')).to.equal('2021-12-31')
    expect(input.getAttribute('min')).to.equal('2020-01-01')
  })

  it('formats today from local calendar fields, not UTC', () => {
    expect(today_local_date(new Date(2026, 0, 5, 23, 30))).to.equal(
      '2026-01-05'
    )
  })
})
