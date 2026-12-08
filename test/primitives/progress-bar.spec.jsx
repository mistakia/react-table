import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import ProgressBar from '../../src/primitives/progress-bar/index.js'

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

describe('ProgressBar primitive', () => {
  it('is an indeterminate progressbar without a value', async () => {
    const { container } = await render(<ProgressBar label='Loading rows' />)
    const bar = container.firstChild
    expect(bar.getAttribute('role')).to.equal('progressbar')
    expect(bar.getAttribute('aria-label')).to.equal('Loading rows')
    expect(bar.hasAttribute('aria-valuenow')).to.equal(false)
    expect(bar.classList.contains('rt-progress-bar--indeterminate')).to.equal(
      true
    )
  })

  it('reports and draws a clamped value', async () => {
    const { container } = await render(<ProgressBar value={140} />)
    const bar = container.firstChild
    expect(bar.getAttribute('aria-valuenow')).to.equal('100')
    expect(bar.querySelector('.rt-progress-bar__bar').style.width).to.equal(
      '100%'
    )
  })
})
