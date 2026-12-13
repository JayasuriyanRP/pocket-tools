import { useState } from 'react';
import {
  ayurvedicPresets,
  bakingConvert,
  bakingIngredients,
  bakingUnits,
  bathPresets,
  formatAmount,
  oils,
  ovenTemperature,
  recipes,
  scaleRecipe,
  soap,
  tinScale,
} from '../craft.ts';
import type { SoapPreset, VolumeUnit } from '../craft.ts';
import { Field, Pick, Results, attempt, num } from './calc-ui.tsx';

function Stat({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className={`fin-stat ${strong ? 'strong' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

const g = (grams: number) =>
  grams >= 100 ? `${Math.round(grams)} g` : `${grams.toFixed(1)} g`;

function blendFor(preset: SoapPreset) {
  return Object.fromEntries(
    Object.entries(preset.blend).map(([id, percent]) => [id, String(percent)]),
  );
}

function SoapMaker({ presets }: { presets: SoapPreset[] }) {
  const [presetId, setPresetId] = useState(presets[0].id);
  const preset = presets.find((item) => item.id === presetId) ?? presets[0];
  const [blend, setBlend] = useState(() => blendFor(presets[0]));
  const [oilGrams, setOilGrams] = useState('500');
  const [superfat, setSuperfat] = useState('6');
  const [concentration, setConcentration] = useState('33');
  const numericBlend = Object.fromEntries(
    Object.entries(blend).map(([id, text]) => [id, Number(text) || 0]),
  );
  const total = Object.values(numericBlend).reduce((a, b) => a + b, 0);
  const { value, error } = attempt(() =>
    soap({
      blend: numericBlend,
      totalOilGrams: num(oilGrams),
      superfatPercent: num(superfat),
      lyeConcentrationPercent: num(concentration),
      additives: preset.additives,
    }),
  );
  return (
    <>
      <div className="craft-warning" role="note">
        <strong>Lye (sodium hydroxide) is caustic.</strong> Wear gloves and
        goggles, work in a ventilated space, always add lye to water (never the
        reverse) and keep children and pets away. Values here are typical
        published figures: double-check with a second lye calculator and test
        the cured soap before using it on skin.
      </div>
      <div className="tool-fields fin-form">
        <Pick
          label="Recipe"
          value={preset.id}
          options={presets.map((item) => [item.id, item.name])}
          onChange={(id) => {
            const next = presets.find((item) => item.id === id);
            if (!next) return;
            setPresetId(id);
            setBlend(blendFor(next));
          }}
        />
        <Field
          label="Total oils (g)"
          value={oilGrams}
          onChange={setOilGrams}
          hint="Weigh everything on a kitchen scale in grams."
        />
        <Field
          label="Superfat (%)"
          value={superfat}
          onChange={setSuperfat}
          hint="5–8% leaves some oil unsaponified for a gentler bar."
        />
        <Field
          label="Lye concentration (%)"
          value={concentration}
          onChange={setConcentration}
          hint="33% is a common starting point (about 2 parts water to 1 part lye)."
        />
      </div>
      <p className="hint">{preset.about}</p>
      <fieldset className="craft-blend">
        <legend>
          Oil blend (%) · total {total.toFixed(1)}%
          {Math.abs(total - 100) > 0.5 && ' · must be 100%'}
        </legend>
        {oils.map((oil) => (
          <label key={oil.id}>
            {oil.name}
            <input
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="any"
              value={blend[oil.id] ?? ''}
              placeholder="0"
              onChange={(event) =>
                setBlend({ ...blend, [oil.id]: event.target.value })
              }
            />
          </label>
        ))}
      </fieldset>
      <Results error={error}>
        {value && (
          <>
            <div className="fin-grid">
              <Stat label="Lye (NaOH)" value={g(value.lye)} strong />
              <Stat label="Water" value={g(value.water)} strong />
              <Stat label="Total batch" value={g(value.batch)} />
              <Stat label="Approx. 100 g bars" value={`${value.bars}`} />
            </div>
            <table className="fin-table">
              <caption>Oils to weigh</caption>
              <thead>
                <tr>
                  <th>Oil</th>
                  <th>%</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {value.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.name}</td>
                    <td>{line.percent}%</td>
                    <td>{g(line.grams)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {value.additives.length > 0 && (
              <table className="fin-table">
                <caption>Additives and notes</caption>
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th>Amount</th>
                    <th>Tip</th>
                  </tr>
                </thead>
                <tbody>
                  {value.additives.map((additive) => (
                    <tr key={additive.name}>
                      <td>{additive.name}</td>
                      <td>{g(additive.grams)}</td>
                      <td className="craft-note">{additive.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <ol className="craft-steps">
              <li>
                Weigh the water, then slowly stir in the lye. Let it cool to
                about 40 °C.
              </li>
              <li>Melt solid oils and bring all oils to about 40 °C.</li>
              <li>
                Pour the lye water into the oils and blend in short bursts until
                it reaches light trace (like thin pudding).
              </li>
              <li>
                Stir in powders and essential oils, pour into the mould and
                insulate for 24 hours.
              </li>
              <li>
                Cut after 1–2 days and cure in an airy place for 4–6 weeks
                before use.
              </li>
            </ol>
          </>
        )}
      </Results>
    </>
  );
}

const unitOptions: [VolumeUnit | 'g', string][] = [
  ['cup', 'cups (240 ml)'],
  ['tbsp', 'tablespoons'],
  ['tsp', 'teaspoons'],
  ['ml', 'millilitres'],
  ['g', 'grams'],
];

function BakingConverter() {
  const [ingredient, setIngredient] = useState(bakingIngredients[0].id);
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState<VolumeUnit | 'g'>('cup');
  const [temp, setTemp] = useState('180');
  const [scale, setScale] = useState<'C' | 'F'>('C');
  const [fromTin, setFromTin] = useState('18');
  const [toTin, setToTin] = useState('23');
  const item =
    bakingIngredients.find((entry) => entry.id === ingredient) ??
    bakingIngredients[0];
  const volume = attempt(() => bakingConvert(item, num(amount), unit));
  const oven = attempt(() => ovenTemperature(num(temp), scale));
  const tin = attempt(() => tinScale(num(fromTin), num(toTin)));
  return (
    <>
      <h3 className="fin-heading">Cups, spoons and grams</h3>
      <div className="tool-fields fin-form">
        <Pick
          label="Ingredient"
          value={ingredient}
          options={bakingIngredients.map((entry) => [entry.id, entry.name])}
          onChange={setIngredient}
        />
        <Field label="Amount" value={amount} onChange={setAmount} />
        <Pick
          label="Unit"
          value={unit}
          options={unitOptions}
          onChange={setUnit}
        />
      </div>
      <Results error={volume.error}>
        {volume.value && (
          <div className="fin-grid">
            <Stat label="Grams" value={g(volume.value.grams)} strong />
            <Stat label="Cups" value={volume.value.cups.toFixed(2)} />
            <Stat label="Tablespoons" value={volume.value.tbsp.toFixed(1)} />
            <Stat label="Teaspoons" value={volume.value.tsp.toFixed(1)} />
            <Stat
              label="Millilitres"
              value={`${Math.round(volume.value.ml)} ml`}
            />
          </div>
        )}
      </Results>
      <p className="hint">
        Uses a {bakingUnits.cup} ml metric cup, 15 ml tablespoon and 5 ml
        teaspoon. Scooped flours vary by about 10%, so weigh when you can.
      </p>
      <h3 className="fin-heading">Oven temperature</h3>
      <div className="tool-fields fin-form">
        <Field label="Temperature" value={temp} onChange={setTemp} />
        <Pick
          label="Scale"
          value={scale}
          options={[
            ['C', '°C'],
            ['F', '°F'],
          ]}
          onChange={setScale}
        />
      </div>
      <Results error={oven.error}>
        {oven.value && (
          <div className="fin-grid">
            <Stat label="°C" value={`${Math.round(oven.value.celsius)} °C`} />
            <Stat
              label="°F"
              value={`${Math.round(oven.value.fahrenheit)} °F`}
            />
            <Stat
              label="Fan / convection"
              value={`${Math.round(oven.value.fanCelsius)} °C`}
            />
            <Stat label="Gas mark" value={oven.value.gas} />
          </div>
        )}
      </Results>
      <h3 className="fin-heading">Cake tin size</h3>
      <div className="tool-fields fin-form">
        <Field
          label="Recipe tin diameter (cm)"
          value={fromTin}
          onChange={setFromTin}
        />
        <Field
          label="Your tin diameter (cm)"
          value={toTin}
          onChange={setToTin}
        />
      </div>
      <Results error={tin.error}>
        {tin.value !== undefined && (
          <div className="fin-grid">
            <Stat
              label="Multiply every ingredient by"
              value={`× ${tin.value.toFixed(2)}`}
              strong
            />
          </div>
        )}
      </Results>
      <p className="hint">
        Same-height round tins scale by area. A bigger tin usually needs a
        shorter bake, so start checking 5–10 minutes early.
      </p>
    </>
  );
}

function BakingRecipes() {
  const [recipeId, setRecipeId] = useState(recipes[0].id);
  const recipe = recipes.find((entry) => entry.id === recipeId) ?? recipes[0];
  const [servings, setServings] = useState(String(recipes[0].serves));
  const scaled = attempt(() => scaleRecipe(recipe, num(servings)));
  return (
    <>
      <div className="tool-fields fin-form">
        <Pick
          label="Recipe"
          value={recipe.id}
          options={recipes.map((entry) => [entry.id, entry.name])}
          onChange={(id) => {
            const next = recipes.find((entry) => entry.id === id);
            if (!next) return;
            setRecipeId(id);
            setServings(String(next.serves));
          }}
        />
        <Field
          label={`Makes (${recipe.yieldLabel})`}
          value={servings}
          onChange={setServings}
        />
      </div>
      <p className="hint">
        {recipe.about} {recipe.eggless ? 'Eggless.' : 'Contains egg.'} Prep{' '}
        {recipe.prep} · bake {recipe.bake} at {recipe.celsius} °C · {recipe.tin}
        .
      </p>
      <Results error={scaled.error}>
        {scaled.value && (
          <>
            {scaled.value.factor !== 1 && (
              <p className="hint">
                Scaled ×{scaled.value.factor.toFixed(2)}. For a different tin,
                check bake time and use the Baking converter to size the tin.
              </p>
            )}
            <table className="fin-table">
              <caption>Ingredients</caption>
              <tbody>
                {scaled.value.ingredients.map((ingredient) => (
                  <tr key={ingredient.item}>
                    <td>{ingredient.item}</td>
                    <td>{formatAmount(ingredient.amount, ingredient.unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ol className="craft-steps">
              {recipe.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </>
        )}
      </Results>
    </>
  );
}

export default function CraftTool({ id }: { id: string }) {
  switch (id) {
    case 'bath-soap-maker':
      return <SoapMaker presets={bathPresets} />;
    case 'ayurvedic-soap-maker':
      return <SoapMaker presets={ayurvedicPresets} />;
    case 'baking-converter':
      return <BakingConverter />;
    case 'baking-recipes':
      return <BakingRecipes />;
    default:
      return null;
  }
}
