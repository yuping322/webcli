import { describe, it, expect } from 'vitest';
import { SortingBuilder, validateSortingRule } from '../../ricequant-wizard/lib/sorting-builder.js';

describe('SortingBuilder', () => {
  describe('constructor', () => {
    it('should initialize with empty rules array', () => {
      const builder = new SortingBuilder();
      expect(builder.rules).toEqual([]);
    });
  });

  describe('add', () => {
    it('should add rule with custom ascending', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, false);
      expect(builder.rules[0].ascending).toBe(false);
    });

    it('should add rule with custom weight', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, true, 0.5);
      expect(builder.rules[0].weight).toBe(0.5);
    });

    it('should add rule with all custom parameters', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, false, 0.3);
      expect(builder.rules[0]).toEqual({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        ascending: false,
        weight: 0.3
      });
    });
  });

    it('should add rule with default ascending and weight', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' });
      expect(builder.rules[0]).toEqual({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        ascending: true,
        weight: 1
      });
    });

    it('should add rule with custom ascending', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, false);
      assert.strictEqual(builder.rules[0].ascending, false);
    });

    it('should add rule with custom weight', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, true, 0.5);
      assert.strictEqual(builder.rules[0].weight, 0.5);
    });

    it('should add rule with all custom parameters', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, false, 0.3);
      assert.deepStrictEqual(builder.rules[0], {
        factor: { type: 'fundamental', name: 'pe_ratio' },
        ascending: false,
        weight: 0.3
      });
    });
  });

  describe('sortByMarketCap', () => {
    it('should add market cap sorting rule with descending by default', () => {
      const builder = new SortingBuilder();
      builder.sortByMarketCap();
      expect(builder.rules[0].factor.name).toBe('market_cap');
      expect(builder.rules[0].ascending).toBe(false);
      expect(builder.rules[0].weight).toBe(1);
    });

    it('should add market cap sorting rule with ascending when desc=false', () => {
      const builder = new SortingBuilder();
      builder.sortByMarketCap(false);
      expect(builder.rules[0].ascending).toBe(true);
    });

    it('should support chaining', () => {
      const builder = new SortingBuilder();
      const result = builder.sortByMarketCap();
      expect(result).toBe(builder);
    });
  });

  describe('sortByPE', () => {
    it('should add PE sorting rule with ascending by default', () => {
      const builder = new SortingBuilder();
      builder.sortByPE();
      expect(builder.rules[0].factor.name).toBe('pe_ratio');
      expect(builder.rules[0].ascending).toBe(true);
      expect(builder.rules[0].weight).toBe(1);
    });

    it('should add PE sorting rule with descending when ascending=false', () => {
      const builder = new SortingBuilder();
      builder.sortByPE(false);
      expect(builder.rules[0].ascending).toBe(false);
    });
  });

  describe('sortByPB', () => {
    it('should add PB sorting rule with ascending by default', () => {
      const builder = new SortingBuilder();
      builder.sortByPB();
      expect(builder.rules[0].factor.name).toBe('pb_ratio');
      expect(builder.rules[0].ascending).toBe(true);
      expect(builder.rules[0].weight).toBe(1);
    });

    it('should add PB sorting rule with descending when ascending=false', () => {
      const builder = new SortingBuilder();
      builder.sortByPB(false);
      expect(builder.rules[0].ascending).toBe(false);
    });
  });

  describe('sortByROE', () => {
    it('should add ROE sorting rule with descending by default', () => {
      const builder = new SortingBuilder();
      builder.sortByROE();
      expect(builder.rules[0].factor.name).toBe('roe');
      expect(builder.rules[0].ascending).toBe(false);
      expect(builder.rules[0].weight).toBe(1);
    });

    it('should add ROE sorting rule with ascending when desc=false', () => {
      const builder = new SortingBuilder();
      builder.sortByROE(false);
      expect(builder.rules[0].ascending).toBe(true);
    });
  });

  describe('sortByDividendYield', () => {
    it('should add dividend yield sorting rule with descending by default', () => {
      const builder = new SortingBuilder();
      builder.sortByDividendYield();
      expect(builder.rules[0].factor.name).toBe('dividend_yield');
      expect(builder.rules[0].ascending).toBe(false);
      expect(builder.rules[0].weight).toBe(1);
    });

    it('should add dividend yield sorting rule with ascending when desc=false', () => {
      const builder = new SortingBuilder();
      builder.sortByDividendYield(false);
      expect(builder.rules[0].ascending).toBe(true);
    });
  });

  describe('sortByTurnoverRate', () => {
    it('should add turnover rate sorting rule with descending by default', () => {
      const builder = new SortingBuilder();
      builder.sortByTurnoverRate();
      expect(builder.rules[0].factor.name).toBe('turnover_rate');
      expect(builder.rules[0].factor.type).toBe('pricing');
      expect(builder.rules[0].ascending).toBe(false);
      expect(builder.rules[0].weight).toBe(1);
    });

    it('should add turnover rate sorting rule with ascending when desc=false', () => {
      const builder = new SortingBuilder();
      builder.sortByTurnoverRate(false);
      expect(builder.rules[0].ascending).toBe(true);
    });
  });

  describe('build', () => {
    it('should return rules array', () => {
      const builder = new SortingBuilder();
      builder.sortByPE().sortByPB();
      const result = builder.build();
      expect(result.length).toBe(2);
    });

    it('should return empty array when no rules added', () => {
      const builder = new SortingBuilder();
      const result = builder.build();
      expect(result).toEqual([]);
    });

    it('should normalize weights when total is not 1', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, true, 2);
      builder.add({ type: 'fundamental', name: 'pb_ratio' }, true, 2);
      const result = builder.build();
      expect(result[0].weight).toBe(0.5);
      expect(result[1].weight).toBe(0.5);
    });

    it('should not normalize when total is 1', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, true, 0.6);
      builder.add({ type: 'fundamental', name: 'pb_ratio' }, true, 0.4);
      const result = builder.build();
      expect(result[0].weight).toBe(0.6);
      expect(result[1].weight).toBe(0.4);
    });

    it('should handle single rule with weight 1', () => {
      const builder = new SortingBuilder();
      builder.sortByPE();
      const result = builder.build();
      expect(result[0].weight).toBe(1);
    });

    it('should handle three rules with unequal weights', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, true, 3);
      builder.add({ type: 'fundamental', name: 'pb_ratio' }, true, 2);
      builder.add({ type: 'fundamental', name: 'roe' }, true, 1);
      const result = builder.build();
      expect(result[0].weight).toBe(0.5);
      expect(result[1].weight).toBe(1/3);
      expect(result[2].weight).toBe(1/6);
    });

    it('should not normalize when total weight is 0', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, true, 0);
      builder.add({ type: 'fundamental', name: 'pb_ratio' }, true, 0);
      const result = builder.build();
      expect(result[0].weight).toBe(0);
      expect(result[1].weight).toBe(0);
    });

    it('should mutate rules array on normalization', () => {
      const builder = new SortingBuilder();
      builder.add({ type: 'fundamental', name: 'pe_ratio' }, true, 2);
      builder.add({ type: 'fundamental', name: 'pb_ratio' }, true, 2);
      const result = builder.build();
      expect(builder.rules[0].weight).toBe(0.5);
      expect(builder.rules[1].weight).toBe(0.5);
    });
  });

  describe('fromConfig', () => {
    it('should create rules from standard format with factor', () => {
      const config = [
        { factor: { type: 'fundamental', name: 'pe_ratio' }, ascending: true, weight: 1 }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result.length).toBe(1);
      expect(result[0].factor).toEqual({ type: 'fundamental', name: 'pe_ratio' });
      expect(result[0].ascending).toBe(true);
      expect(result[0].weight).toBe(1);
    });

    it('should create rules from simplified format with type and name', () => {
      const config = [
        { type: 'fundamental', name: 'pe_ratio', ascending: false }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result[0].factor).toEqual({ type: 'fundamental', name: 'pe_ratio' });
      expect(result[0].ascending).toBe(false);
    });

    it('should default type to fundamental when not specified', () => {
      const config = [
        { name: 'pe_ratio' }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result[0].factor.type).toBe('fundamental');
    });

    it('should default ascending to true when not specified', () => {
      const config = [
        { factor: { type: 'fundamental', name: 'pe_ratio' } }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result[0].ascending).toBe(true);
    });

    it('should set ascending to false when ascending is explicitly false', () => {
      const config = [
        { factor: { type: 'fundamental', name: 'pe_ratio' }, ascending: false }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result[0].ascending).toBe(false);
    });

    it('should default weight to 1 when not specified', () => {
      const config = [
        { factor: { type: 'fundamental', name: 'pe_ratio' } }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result[0].weight).toBe(1);
    });

    it('should handle multiple rules', () => {
      const config = [
        { factor: { type: 'fundamental', name: 'pe_ratio' }, ascending: true, weight: 0.6 },
        { factor: { type: 'fundamental', name: 'pb_ratio' }, ascending: true, weight: 0.4 }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result.length).toBe(2);
    });

    it('should normalize weights from config', () => {
      const config = [
        { factor: { type: 'fundamental', name: 'pe_ratio' }, weight: 2 },
        { factor: { type: 'fundamental', name: 'pb_ratio' }, weight: 2 }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result[0].weight).toBe(0.5);
      expect(result[1].weight).toBe(0.5);
    });

    it('should handle pricing type factors', () => {
      const config = [
        { type: 'pricing', name: 'turnover_rate', ascending: false }
      ];
      const result = SortingBuilder.fromConfig(config);
      expect(result[0].factor.type).toBe('pricing');
      expect(result[0].factor.name).toBe('turnover_rate');
    });
  });
});

