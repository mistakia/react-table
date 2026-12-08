import React, {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { createPortal } from 'react-dom'
import PropTypes from 'prop-types'

import './tooltip.styl'

// THE LIB'S ONE TOOLTIP. Ported from league's tooltip
// (app/views/components/tooltip). The callers were written against MUI's
// contract and this keeps it, so a call site moves by changing its import and
// renaming enterDelay to enter_delay:
//
// - It takes a SINGLE element child and clones it, merging its hover and focus
//   handlers with any the child already carries, and its ref with the child's.
// - `title` is a node, and an empty one renders the child alone, with no
//   tooltip — several callers rely on that for an absent description.
// - `placement` is `bottom` (the default), `top`, `left` or `right`, and it
//   flips to the opposite side when the viewport has no room. `arrow` adds the
//   pointer. `enter_delay` is how long a hover waits before it opens.
//
// - `className` and every prop it does not name go to the CHILD, merged with
//   the child's own, as MUI's did. The bubble takes no caller class.
//
// ONLY A CHILD THAT CANNOT TAKE A REF IS WRAPPED. A host element (`td`, `div`)
// and a forwardRef component (MUI's, react-router's Link) are cloned, so they
// stay where they were in the DOM and `:last-child` and sibling selectors —
// MUI AvatarGroup's overlap among them — still match. A plain function or
// class component may drop props it does not name — our Button destructures a
// fixed list, which is how a league tooltip once went dead without a sound —
// so it sits inside a `display: contents` span that takes the handlers
// instead. Events bubble to it from the child's DOM and the span draws no box
// of its own.
//
// Hover opens it, keyboard focus opens it, Escape and blur close it. The bubble
// is portalled to document.body at var(--rt-z-popper), positioned against the
// child's box, and named on the child with `aria-describedby`. It does not
// take the pointer: it describes the thing under it and holds nothing to
// click. It shares the popper's rung, and a tooltip opened from inside a
// popper still paints over it because it is portalled later in the document.

const GAP = 8
const EDGE = 4

const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

const fits = ({ side, anchor, bubble }) => {
  if (side === 'top') return anchor.top - bubble.height - GAP >= EDGE
  if (side === 'bottom')
    return anchor.bottom + bubble.height + GAP <= window.innerHeight - EDGE
  if (side === 'left') return anchor.left - bubble.width - GAP >= EDGE
  return anchor.right + bubble.width + GAP <= window.innerWidth - EDGE
}

const clamp = (value, min, max) => Math.max(min, Math.min(value, max))

const compute_position = ({ placement, anchor, bubble }) => {
  const side =
    fits({ side: placement, anchor, bubble }) ||
    !fits({ side: OPPOSITE[placement], anchor, bubble })
      ? placement
      : OPPOSITE[placement]

  let top
  let left
  if (side === 'top' || side === 'bottom') {
    top =
      side === 'top' ? anchor.top - bubble.height - GAP : anchor.bottom + GAP
    left = anchor.left + anchor.width / 2 - bubble.width / 2
  } else {
    left =
      side === 'left' ? anchor.left - bubble.width - GAP : anchor.right + GAP
    top = anchor.top + anchor.height / 2 - bubble.height / 2
  }

  const clamped_left = clamp(
    left,
    EDGE,
    window.innerWidth - bubble.width - EDGE
  )
  const clamped_top = clamp(
    top,
    EDGE,
    window.innerHeight - bubble.height - EDGE
  )

  // The arrow points at the anchor's centre even when the bubble was pushed
  // off it by the viewport edge.
  const arrow =
    side === 'top' || side === 'bottom'
      ? { left: anchor.left + anchor.width / 2 - clamped_left }
      : { top: anchor.top + anchor.height / 2 - clamped_top }

  return { side, top: clamped_top, left: clamped_left, arrow }
}

const assign_ref = (ref, value) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

const chain = (own, theirs) => (event) => {
  if (theirs) theirs(event)
  own(event)
}

const FORWARD_REF = Symbol.for('react.forward_ref')
const MEMO = Symbol.for('react.memo')

const takes_ref = (type) =>
  typeof type === 'string' ||
  type?.$$typeof === FORWARD_REF ||
  (type?.$$typeof === MEMO && type.type?.$$typeof === FORWARD_REF)

const merge_class = (...names) => names.filter(Boolean).join(' ') || undefined

const is_empty_title = (title) =>
  title === undefined || title === null || title === false || title === ''

export default function Tooltip({
  title,
  placement = 'bottom',
  arrow = false,
  enter_delay = 100,
  className,
  children,
  ...child_props
}) {
  const tooltip_id = useId()
  const [open, set_open] = useState(false)
  const [position, set_position] = useState(null)
  const anchor_ref = useRef(null)
  const bubble_ref = useRef(null)
  const timer_ref = useRef(null)

  const child = Children.only(children)
  const is_cloned = isValidElement(child) && takes_ref(child.type)
  const empty = is_empty_title(title)

  const clear_timer = () => {
    clearTimeout(timer_ref.current)
    timer_ref.current = null
  }

  const show = useCallback((delay) => {
    clear_timer()
    if (delay > 0) timer_ref.current = setTimeout(() => set_open(true), delay)
    else set_open(true)
  }, [])

  const hide = useCallback(() => {
    clear_timer()
    set_open(false)
    set_position(null)
  }, [])

  const place = useCallback(() => {
    // A wrapping span draws no box, so its first child stands in for it.
    const node = anchor_ref.current
    const anchor =
      node instanceof Element
        ? is_cloned
          ? node
          : node.firstElementChild || node
        : null
    const bubble = bubble_ref.current
    if (!anchor || !bubble) return
    set_position(
      compute_position({
        placement,
        anchor: anchor.getBoundingClientRect(),
        bubble: bubble.getBoundingClientRect()
      })
    )
  }, [placement, is_cloned])

  useLayoutEffect(() => {
    if (open) place()
  }, [open, title, place])

  useEffect(() => {
    if (!open) return undefined
    const handle_key_down = (event) => {
      if (event.key === 'Escape') hide()
    }
    document.addEventListener('keydown', handle_key_down)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('keydown', handle_key_down)
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, hide, place])

  useEffect(() => clear_timer, [])

  // A title that empties while the bubble is up takes the bubble with it.
  useEffect(() => {
    if (empty && open) hide()
  }, [empty, open, hide])

  const passed_props = {
    ...child_props,
    className: merge_class(child.props.className, className)
  }

  if (empty) return cloneElement(child, passed_props)

  const handle_mouse_enter = () => show(enter_delay)
  const handle_mouse_leave = () => hide()
  // Focus from the keyboard only: a click that focuses a link should not
  // also pin a bubble over the page it is opening.
  const handle_focus = (event) => {
    if (event.target.matches?.(':focus-visible')) show(0)
  }
  const handle_blur = () => hide()

  const describedby = [child.props['aria-describedby'], open && tooltip_id]
    .filter(Boolean)
    .join(' ')

  let trigger
  if (is_cloned) {
    trigger = cloneElement(child, {
      ...passed_props,
      ref: (node) => {
        anchor_ref.current = node
        // React 19 carries a ref as an ordinary prop; `element.ref` is
        // deprecated there and warns on read.
        assign_ref(child.props.ref, node)
      },
      onMouseEnter: chain(handle_mouse_enter, child.props.onMouseEnter),
      onMouseLeave: chain(handle_mouse_leave, child.props.onMouseLeave),
      onFocus: chain(handle_focus, child.props.onFocus),
      onBlur: chain(handle_blur, child.props.onBlur),
      'aria-describedby': describedby || undefined
    })
  } else {
    // mouseover/mouseout rather than enter/leave: the span has no box to
    // enter, so only the bubbling pair reaches it. Moving between the child's
    // own descendants is not a leave.
    trigger = (
      <span
        ref={anchor_ref}
        className='rt-tooltip__anchor'
        onMouseOver={(event) => {
          if (!anchor_ref.current?.contains(event.relatedTarget))
            handle_mouse_enter()
        }}
        onMouseOut={(event) => {
          if (!anchor_ref.current?.contains(event.relatedTarget))
            handle_mouse_leave()
        }}
        onFocus={handle_focus}
        onBlur={handle_blur}>
        {cloneElement(child, {
          ...passed_props,
          'aria-describedby': describedby || undefined
        })}
      </span>
    )
  }

  const class_names = ['rt-tooltip']
  if (position) class_names.push(`rt-tooltip--${position.side}`)

  return (
    <>
      {trigger}
      {open &&
        createPortal(
          <div
            ref={bubble_ref}
            id={tooltip_id}
            role='tooltip'
            className={class_names.join(' ')}
            style={
              position
                ? { top: position.top, left: position.left }
                : { top: 0, left: 0, visibility: 'hidden' }
            }>
            {title}
            {arrow && position && (
              <span className='rt-tooltip__arrow' style={position.arrow} />
            )}
          </div>,
          document.body
        )}
    </>
  )
}

Tooltip.propTypes = {
  title: PropTypes.node,
  placement: PropTypes.oneOf(['top', 'bottom', 'left', 'right']),
  arrow: PropTypes.bool,
  enter_delay: PropTypes.number,
  className: PropTypes.string,
  children: PropTypes.element.isRequired
}
