import React from 'react'
import PropTypes from 'prop-types'

import { use_count_children } from '../utils'
import Badge from '../primitives/badge/index.js'
import Icon from '../primitives/icon/index.js'

export const CategoryTree = ({
  category,
  depth = 0,
  base_path = '/',
  open_categories,
  toggle_category,
  render_leaf
}) => {
  const count_children = use_count_children()
  const category_path = `${base_path}${category.header}/`
  const is_open = open_categories[category_path] || false
  const total_children_count = count_children(category.columns || [])
  return (
    <div>
      <div
        onClick={() => toggle_category(category_path)}
        className={`column-category column-category-depth-${depth}`}>
        {is_open ? (
          <Icon name='keyboard-arrow-down' />
        ) : (
          <Icon name='keyboard-arrow-right' />
        )}
        <div className='column-category-header'>{category.header}</div>
        <Badge badge_content={total_children_count} />
      </div>
      {is_open && (
        <div>
          {category.columns &&
            category.columns.map((sub) =>
              sub.columns ? (
                <CategoryTree
                  key={`${category_path}${sub.header}/`}
                  category={sub}
                  depth={depth + 1}
                  base_path={category_path}
                  open_categories={open_categories}
                  toggle_category={toggle_category}
                  render_leaf={render_leaf}
                />
              ) : (
                render_leaf(sub, depth + 1)
              )
            )}
        </div>
      )}
    </div>
  )
}

CategoryTree.propTypes = {
  category: PropTypes.object.isRequired,
  depth: PropTypes.number,
  base_path: PropTypes.string,
  open_categories: PropTypes.object.isRequired,
  toggle_category: PropTypes.func.isRequired,
  render_leaf: PropTypes.func.isRequired
}
