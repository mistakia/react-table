import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import Badge from '../../src/primitives/badge/index.js'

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

describe('Badge primitive', () => {
  it('wraps its child and pins the count over it', async () => {
    const { container } = await render(
      <Badge badge_content={3}>
        <button type='button'>Filters</button>
      </Badge>
    )
    const root = container.firstChild
    expect(root.classList.contains('rt-badge')).to.equal(true)
    expect(root.classList.contains('rt-badge--standalone')).to.equal(false)
    expect(root.querySelector('button').textContent).to.equal('Filters')
    expect(root.querySelector('.rt-badge__content').textContent).to.equal('3')
  })

  it('hides the count when it is 0 or null', async () => {
    for (const badge_content of [0, null, undefined, '']) {
      const { container } = await render(
        <Badge badge_content={badge_content}>
          <span>child</span>
        </Badge>
      )
      expect(container.querySelector('.rt-badge__content')).to.equal(null)
      expect(container.textContent).to.equal('child')
    }
  })

  it('renders standalone without a child and caps at max', async () => {
    const { container } = await render(<Badge badge_content={150} />)
    expect(
      container.firstChild.classList.contains('rt-badge--standalone')
    ).to.equal(true)
    expect(container.textContent).to.equal('99+')
  })
})
