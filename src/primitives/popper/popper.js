import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import PropTypes from 'prop-types'

import './popper.styl'

// THE LIB'S FLOATING SURFACE: a dropdown, a menu, a listbox or a filter panel
// held against the element that opened it. Ported from league's popper
// (app/views/components/popper), which replaced MUI Base's Popper, MUI's
// ClickAwayListener, Popover and Menu there; it is three things in one module
// because every caller wanted the same three: a position, a way to close from
// outside, and (for a menu) a keyboard.
//
// IT PORTALS TO document.body, as the modal does and for the same reason: the
// layering tokens in src/styles/tokens.styl only mean something for a node no
// ancestor's `transform`, `filter` or `opacity` has trapped in a stacking
// context. Portaled, `--rt-z-popper` puts every one of these above the view
// modal that may have opened it — the top rung, because a surface only ever
// opened FROM another surface belongs above everything that can open it.
//
// POSITIONED ONCE PER OPEN, then again only on scroll, resize, or a change in
// the surface's own size. Not on every render: league's nfl-week-selector year
// popper, nested inside FilterBase's, re-renders on every cell of a
// drag-select, and a reposition per render is what produced the interim-frame
// flicker under MUI's Popper there. Below the anchor by default, flipped above
// when it does not fit and there is more room above, and clamped inside the
// viewport on both axes, `viewport_pad` from each edge.
//
// A CLICK INSIDE IS DECIDED BY THE REACT TREE, NOT THE DOM. The surface is
// portaled, so `contains()` on the opener's container says a click on the menu
// is outside it. MUI's ClickAwayListener solved that by flagging the event in a
// capture handler on its child, which React runs before the native event
// reaches document — and a synthetic event bubbles through a portal along the
// React tree. `useClickAway` does the same, so a portal nested INSIDE the
// surface (a tooltip, league's year popper) still counts as inside.

// Open poppers in the order they opened; the last is the one Escape closes.
const open_poppers = []

const is_focusable = (el) =>
  Boolean(el) &&
  (el.tabIndex >= 0 || /^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(el.tagName))

const focus_anchor = (anchor_el) => {
  if (!anchor_el) return
  const target = is_focusable(anchor_el)
    ? anchor_el
    : anchor_el.querySelector('input, button, select, textarea, [tabindex]')
  if (target) target.focus()
}

// Calls `on_click_away` for a press anywhere outside the subtree carrying the
// returned props. Spread them on the root of what counts as inside.
//
// ARMED ON THE NEXT TICK, as MUI's was. The press that opens a surface is
// still travelling to document when React flushes the effect that adds this
// listener, and without the delay it would close what it had just opened.
export function useClickAway({
  active = true,
  on_click_away,
  event_name = 'click',
  ignore_el = null
}) {
  const inside_ref = useRef(false)
  const handler_ref = useRef(on_click_away)
  handler_ref.current = on_click_away
  const ignore_ref = useRef(ignore_el)
  ignore_ref.current = ignore_el

  useEffect(() => {
    if (!active) return undefined
    let armed = false
    let touch_moved = false
    const timer = setTimeout(() => {
      armed = true
    })

    const handle = (event) => {
      const inside = inside_ref.current
      inside_ref.current = false
      if (!armed || inside) return
      // Two presses that are not on the page, as MUI's ClickAwayListener also
      // refused: one on the root scrollbar (past the document's client box),
      // and one whose target has already left the document — a node the press
      // itself unmounted, which can no longer say where it was.
      const root = document.documentElement
      if (
        typeof event.clientX === 'number' &&
        (event.clientX > root.clientWidth || event.clientY > root.clientHeight)
      )
        return
      if (!root.contains(event.target)) return
      const ignore = ignore_ref.current
      if (ignore && ignore.contains(event.target)) return
      if (handler_ref.current) handler_ref.current(event)
    }
    // iOS delivers no click to document for a tap on an element that is not
    // itself clickable, so a touch is heard on touchend — unless it scrolled.
    const handle_touch_move = () => {
      touch_moved = true
    }
    const handle_touch_cancel = () => {
      touch_moved = false
      inside_ref.current = false
    }
    const handle_touch_end = (event) => {
      if (touch_moved) {
        touch_moved = false
        inside_ref.current = false
        return
      }
      handle(event)
    }

    document.addEventListener(event_name, handle)
    document.addEventListener('touchmove', handle_touch_move)
    document.addEventListener('touchend', handle_touch_end)
    document.addEventListener('touchcancel', handle_touch_cancel)
    return () => {
      clearTimeout(timer)
      document.removeEventListener(event_name, handle)
      document.removeEventListener('touchmove', handle_touch_move)
      document.removeEventListener('touchend', handle_touch_end)
      document.removeEventListener('touchcancel', handle_touch_cancel)
    }
  }, [active, event_name])

  const mark_inside = () => {
    inside_ref.current = true
  }
  return event_name === 'mousedown'
    ? { onMouseDownCapture: mark_inside, onTouchEndCapture: mark_inside }
    : { onClickCapture: mark_inside, onTouchEndCapture: mark_inside }
}

