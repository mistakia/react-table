import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import PropTypes from 'prop-types'

import use_expanding_control_anchor from '../src/utils/use-expanding-control-anchor.js'

let _containers = []

const make_container = () => {
  const div = document.createElement('div')
  document.body.appendChild(div)
  _containers.push(div)
  return div
}

afterEach(async () => {
  for (const c of _containers) {
    if (c._react_root) {
      await act(async () => {
        c._react_root.unmount()
      })
    }
    c.remove()
  }
  _containers = []
})

const render = async (ui, container) => {
  await act(async () => {
    const root = createRoot(container)
    container._react_root = root
    root.render(ui)
  })
}

const Probe = ({ is_open, is_closing = false, open_width = 600 }) => {
  const { container_ref, anchor_style } = use_expanding_control_anchor({
    is_open,
    is_closing,
    open_width
  })

  return (
    <div
      ref={container_ref}
      data-testid='control'
      style={anchor_style || undefined}
    />
  )
}

Probe.propTypes = {
  is_open: PropTypes.bool,
  is_closing: PropTypes.bool,
  open_width: PropTypes.number
}

const get_control = (container) =>
  container.querySelector('[data-testid="control"]')

describe('use_expanding_control_anchor', () => {
  it('leaves the closed control to the stylesheet', async () => {
    const container = make_container()
    await render(<Probe is_open={false} />, container)

    const control = get_control(container)
    expect(control.style.position).to.equal('')
    expect(control.style.top).to.equal('')
    expect(control.style.maxHeight).to.equal('')
  })

  // The whole point of the change: an `absolute` panel is clipped by every
  // consumer container that is not the full page, which is what hid the column
  // and filter managers inside league's selected-player drawer.
  it('pins the open control to the viewport so no ancestor can clip it', async () => {
    const container = make_container()
    await render(<Probe is_open />, container)

    const control = get_control(container)
    expect(control.style.position).to.equal('fixed')
    expect(control.style.top).to.match(/^\d+px$/)
    expect(control.style.left).to.match(/^\d+px$/)
    expect(control.style.maxHeight).to.match(/^\d+px$/)
  })

  it('caps the open height to the viewport', async () => {
    const container = make_container()
    await render(<Probe is_open />, container)

    const control = get_control(container)
    const max_height = parseInt(control.style.maxHeight, 10)
    expect(max_height).to.be.greaterThan(0)
    expect(max_height).to.be.at.most(window.innerHeight)
  })

  it('holds the fixed frame while closing so the panel animates back', async () => {
    const container = make_container()
    await render(<Probe is_open={false} is_closing />, container)

    const control = get_control(container)
    expect(control.style.position).to.equal('fixed')
    expect(control.style.transform).to.equal('translateX(0px)')
    expect(control.style.maxHeight).to.equal('')
  })

  describe('consumer left rail (--rt-viewport-inset-left)', () => {
    // jsdom's getComputedStyle does not surface custom properties, so the rail
    // is served through the same call the hook makes; the browser pass against
    // league's build is what proves the real cascade.
    const real_get_computed_style = window.getComputedStyle
    afterEach(() => {
      window.getComputedStyle = real_get_computed_style
    })

    const open_at = async (inset, open_width) => {
      const container = make_container()
      window.getComputedStyle = (element, ...rest) => {
        const style = real_get_computed_style.call(window, element, ...rest)
        return {
          getPropertyValue: (name) =>
            name === '--rt-viewport-inset-left'
              ? inset || ''
              : style.getPropertyValue(name)
        }
      }
      await render(<Probe is_open open_width={open_width} />, container)
      const control = get_control(container)
      // The test container sits at x=0, so the translate IS the open left edge.
      const left = parseInt(control.style.transform.match(/(-?\d+)px/)[1], 10)
      return { control, left }
    }

    // The control: with no rail declared the panel is centered on the window
    // and keeps the width its stylesheet gives it. Without this the two cases
    // below could pass against a hook that always shifts.
    it('centers on the window and leaves the width alone with no rail', async () => {
      const { control, left } = await open_at(null, 600)
      expect(left).to.equal(Math.round((window.innerWidth - 600) / 2))
      expect(control.style.width).to.equal('')
    })

    // The defect: a panel wider than the room beside the rail centered on the
    // window and its left edge landed under the rail.
    it('never starts left of the rail', async () => {
      const { left } = await open_at('250px', 900)
      expect(left).to.be.at.least(250)
    })

    it('narrows a panel that no longer fits beside the rail', async () => {
      const { control, left } = await open_at('250px', 900)
      const width = parseInt(control.style.width, 10)
      expect(left + width).to.be.at.most(window.innerWidth)
    })

    it('does not narrow a panel that already fits beside the rail', async () => {
      const { control } = await open_at('250px', 400)
      expect(control.style.width).to.equal('')
    })
  })
})
