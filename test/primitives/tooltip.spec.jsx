import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act, forwardRef } from 'react'
import { createRoot } from 'react-dom/client'
import PropTypes from 'prop-types'

import Tooltip from '../../src/primitives/tooltip/index.js'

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

// React's onMouseEnter is synthesised from mouseover/mouseout pairs.
const hover = (el) =>
  dispatch(
    el,
    new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body })
  )

const unhover = (el) =>
  dispatch(
    el,
    new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })
  )

afterEach(async () => {
  for (const { root, container } of roots) {
    await act(async () => root.unmount())
    container.remove()
  }
  roots = []
})

const bubble = () => document.querySelector('[role="tooltip"]')

describe('primitives/tooltip', () => {
  it('opens on hover with aria-describedby naming the bubble', async () => {
    const container = await render(
      <Tooltip title='Explains the button' enter_delay={0}>
        <button className='target'>target</button>
      </Tooltip>
    )
    const target = container.querySelector('.target')
    expect(bubble()).to.equal(null)
    expect(target.hasAttribute('aria-describedby')).to.equal(false)

    await hover(target)
    const el = bubble()
    expect(el).to.not.equal(null)
    expect(el.textContent).to.equal('Explains the button')
    expect(el.classList.contains('rt-tooltip')).to.equal(true)
    expect(container.contains(el)).to.equal(false)
    expect(target.getAttribute('aria-describedby')).to.equal(el.id)

    await unhover(target)
    expect(bubble()).to.equal(null)
  })

  it('waits enter_delay before opening', async () => {
    const container = await render(
      <Tooltip title='Later' enter_delay={20}>
        <span className='target'>target</span>
      </Tooltip>
    )
    await hover(container.querySelector('.target'))
    expect(bubble()).to.equal(null)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40))
    })
    expect(bubble()).to.not.equal(null)
  })

  it('closes on Escape', async () => {
    const container = await render(
      <Tooltip title='Closes' enter_delay={0}>
        <button className='target'>target</button>
      </Tooltip>
    )
    await hover(container.querySelector('.target'))
    expect(bubble()).to.not.equal(null)
    await dispatch(
      document,
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    )
    expect(bubble()).to.equal(null)
  })

  it('renders only the child for an empty title', async () => {
    for (const title of ['', null, undefined, false]) {
      const container = await render(
        <Tooltip title={title} enter_delay={0}>
          <button className='target'>target</button>
        </Tooltip>
      )
      const target = container.querySelector('.target')
      expect(container.children.length).to.equal(1)
      expect(container.firstElementChild).to.equal(target)
      await hover(target)
      expect(bubble()).to.equal(null)
      expect(target.hasAttribute('aria-describedby')).to.equal(false)
    }
  })

  it('clones a ref-taking child in place and merges className and the child ref', async () => {
    const child_ref = { current: null }
    const Forwarded = forwardRef(function Forwarded(props, ref) {
      return <div ref={ref} {...props} />
    })
    const container = await render(
      <Tooltip title='Merged' className='from-tooltip' enter_delay={0}>
        <Forwarded ref={child_ref} className='from-child'>
          child
        </Forwarded>
      </Tooltip>
    )
    const el = container.firstElementChild
    expect(el.className).to.equal('from-child from-tooltip')
    expect(child_ref.current).to.equal(el)
  })

  it('wraps a plain function component so its hover still reaches the tooltip', async () => {
    const Plain = ({ label }) => <span className='plain'>{label}</span>
    Plain.propTypes = { label: PropTypes.string }
    const container = await render(
      <Tooltip title='Wrapped' enter_delay={0}>
        <Plain label='plain' />
      </Tooltip>
    )
    expect(
      container.firstElementChild.classList.contains('rt-tooltip__anchor')
    ).to.equal(true)
    await hover(container.querySelector('.plain'))
    expect(bubble()).to.not.equal(null)
  })
})
