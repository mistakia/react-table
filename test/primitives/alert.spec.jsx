import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import Alert from '../../src/primitives/alert/index.js'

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

describe('Alert primitive', () => {
  it('takes role alert for error and warning', async () => {
    for (const severity of ['error', 'warning']) {
      const { container } = await render(
        <Alert severity={severity}>Conflict</Alert>
      )
      const alert = container.firstChild
      expect(alert.getAttribute('role')).to.equal('alert')
      expect(alert.classList.contains(`rt-alert--${severity}`)).to.equal(true)
    }
  })

  it('takes role status for info and success', async () => {
    for (const severity of ['info', 'success']) {
      const { container } = await render(
        <Alert severity={severity}>Saved</Alert>
      )
      expect(container.firstChild.getAttribute('role')).to.equal('status')
    }
  })

  it('defaults to info and renders title, body and action', async () => {
    const { container } = await render(
      <Alert title='Heads up' action={<button type='button'>Undo</button>}>
        Body
      </Alert>
    )
    const alert = container.firstChild
    expect(alert.classList.contains('rt-alert--info')).to.equal(true)
    expect(alert.querySelector('.rt-alert__title').textContent).to.equal(
      'Heads up'
    )
    expect(alert.querySelector('.rt-alert__action button')).to.not.equal(null)
    expect(alert.textContent).to.contain('Body')
  })

  it('lets the caller override the role', async () => {
    const { container } = await render(
      <Alert severity='error' role='note'>
        x
      </Alert>
    )
    expect(container.firstChild.getAttribute('role')).to.equal('note')
  })
})
