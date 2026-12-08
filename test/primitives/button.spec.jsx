import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act, createRef } from 'react'
import { createRoot } from 'react-dom/client'

import Button from '../../src/primitives/button/index.js'
import IconButton from '../../src/primitives/icon-button/index.js'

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

describe('Button primitive', () => {
  it('renders a native button of type button with its label', async () => {
    const container = await render(<Button>Save</Button>)
    const button = container.querySelector('button')
    expect(button.getAttribute('type')).to.equal('button')
    expect(button.textContent).to.equal('Save')
    expect(button.className).to.equal('rt-button')
  })

  it('maps each variant to its button.styl class', async () => {
    const container = await render(
      <>
        <Button variant='subtle'>Cancel</Button>
        <Button variant='primary'>Save</Button>
      </>
    )
    const [subtle, primary] = container.querySelectorAll('button')
    expect(subtle.classList.contains('rt-button--subtle')).to.equal(true)
    expect(primary.classList.contains('rt-button--primary')).to.equal(true)
  })

  it('calls onClick, forwards its ref and does not submit a form', async () => {
    const ref = createRef()
    let clicks = 0
    let submits = 0
    const container = await render(
      <form
        onSubmit={(event) => {
          event.preventDefault()
          submits += 1
        }}>
        <Button ref={ref} onClick={() => (clicks += 1)}>
          Go
        </Button>
      </form>
    )
    await act(async () => container.querySelector('button').click())
    expect(clicks).to.equal(1)
    expect(submits).to.equal(0)
    expect(ref.current).to.equal(container.querySelector('button'))
  })
})

describe('IconButton primitive', () => {
  it('renders a button of type button named by its aria-label', async () => {
    const container = await render(
      <IconButton aria-label='Close'>
        <span>x</span>
      </IconButton>
    )
    const button = container.querySelector('button')
    expect(button.getAttribute('type')).to.equal('button')
    expect(button.getAttribute('aria-label')).to.equal('Close')
    expect(button.classList.contains('rt-icon-button--small')).to.equal(true)
    expect(button.querySelector('span').textContent).to.equal('x')
  })
})