const compute_position = ({
  anchor_el,
  el,
  placement,
  offset,
  fit_height,
  viewport_pad
}) => {
  const rect = anchor_el.getBoundingClientRect()
  const viewport_width = window.innerWidth
  const viewport_height = window.innerHeight

  // TETHERED: once the opener has scrolled out of the viewport the surface is
  // hidden rather than left pinned to the edge by the clamps below, where it
  // would float at --rt-z-popper over sticky headers with nothing beside it
  // to say what it belongs to. It comes back if the opener does.
  if (
    rect.bottom < 0 ||
    rect.top > viewport_height ||
    rect.right < 0 ||
    rect.left > viewport_width
  ) {
    return { hidden: true }
  }
  const width = el.offsetWidth
  const natural_height = el.scrollHeight

  let left =
    placement === 'bottom-end'
      ? rect.right - width
      : placement === 'bottom'
        ? rect.left + rect.width / 2 - width / 2
        : rect.left
  left = Math.min(left, viewport_width - width - viewport_pad)
  left = Math.max(left, viewport_pad)

  const space_below = viewport_height - rect.bottom - offset - viewport_pad
  const space_above = rect.top - offset - viewport_pad
  const place_above = natural_height > space_below && space_above > space_below
  const space = place_above ? space_above : space_below
  const max_height = fit_height ? Math.max(space, 0) : null
  const height = fit_height ? Math.min(natural_height, space) : natural_height

  let top = place_above ? rect.top - offset - height : rect.bottom + offset
  // Unfitted and taller than either side: pin to the viewport rather than
  // hanging off it, so at least its head is reachable.
  if (!fit_height && top + height > viewport_height - viewport_pad) {
    top = Math.max(viewport_pad, viewport_height - height - viewport_pad)
  }
  top = Math.max(top, viewport_pad)

  return { top, left, max_height, place_above }
}

