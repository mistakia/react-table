/* global describe it */
import { expect } from 'chai'

import {
  is_param_definition_enabled,
  is_param_disabled_by_param_values,
  strip_params_disabled_by_param_values,
  filter_param_values_for_row_grain
} from '#src/utils/is-param-definition-enabled.js'

describe('is_param_definition_enabled', function () {
  it('offers a param that declares no gate everywhere', function () {
    const param_definition = { data_type: 1 }
    expect(is_param_definition_enabled({ param_definition })).to.equal(true)
    expect(
      is_param_definition_enabled({
        param_definition,
        row_axes: ['year'],
        row_grain: 'nfl'
      })
    ).to.equal(true)
  })

  it('offers an enable_on_row_axes param only under one of its axes', function () {
    const param_definition = { enable_on_row_axes: ['year'] }
    expect(is_param_definition_enabled({ param_definition })).to.equal(false)
    expect(
      is_param_definition_enabled({ param_definition, row_axes: ['week'] })
    ).to.equal(false)
    expect(
      is_param_definition_enabled({
        param_definition,
        row_axes: ['year', 'week']
      })
    ).to.equal(true)
  })

  it('hides a disable_on_row_axes param under any axis', function () {
    const param_definition = { disable_on_row_axes: true }
    expect(is_param_definition_enabled({ param_definition })).to.equal(true)
    expect(
      is_param_definition_enabled({ param_definition, row_axes: ['year'] })
    ).to.equal(false)
  })

  it('offers an enable_on_row_grains param only at one of its grains', function () {
    const param_definition = { enable_on_row_grains: ['player', 'team'] }
    expect(
      is_param_definition_enabled({ param_definition, row_grain: 'team' })
    ).to.equal(true)
    expect(
      is_param_definition_enabled({ param_definition, row_grain: 'nfl' })
    ).to.equal(false)
  })

  it('stands the grain gate aside when no grain is known', function () {
    const param_definition = { enable_on_row_grains: ['player'] }
    expect(is_param_definition_enabled({ param_definition })).to.equal(true)
  })

  it('applies the axis and grain gates together', function () {
    const param_definition = {
      enable_on_row_axes: ['year'],
      enable_on_row_grains: ['player', 'team']
    }
    expect(
      is_param_definition_enabled({
        param_definition,
        row_axes: ['year'],
        row_grain: 'nfl'
      })
    ).to.equal(false)
    expect(
      is_param_definition_enabled({
        param_definition,
        row_axes: [],
        row_grain: 'team'
      })
    ).to.equal(false)
    expect(
      is_param_definition_enabled({
        param_definition,
        row_axes: ['year'],
        row_grain: 'team'
      })
    ).to.equal(true)
  })

  it('withdraws a param while a sibling param holds a listed value', function () {
    const param_definition = {
      disable_on_param_values: { team_game_metric: ['record'] }
    }
    expect(
      is_param_definition_enabled({
        param_definition,
        selected_params: { team_game_metric: 'record' }
      })
    ).to.equal(false)
    expect(
      is_param_definition_enabled({
        param_definition,
        selected_params: { team_game_metric: ['record'] }
      })
    ).to.equal(false)
    expect(
      is_param_definition_enabled({
        param_definition,
        selected_params: { team_game_metric: ['margin'] }
      })
    ).to.equal(true)
    expect(is_param_definition_enabled({ param_definition })).to.equal(true)
    expect(
      is_param_disabled_by_param_values({
        param_definition: {},
        selected_params: { team_game_metric: 'record' }
      })
    ).to.equal(false)
  })

  it('offers a value declaring enable_on_row_grains only at those grains', function () {
    const values = [
      { value: 'margin' },
      { value: 'record', enable_on_row_grains: ['player', 'team'] }
    ]
    const offered = (row_grain) =>
      filter_param_values_for_row_grain({ values, row_grain }).map(
        (value) => value.value
      )
    expect(offered('nfl')).to.deep.equal(['margin'])
    expect(offered('team')).to.deep.equal(['margin', 'record'])
    expect(offered(null)).to.deep.equal(['margin', 'record'])
  })

  it('strips a param a sibling value withdraws and keeps the rest', function () {
    const all_columns = {
      team_result: {
        column_params: {
          team_game_metric: {},
          output: { disable_on_param_values: { team_game_metric: ['record'] } }
        }
      }
    }
    const record_item = {
      column_id: 'team_result',
      params: { team_game_metric: ['record'], output: { aggregation: 'count' } }
    }
    strip_params_disabled_by_param_values({ item: record_item, all_columns })
    expect(record_item.params).to.deep.equal({ team_game_metric: ['record'] })

    const margin_item = {
      column_id: 'team_result',
      params: { team_game_metric: ['margin'], output: { aggregation: 'count' } }
    }
    strip_params_disabled_by_param_values({ item: margin_item, all_columns })
    expect(margin_item.params.output).to.deep.equal({ aggregation: 'count' })
  })
})
