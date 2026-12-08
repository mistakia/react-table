import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act, useState } from 'react'
import { createRoot } from 'react-dom/client'

import Checkbox from '../../src/primitives/checkbox/index.js'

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

describe('Checkbox primitive', () => {
  it('toggles a controlled checked state through onChange', async () => {
    const seen = []
    function Controlled() {
      const [checked, set_checked] = useState(false)
      return (
        <Checkbox
          checked={checked}
          onChange={(event) => {
            seen.push(event.target.checked)
            set_checked(event.target.checked)
          }}
        />
      )
    }
    const { container } = await render(<Controlled />)
    const input = container.querySelector('input')
    expect(input.getAttribute('type')).to.equal('checkbox')
    expect(input.checked).to.equal(false)
    await act(async () => input.click())
    expect(seen).to.deep.equal([true])
    expect(input.checked).to.equal(true)
  })

  it('sets and clears the indeterminate property', async () => {
    const { container, root } = await render(<Checkbox indeterminate />)
    const input = container.querySelector('input')
    expect(input.indeterminate).to.equal(true)
    await act(async () => root.render(<Checkbox indeterminate={false} />))
    expect(input.indeterminate).to.equal(false)
  })

  it('wraps the box in a label when one is given', async () => {
    const { container } = await render(
      <Checkbox label='Exclude' className='extra' />
    )
    const label = container.querySelector('label')
    expect(label.classList.contains('rt-checkbox-label')).to.equal(true)
    expect(label.classList.contains('extra')).to.equal(true)
    expect(label.textContent).to.equal('Exclude')
    expect(label.querySelector('input[type="checkbox"]')).to.not.equal(null)
  })

  it('is read-only when given checked without onChange', async () => {
    const { container } = await render(<Checkbox checked />)
    const input = container.querySelector('input')
    expect(input.readOnly).to.equal(true)
    expect(input.checked).to.equal(true)
    expect(
      container
        .querySelector('.rt-checkbox')
        .classList.contains('rt-checkbox--small')
    ).to.equal(true)
  })
})