export default function Popper({
  open,
  anchor_el,
  on_close,
  placement = 'bottom-start',
  offset = 4,
  fit_height = false,
  click_away_event = 'click',
  modal = false,
  viewport_pad = 8,
  className,
  children,
  ...rest
}) {
  const popper_ref = useRef(null)
  const [position, set_position] = useState(null)
  const focus_was_inside_ref = useRef(false)
  const last_anchor_ref = useRef(anchor_el)
  if (anchor_el) last_anchor_ref.current = anchor_el

  // FOCUS GOES BACK TO THE OPENER ON CLOSE when it had been inside, as MUI's
  // Menu did. Choosing an item unmounts the node that held focus, and the
  // browser then parks it on <body> — so a keyboard reader would start again
  // from the top of the page. Only when it was parked: a click that moved
  // focus somewhere real keeps it there.
  useEffect(() => {
    if (open) {
      focus_was_inside_ref.current = false
      return
    }
    if (!focus_was_inside_ref.current) return
    focus_was_inside_ref.current = false
    const active = document.activeElement
    if (!active || active === document.body)
      focus_anchor(last_anchor_ref.current)
  }, [open])

  const click_away_props = useClickAway({
    active: Boolean(open && on_close && !modal),
    on_click_away: on_close,
    event_name: click_away_event,
    ignore_el: anchor_el
  })

  useLayoutEffect(() => {
    if (!open || !anchor_el) {
      set_position(null)
      return undefined
    }
    const reposition = () => {
      const el = popper_ref.current
      if (!el) return
      set_position(
        compute_position({
          anchor_el,
          el,
          placement,
          offset,
          fit_height,
          viewport_pad
        })
      )
    }
    reposition()
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(reposition)
    if (observer && popper_ref.current) observer.observe(popper_ref.current)
    return () => {
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
      if (observer) observer.disconnect()
    }
  }, [open, anchor_el, placement, offset, fit_height, viewport_pad])

  // MODAL, as MUI's Menu was: a transparent scrim at the popper's layer takes
  // the click that closes it, so that click cannot ALSO land on whatever was
  // under it — a row or a header cell, which a plain outside-click would
  // have toggled while closing the menu. The page behind does not scroll
  // while it is open, which also keeps the opener where the surface was
  // placed against it.
  useEffect(() => {
    if (!open || !modal) return undefined
    const previous_overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous_overflow
    }
  }, [open, modal])

  // Escape closes the TOPMOST open popper only, and hands focus back to the
  // opener when it was inside the surface — a keyboard reader who opened a
  // menu must not be left focused on a node that no longer exists. Every open
  // popper listens on document, so without the stack one Escape inside a
  // param panel nested in a column panel closed both.
  //
  // Tab closes only a MENU surface: the portal sits at the end of the
  // document, so the browser's next stop after a menu would be past
  // everything on the page. A panel of fields (a filter, a value picker) keeps
  // Tab for moving between its own inputs and buttons.
  useEffect(() => {
    if (!open || !on_close) return undefined
    const token = {}
    open_poppers.push(token)
    const handle_key_down = (event) => {
      if (event.key !== 'Escape' && event.key !== 'Tab') return
      if (open_poppers[open_poppers.length - 1] !== token) return
      const el = popper_ref.current
      const focus_inside = Boolean(el && el.contains(document.activeElement))
      if (event.key === 'Tab') {
        const is_menu = Boolean(el && el.querySelector('[role="menu"]'))
        if (!focus_inside || !is_menu) return
      }
      if (focus_inside) {
        event.preventDefault()
        focus_anchor(anchor_el)
      }
      on_close(event)
    }
    document.addEventListener('keydown', handle_key_down)
    return () => {
      document.removeEventListener('keydown', handle_key_down)
      const index = open_poppers.indexOf(token)
      if (index >= 0) open_poppers.splice(index, 1)
    }
  }, [open, on_close, anchor_el])

  if (!open || !anchor_el) return null

  const class_names = ['rt-popper']
  if (position?.place_above) class_names.push('rt-popper--above')
  if (position?.hidden) class_names.push('rt-popper--detached')
  if (fit_height) class_names.push('rt-popper--fit')
  if (className) class_names.push(className)

  // Rendered transparent at the origin for the one layout pass it takes to be
  // measured, so it never paints a frame in the wrong place. Opacity rather
  // than `visibility: hidden`, because a menu's first item takes focus in an
  // effect that runs BEFORE the positioned re-render, and the browser refuses
  // focus to an invisible element without a word.
  //
  // A fitted height is handed over as a custom property rather than as an
  // inline max-height, so a caller's stylesheet can cap it further with
  // `min()` — an inline declaration would beat any rule it wrote.
  const style = !position
    ? { top: 0, left: 0, opacity: 0 }
    : position.hidden
      ? { top: 0, left: 0 }
      : {
          top: position.top,
          left: position.left,
          ...(position.max_height == null
            ? {}
            : { '--rt-popper-fit-height': `${position.max_height}px` })
        }

  return createPortal(
    <>
      {modal && on_close && (
        <div
          className='rt-popper__scrim'
          onClick={on_close}
          aria-hidden='true'
        />
      )}
      <div
        {...rest}
        {...click_away_props}
        ref={popper_ref}
        onFocus={() => {
          focus_was_inside_ref.current = true
        }}
        className={class_names.join(' ')}
        style={style}>
        {children}
      </div>
    </>,
    document.body
  )
}

