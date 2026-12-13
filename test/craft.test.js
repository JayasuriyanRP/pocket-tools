import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ayurvedicPresets,
  bakingConvert,
  bakingIngredients,
  formatAmount,
  ovenTemperature,
  recipes,
  scaleRecipe,
  soap,
  tinScale,
} from '../src/craft.ts';

const near = (actual, expected, tolerance = 0.01) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} is not near ${expected}`,
  );

test('soap lye and water follow oil weight, superfat and concentration', () => {
  const result = soap({
    blend: { olive: 100 },
    totalOilGrams: 1000,
    superfatPercent: 5,
    lyeConcentrationPercent: 33,
    additives: [],
  });
  near(result.lye, 127.3);
  near(result.water, 127.3 * (67 / 33), 0.05);
  near(result.batch, 1000 + result.lye + result.water);
});

test('soap rejects blends that do not total 100%', () => {
  assert.throws(
    () =>
      soap({
        blend: { coconut: 40, olive: 40 },
        totalOilGrams: 500,
        superfatPercent: 5,
        lyeConcentrationPercent: 33,
        additives: [],
      }),
    /100%/,
  );
});

test('every ayurvedic preset is a valid 100% blend and scales additives', () => {
  for (const preset of ayurvedicPresets) {
    const result = soap({
      blend: preset.blend,
      totalOilGrams: 500,
      superfatPercent: 6,
      lyeConcentrationPercent: 33,
      additives: preset.additives,
    });
    assert.ok(result.lye > 0);
    near(
      result.additives[0].grams,
      (preset.additives[0].gramsPerKgOil * 500) / 1000,
    );
  }
});

test('baking converts between cups, grams and spoons', () => {
  const maida = bakingIngredients.find((item) => item.id === 'maida');
  const fromCup = bakingConvert(maida, 1, 'cup');
  near(fromCup.grams, 120);
  near(fromCup.tbsp, 16);
  near(bakingConvert(maida, 240, 'g').cups, 2);
});

test('oven temperatures convert with gas mark and fan setting', () => {
  const result = ovenTemperature(180, 'C');
  near(result.fahrenheit, 356);
  assert.equal(result.gas, '4');
  near(result.fanCelsius, 160);
  near(ovenTemperature(350, 'F').celsius, 176.67, 0.01);
});

test('tin scaling uses area', () => {
  near(tinScale(18, 24), (24 / 18) ** 2);
  assert.throws(() => tinScale(0, 20));
});

test('recipes scale and format amounts', () => {
  const sponge = recipes.find((recipe) => recipe.id === 'sponge');
  const doubled = scaleRecipe(sponge, 16);
  assert.equal(doubled.ingredients[0].amount, 300);
  assert.equal(formatAmount(0.75, 'tsp'), '¾ tsp');
  assert.equal(formatAmount(1.5, 'tbsp'), '1½ tbsp');
  assert.equal(formatAmount(3, 'pc'), '3');
  assert.equal(formatAmount(150.4, 'g'), '150 g');
});
