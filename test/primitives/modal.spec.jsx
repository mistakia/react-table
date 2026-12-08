import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import PropTypes from 'prop-types'

import Modal from '../../src/primitives/modal/index.js'
import Popper from '../../src/primitives/popper/index.js'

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

const key_down = (el, key, init = {}) =>
  dispatch(el, new KeyboardEvent('keydown', { key, bubbles: true, ...init }))

afterEach(async () => {
  for (const { root, container } of roots) {
    await act(async () => root.unmount())
    container.remove()
  }
  roots = []
  document.body.style.overflow = ''
})

function Harness({ calls, children }) {
  const [open, set_open] = useState(false)
  return (
    <div>
      <button className='opener' onClick={() => set_open(true)}>
        open
      </button>
      <Modal
        open={open}
        aria-label='Example dialog'
        className='caller-class'
        on_close={(event) => {
          calls.push(event)
          set_open(false)
        }}>
        {children || (
          <>
            <button className='first'>first</button>
            <button className='last'>last</button>
          </>
        )}
      </Modal>
    </div>
  )
}

Harness.propTypes = {
  calls: PropTypes.array,
  children: PropTypes.node
}

const open_modal = async (container) => {
  const opener = container.querySelector('.opener')
  opener.focus()
  await dispatch(opener, new MouseEvent('click', { bubbles: true }))
  return opener
}

const panel = () => document.querySelector('[role="dialog"]')

describe('primitives/modal', () => {
  it('portals a labelled dialog, focuses it and locks the page scroll', async () => {
    const calls = []
    const container = await render(<Harness calls={calls} />)
    await open_modal(container)
    const el = panel()
    expect(el).to.not.equal(null)
    expect(container.contains(el)).to.equal(false)
    expect(el.getAttribute('aria-modal')).to.equal('true')
    expect(el.getAttribute('aria-label')).to.equal('Example dialog')
    expect(
      document.querySelector('.rt-modal').classList.contains('caller-class')
    ).to.equal(true)
    expect(document.activeElement).to.equal(el)
    expect(document.body.style.overflow).to.equal('hidden')
  })

  it('calls on_close on Escape and returns focus to the opener', async () => {
    const calls = []
    const container = await render(<Harness calls={calls} />)
    const opener = await open_modal(container)
    await key_down(panel().querySelector('.first'), 'Escape')
    expect(calls.length).to.equal(1)
    expect(panel()).to.equal(null)
    expect(document.activeElement).to.equal(opener)
    expect(document.body.style.overflow).to.equal('')
  })

  it('calls on_close on a scrim click but not on a panel click', async () => {
    const calls = []
    const container = await render(<Harness calls={calls} />)
    const opener = await open_modal(container)
    await dispatch(panel(), new MouseEvent('click', { bubbles: true }))
    expect(calls.length).to.equal(0)
    await dispatch(
      document.querySelector('.rt-modal__scrim'),
      new MouseEvent('click', { bubbles: true })
    )
    expect(calls.length).to.equal(1)
    expect(document.activeElement).to.equal(opener)
  })

  it('wraps Tab at either end of the panel', async () => {
    const calls = []
    const container = await render(<Harness calls={calls} />)
    await open_modal(container)
    const first = panel().querySelector('.first')
    const last = panel().querySelector('.last')
    last.focus()
    await key_down(last, 'Tab')
    expect(document.activeElement).to.equal(first)
    await key_down(first, 'Tab', { shiftKey: true })
    expect(document.activeElement).to.equal(last)
  })

  it('leaves Escape in a popper nested inside it to the popper', async () => {
    const calls = []
    const popper_closes = []
    function Nested() {
      const [anchor_el, set_anchor_el] = useState(null)
      const [open, set_open] = useState(true)
      return (
        <>
          <button ref={set_anchor_el} className='first'>
            anchor
          </button>
          <Popper
            open={open}
            anchor_el={anchor_el}
            on_close={() => {
              popper_closes.push(true)
              set_open(false)
            }}>
            <button className='in-popper'>inside</button>
          </Popper>
        </>
      )
    }
    const container = await render(
      <Harness calls={calls}>
        <Nested />
      </Harness>
    )
    await open_modal(container)
    const in_popper = document.querySelector('.in-popper')
    in_popper.focus()
    await key_down(in_popper, 'Escape')
    expect(popper_closes.length).to.equal(1)
    expect(calls.length).to.equal(0)
    expect(panel()).to.not.equal(null)
  })
})
