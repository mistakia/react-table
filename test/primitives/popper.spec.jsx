import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act, useState } from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import PropTypes from 'prop-types'

import Popper, {
  MenuList,
  MenuItem
} from '../../src/primitives/popper/index.js'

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

// useClickAway arms on the next tick, so the press that opened a surface
// cannot also close it; a spec waits that tick out before clicking away.
const arm = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

const click = (el) =>
  act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })

const key_down = (el, key) =>
  act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })

afterEach(async () => {
  for (const { root, container } of roots) {
    await act(async () => root.unmount())
    container.remove()
  }
  roots = []
})

function Harness({ on_close_spy, children }) {
  const [anchor_el, set_anchor_el] = useState(null)
  const [open, set_open] = useState(true)
  return (
    <div>
      <button ref={set_anchor_el} className='opener'>
        open
      </button>
      <div className='outside'>outside</div>
      <Popper
        open={open}
        anchor_el={anchor_el}
        on_close={(event) => {
          on_close_spy.push(event)
          set_open(false)
        }}>
        {children}
      </Popper>
    </div>
  )
}

Harness.propTypes = {
  on_close_spy: PropTypes.array,
  children: PropTypes.node
}

const NestedPortal = () =>
  createPortal(<div className='nested-portal'>nested</div>, document.body)

describe('primitives/popper', () => {
  it('portals its surface to document.body with the rt-popper class', async () => {
    const calls = []
    const container = await render(
      <Harness on_close_spy={calls}>
        <div className='content'>content</div>
      </Harness>
    )
    const surface = document.querySelector('.rt-popper')
    expect(surface).to.not.equal(null)
    expect(container.contains(surface)).to.equal(false)
    expect(surface.querySelector('.content')).to.not.equal(null)
  })

  it('keeps open for a click in a portal nested inside the surface', async () => {
    const calls = []
    await render(
      <Harness on_close_spy={calls}>
        <NestedPortal />
      </Harness>
    )
    await arm()
    const nested = document.querySelector('.nested-portal')
    expect(document.querySelector('.rt-popper').contains(nested)).to.equal(
      false
    )
    await click(nested)
    expect(calls.length).to.equal(0)
    expect(document.querySelector('.rt-popper')).to.not.equal(null)
  })

  it('keeps open for a click on the anchor', async () => {
    const calls = []
    const container = await render(<Harness on_close_spy={calls} />)
    await arm()
    await click(container.querySelector('.opener'))
    expect(calls.length).to.equal(0)
  })

  it('closes on a click outside', async () => {
    const calls = []
    const container = await render(<Harness on_close_spy={calls} />)
    await arm()
    await click(container.querySelector('.outside'))
    expect(calls.length).to.equal(1)
    expect(document.querySelector('.rt-popper')).to.equal(null)
  })

  it('closes on Escape', async () => {
    const calls = []
    await render(<Harness on_close_spy={calls} />)
    await key_down(document, 'Escape')
    expect(calls.length).to.equal(1)
    expect(document.querySelector('.rt-popper')).to.equal(null)
  })

  it('closes only the innermost popper on Escape when two are nested', async () => {
    const outer_calls = []
    const inner_calls = []
    await render(
      <Harness on_close_spy={outer_calls}>
        <Harness on_close_spy={inner_calls}>
          <div className='inner-body'>inner</div>
        </Harness>
      </Harness>
    )
    expect(document.querySelectorAll('.rt-popper').length).to.equal(2)
    await key_down(document, 'Escape')
    expect(inner_calls.length).to.equal(1)
    expect(outer_calls.length).to.equal(0)
    expect(document.querySelectorAll('.rt-popper').length).to.equal(1)
    await key_down(document, 'Escape')
    expect(outer_calls.length).to.equal(1)
  })

  it('keeps a panel of fields open on Tab but closes a menu on Tab', async () => {
    const panel_calls = []
    await render(
      <Harness on_close_spy={panel_calls}>
        <input className='field-a' />
        <input className='field-b' />
      </Harness>
    )
    const field = document.querySelector('.field-a')
    field.focus()
    await key_down(field, 'Tab')
    expect(panel_calls.length).to.equal(0)

    const menu_calls = []
    await render(
      <Harness on_close_spy={menu_calls}>
        <MenuList>
          <MenuItem>one</MenuItem>
        </MenuList>
      </Harness>
    )
    const item = document.querySelector('[role="menuitem"]')
    item.focus()
    await key_down(item, 'Tab')
    expect(menu_calls.length).to.equal(1)
  })

  it('moves menu focus with the arrows, wrapping and skipping disabled items', async () => {
    const calls = []
    await render(
      <Harness on_close_spy={calls}>
        <MenuList auto_focus>
          <MenuItem>first</MenuItem>
          <MenuItem disabled>disabled</MenuItem>
          <MenuItem>third</MenuItem>
        </MenuList>
      </Harness>
    )
    const items = Array.from(document.querySelectorAll('[role="menuitem"]'))
    expect(document.activeElement).to.equal(items[0])

    await key_down(document.activeElement, 'ArrowDown')
    expect(document.activeElement).to.equal(items[2])

    await key_down(document.activeElement, 'ArrowDown')
    expect(document.activeElement).to.equal(items[0])

    await key_down(document.activeElement, 'ArrowUp')
    expect(document.activeElement).to.equal(items[2])

    await key_down(document.activeElement, 'Home')
    expect(document.activeElement).to.equal(items[0])

    await key_down(document.activeElement, 'End')
    expect(document.activeElement).to.equal(items[2])
  })

  it('activates a menu item on Enter but not a disabled one', async () => {
    const calls = []
    const picked = []
    await render(
      <Harness on_close_spy={calls}>
        <MenuList auto_focus>
          <MenuItem onClick={() => picked.push('first')}>first</MenuItem>
          <MenuItem disabled onClick={() => picked.push('disabled')}>
            disabled
          </MenuItem>
        </MenuList>
      </Harness>
    )
    await key_down(document.activeElement, 'Enter')
    await click(document.querySelectorAll('[role="menuitem"]')[1])
    expect(picked).to.deep.equal(['first'])
  })

  it('returns focus to the anchor when Escape closes it from inside', async () => {
    const calls = []
    const container = await render(
      <Harness on_close_spy={calls}>
        <MenuList auto_focus>
          <MenuItem>first</MenuItem>
        </MenuList>
      </Harness>
    )
    expect(document.activeElement.getAttribute('role')).to.equal('menuitem')
    await key_down(document.activeElement, 'Escape')
    expect(calls.length).to.equal(1)
    expect(document.activeElement).to.equal(container.querySelector('.opener'))
  })
})
