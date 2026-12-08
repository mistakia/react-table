import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import Switch from '../../src/primitives/switch/index.js'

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

describe('Switch primitive', () => {
  it('renders a checkbox with role switch at the small size', async () => {
    const container = await render(<Switch defaultChecked={false} />)
    const input = container.querySelector('input')
    expect(input.getAttribute('type')).to.equal('checkbox')
    expect(input.getAttribute('role')).to.equal('switch')
    expect(container.firstChild.tagName).to.equal('SPAN')
    expect(
      container.firstChild.classList.contains('rt-switch--small')
    ).to.equal(true)
  })

  it('reports the new state through onChange', async () => {
    const seen = []
    const container = await render(
      <Switch
        label='Show zero values'
        defaultChecked={false}
        onChange={(event) => seen.push(event.target.checked)}
      />
    )
    expect(container.firstChild.tagName).to.equal('LABEL')
    await act(async () => container.querySelector('input').click())
    expect(seen).to.deep.equal([true])
  })
})