Popper.propTypes = {
  open: PropTypes.bool,
  anchor_el: PropTypes.object,
  on_close: PropTypes.func,
  placement: PropTypes.oneOf(['bottom-start', 'bottom-end', 'bottom']),
  offset: PropTypes.number,
  fit_height: PropTypes.bool,
  click_away_event: PropTypes.oneOf(['click', 'mousedown']),
  modal: PropTypes.bool,
  viewport_pad: PropTypes.number,
  className: PropTypes.string,
  children: PropTypes.node
}

// A MENU'S KEYBOARD, as MUI's MenuList gave it: Up and Down move between
// items and wrap, Home and End jump, a disabled item is skipped, and Enter or
// Space activates (see MenuItem). Focus moves, selection does not — an item
// acts only when activated.
//
// `auto_focus` puts focus on the selected item when the list mounts (MUI's
// `selectedMenu` variant), else on the first enabled one, which is what makes
// the arrows reachable at all from a menu opened by a click.
// `on_close` makes Escape close the list and return focus to whatever held it
// before; a list inside a Popper leaves that to the Popper and passes neither.

const enabled_items = (list_el) =>
  Array.from(
    list_el.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])')
  )

export function MenuList({
  children,
  auto_focus = false,
  on_close,
  className,
  ...rest
}) {
  const list_ref = useRef(null)
  const return_focus_ref = useRef(null)

  useEffect(() => {
    if (!auto_focus || !list_ref.current) return
    return_focus_ref.current = document.activeElement
    const items = enabled_items(list_ref.current)
    const target =
      items.find((item) => item.getAttribute('aria-current') === 'true') ||
      items[0]
    if (target) target.focus()
  }, [auto_focus])

  const handle_key_down = (event) => {
    const list_el = list_ref.current
    if (!list_el) return
    if (event.key === 'Escape' && on_close) {
      event.preventDefault()
      event.stopPropagation()
      const return_el = return_focus_ref.current
      on_close(event)
      if (return_el && document.contains(return_el)) return_el.focus()
      return
    }
    const items = enabled_items(list_el)
    if (!items.length) return
    const index = items.indexOf(document.activeElement)
    let next = null
    if (event.key === 'ArrowDown')
      next = items[index < 0 ? 0 : (index + 1) % items.length]
    else if (event.key === 'ArrowUp')
      next = items[index <= 0 ? items.length - 1 : index - 1]
    else if (event.key === 'Home') next = items[0]
    else if (event.key === 'End') next = items[items.length - 1]
    if (!next) return
    event.preventDefault()
    next.focus()
  }

  const class_names = ['rt-popper__menu']
  if (className) class_names.push(className)

  return (
    <ul
      {...rest}
      ref={list_ref}
      role='menu'
      className={class_names.join(' ')}
      onKeyDown={handle_key_down}>
      {children}
    </ul>
  )
}

MenuList.propTypes = {
  children: PropTypes.node,
  auto_focus: PropTypes.bool,
  on_close: PropTypes.func,
  className: PropTypes.string
}

export function MenuItem({
  children,
  onClick,
  disabled = false,
  selected = false,
  className
}) {
  const handle_click = (event) => {
    if (disabled || !onClick) return
    onClick(event)
  }
  const handle_key_down = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    handle_click(event)
  }

  const class_names = ['rt-popper__menu-item']
  if (selected) class_names.push('rt-popper__menu-item--selected')
  if (className) class_names.push(className)

  return (
    <li
      role='menuitem'
      tabIndex={-1}
      aria-disabled={disabled || undefined}
      aria-current={selected || undefined}
      className={class_names.join(' ')}
      onClick={handle_click}
      onKeyDown={handle_key_down}>
      {children}
    </li>
  )
}

MenuItem.propTypes = {
  children: PropTypes.node,
  onClick: PropTypes.func,
  disabled: PropTypes.bool,
  selected: PropTypes.bool,
  className: PropTypes.string
}