describe('validateSortingRule', () => {
  describe('missing factor', () => {
    it('should return error when factor is missing', () => {
      const result = validateSortingRule({ ascending: true, weight: 0.5 });
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['缺少 factor']);
    });
  });

  describe('factor missing type', () => {
    it('should return error when factor.type is missing', () => {
      const result = validateSortingRule({
        factor: { name: 'pe_ratio' },
        ascending: true
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['factor 缺少 type']);
    });
  });

  describe('factor missing name', () => {
    it('should return error when factor.name is missing', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental' },
        ascending: true
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['factor 缺少 name']);
    });
  });

  describe('weight boundary values', () => {
    it('should return error when weight < 0', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        weight: -0.1
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['weight 应在 0-1 之间']);
    });

    it('should return error when weight > 1', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        weight: 1.5
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['weight 应在 0-1 之间']);
    });

    it('should pass when weight is 0', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        weight: 0
      });
      expect(result.valid).toBe(true);
    });

    it('should pass when weight is 1', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        weight: 1
      });
      expect(result.valid).toBe(true);
    });

    it('should pass when weight is between 0 and 1', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        weight: 0.5
      });
      expect(result.valid).toBe(true);
    });

    it('should pass when weight is undefined', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' }
      });
      expect(result.valid).toBe(true);
    });
  });

  describe('return value', () => {
    it('should return valid and errors array', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' }
      });
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('errors');
      expect(Array.isArray(result.errors)).toBe(true);
    });

    it('should return valid true for correct rule', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        ascending: true,
        weight: 0.5
      });
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });
  });

  describe('multiple errors', () => {
    it('should return multiple errors', () => {
      const result = validateSortingRule({
        factor: {},
        weight: 2
      });
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBe(3);
      expect(result.errors).toContain('factor 缺少 type');
      expect(result.errors).toContain('factor 缺少 name');
      expect(result.errors).toContain('weight 应在 0-1 之间');
    });
  });

  describe('valid rules', () => {
    it('should pass for valid rule without weight', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        ascending: true
      });
      expect(result.valid).toBe(true);
    });

    it('should pass for valid rule with all fields', () => {
      const result = validateSortingRule({
        factor: { type: 'fundamental', name: 'pe_ratio' },
        ascending: false,
        weight: 0.7
      });
      expect(result.valid).toBe(true);
    });

    it('should pass for pricing type factor', () => {
      const result = validateSortingRule({
        factor: { type: 'pricing', name: 'turnover_rate' },
        weight: 0.3
      });
      expect(result.valid).toBe(true);
    });

    it('should pass for extra type factor', () => {
      const result = validateSortingRule({
        factor: { type: 'extra', name: 'listed_days' }
      });
      expect(result.valid).toBe(true);
    });
  });
});