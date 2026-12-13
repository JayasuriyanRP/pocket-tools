export interface Oil {
  id: string;
  name: string;
  // Grams of NaOH needed to saponify 1 g of the oil (typical published values).
  sap: number;
}

export const oils: Oil[] = [
  { id: 'coconut', name: 'Coconut oil', sap: 0.183 },
  { id: 'palm', name: 'Palm oil', sap: 0.141 },
  { id: 'sesame', name: 'Sesame (gingelly) oil', sap: 0.133 },
  { id: 'groundnut', name: 'Groundnut oil', sap: 0.136 },
  { id: 'olive', name: 'Olive oil', sap: 0.134 },
  { id: 'castor', name: 'Castor oil', sap: 0.128 },
  { id: 'neem', name: 'Neem oil', sap: 0.139 },
  { id: 'mustard', name: 'Mustard oil', sap: 0.1 },
  { id: 'sunflower', name: 'Sunflower oil', sap: 0.134 },
  { id: 'ricebran', name: 'Rice bran oil', sap: 0.128 },
  { id: 'almond', name: 'Sweet almond oil', sap: 0.136 },
  { id: 'shea', name: 'Shea butter', sap: 0.128 },
  { id: 'cocoa', name: 'Cocoa butter', sap: 0.137 },
  { id: 'kokum', name: 'Kokum butter', sap: 0.135 },
];

export interface Additive {
  name: string;
  gramsPerKgOil: number;
  note: string;
}

export interface SoapPreset {
  id: string;
  name: string;
  about: string;
  blend: Record<string, number>;
  additives: Additive[];
}

const eo = (name: string): Additive => ({
  name,
  gramsPerKgOil: 25,
  note: 'Add at light trace. Check the safe usage rate for your oil.',
});

export const bathPresets: SoapPreset[] = [
  {
    id: 'bath-classic',
    name: 'Everyday bath bar',
    about: 'Hard, foamy and gentle. Uses oils found in any Indian market.',
    blend: { coconut: 30, groundnut: 35, sesame: 30, castor: 5 },
    additives: [eo('Essential oil or fragrance (optional)')],
  },
  {
    id: 'bath-creamy',
    name: 'Creamy moisturising bar',
    about: 'Shea and almond oil for dry skin; a softer, creamier lather.',
    blend: { coconut: 25, groundnut: 25, shea: 20, almond: 20, castor: 10 },
    additives: [eo('Essential oil or fragrance (optional)')],
  },
  {
    id: 'bath-palm',
    name: 'Hard long-lasting bar',
    about: 'Palm and coconut give a firm bar that lasts through the monsoon.',
    blend: { coconut: 30, palm: 30, sesame: 25, groundnut: 10, castor: 5 },
    additives: [eo('Essential oil or fragrance (optional)')],
  },
];

export const ayurvedicPresets: SoapPreset[] = [
  {
    id: 'neem-turmeric',
    name: 'Neem & turmeric (blemish-prone skin)',
    about: 'Traditional neem and haldi pairing for oily, acne-prone skin.',
    blend: { coconut: 30, palm: 25, sesame: 25, neem: 15, castor: 5 },
    additives: [
      {
        name: 'Neem leaf powder',
        gramsPerKgOil: 15,
        note: 'Sift in at trace.',
      },
      {
        name: 'Turmeric (haldi) powder',
        gramsPerKgOil: 10,
        note: 'Stains cloth. Mix with a little oil first.',
      },
      eo('Lemongrass or tea tree essential oil'),
    ],
  },
  {
    id: 'sandal-rose',
    name: 'Sandalwood & rose (soothing)',
    about: 'A cooling, fragrant bar with sandalwood and rose petal powder.',
    blend: { coconut: 30, sesame: 30, groundnut: 25, shea: 10, castor: 5 },
    additives: [
      {
        name: 'Sandalwood (chandan) powder',
        gramsPerKgOil: 20,
        note: 'Mix into oils before the lye.',
      },
      {
        name: 'Rose petal powder',
        gramsPerKgOil: 10,
        note: 'Sift in at trace.',
      },
      eo('Sandalwood or rose essential oil'),
    ],
  },
  {
    id: 'tulsi-aloe',
    name: 'Tulsi & aloe (everyday herbal)',
    about: 'Holy basil with aloe for a gentle, herbal daily bar.',
    blend: { coconut: 30, groundnut: 30, sesame: 25, shea: 10, castor: 5 },
    additives: [
      { name: 'Tulsi powder', gramsPerKgOil: 15, note: 'Sift in at trace.' },
      {
        name: 'Aloe vera powder',
        gramsPerKgOil: 10,
        note: 'Or replace part of the water with fresh aloe juice.',
      },
      eo('Tea tree or basil essential oil'),
    ],
  },
  {
    id: 'multani-neem',
    name: 'Multani mitti & neem (oil control)',
    about: 'Fuller’s earth absorbs oil; neem keeps the bar clarifying.',
    blend: { coconut: 30, palm: 25, groundnut: 20, sesame: 20, castor: 5 },
    additives: [
      {
        name: 'Multani mitti (fuller’s earth)',
        gramsPerKgOil: 30,
        note: 'Whisk into a little oil to avoid lumps.',
      },
      {
        name: 'Neem leaf powder',
        gramsPerKgOil: 10,
        note: 'Sift in at trace.',
      },
      eo('Peppermint or tea tree essential oil'),
    ],
  },
];

export interface SoapInput {
  blend: Record<string, number>;
  totalOilGrams: number;
  superfatPercent: number;
  lyeConcentrationPercent: number;
  additives: Additive[];
}

export function soap(input: SoapInput) {
  const { blend, totalOilGrams, superfatPercent, lyeConcentrationPercent } =
    input;
  if (!(totalOilGrams >= 100 && totalOilGrams <= 20000))
    throw new Error('Use a total oil weight between 100 g and 20,000 g.');
  if (!(superfatPercent >= 0 && superfatPercent <= 20))
    throw new Error('Superfat should be between 0% and 20%.');
  if (!(lyeConcentrationPercent >= 25 && lyeConcentrationPercent <= 50))
    throw new Error('Lye concentration should be between 25% and 50%.');
  const entries = oils
    .map((oil) => ({ oil, percent: blend[oil.id] ?? 0 }))
    .filter((entry) => entry.percent > 0);
  if (entries.some((entry) => !Number.isFinite(entry.percent)))
    throw new Error('Enter valid oil percentages.');
  const percentTotal = entries.reduce((sum, entry) => sum + entry.percent, 0);
  if (Math.abs(percentTotal - 100) > 0.5)
    throw new Error(
      `Oil percentages add up to ${percentTotal.toFixed(1)}%. They must total 100%.`,
    );
  const lines = entries.map((entry) => ({
    ...entry.oil,
    percent: entry.percent,
    grams: (totalOilGrams * entry.percent) / percentTotal,
  }));
  const fullLye = lines.reduce((sum, line) => sum + line.grams * line.sap, 0);
  const lye = fullLye * (1 - superfatPercent / 100);
  const water =
    (lye * (100 - lyeConcentrationPercent)) / lyeConcentrationPercent;
  const additives = input.additives.map((additive) => ({
    ...additive,
    grams: (additive.gramsPerKgOil * totalOilGrams) / 1000,
  }));
  const batch = totalOilGrams + lye + water;
  return {
    lines,
    lye,
    water,
    additives,
    batch,
    bars: Math.floor((batch * 0.85) / 100),
  };
}

export interface BakingIngredient {
  id: string;
  name: string;
  // Grams in one metric cup (240 ml).
  gramsPerCup: number;
}

export const bakingIngredients: BakingIngredient[] = [
  { id: 'maida', name: 'Maida / all-purpose flour', gramsPerCup: 120 },
  { id: 'atta', name: 'Whole-wheat atta', gramsPerCup: 120 },
  { id: 'ragi', name: 'Ragi flour', gramsPerCup: 120 },
  { id: 'cornflour', name: 'Cornflour', gramsPerCup: 120 },
  { id: 'ricefour', name: 'Rice flour', gramsPerCup: 158 },
  { id: 'rava', name: 'Rava / semolina', gramsPerCup: 167 },
  { id: 'sugar', name: 'Sugar (granulated)', gramsPerCup: 200 },
  { id: 'powdered', name: 'Powdered sugar', gramsPerCup: 120 },
  { id: 'jaggery', name: 'Jaggery powder', gramsPerCup: 150 },
  { id: 'brown', name: 'Brown sugar (packed)', gramsPerCup: 210 },
  { id: 'honey', name: 'Honey', gramsPerCup: 340 },
  { id: 'butter', name: 'Butter', gramsPerCup: 227 },
  { id: 'ghee', name: 'Ghee', gramsPerCup: 218 },
  { id: 'oil', name: 'Cooking oil', gramsPerCup: 216 },
  { id: 'milk', name: 'Milk', gramsPerCup: 245 },
  { id: 'curd', name: 'Curd / yogurt', gramsPerCup: 245 },
  { id: 'water', name: 'Water', gramsPerCup: 240 },
  { id: 'cocoa', name: 'Cocoa powder', gramsPerCup: 85 },
  { id: 'oats', name: 'Rolled oats', gramsPerCup: 90 },
  { id: 'nuts', name: 'Chopped nuts', gramsPerCup: 140 },
  { id: 'condensed', name: 'Condensed milk', gramsPerCup: 306 },
  { id: 'salt', name: 'Salt', gramsPerCup: 288 },
];

const CUP_ML = 240;
export const bakingUnits = {
  cup: CUP_ML,
  tbsp: 15,
  tsp: 5,
  ml: 1,
} as const;
export type VolumeUnit = keyof typeof bakingUnits;

export function bakingConvert(
  ingredient: BakingIngredient,
  amount: number,
  unit: VolumeUnit | 'g',
) {
  if (!(amount > 0)) throw new Error('Enter an amount above zero.');
  const gramsPerMl = ingredient.gramsPerCup / CUP_ML;
  const ml = unit === 'g' ? amount / gramsPerMl : amount * bakingUnits[unit];
  return {
    grams: ml * gramsPerMl,
    ml,
    cups: ml / CUP_ML,
    tbsp: ml / bakingUnits.tbsp,
    tsp: ml / bakingUnits.tsp,
  };
}

const gasMarks: [number, string][] = [
  [140, '1'],
  [150, '2'],
  [160, '3'],
  [180, '4'],
  [190, '5'],
  [200, '6'],
  [220, '7'],
  [230, '8'],
  [240, '9'],
];

export function ovenTemperature(value: number, from: 'C' | 'F') {
  if (!(value > 0)) throw new Error('Enter a temperature above zero.');
  const celsius = from === 'C' ? value : ((value - 32) * 5) / 9;
  if (celsius > 300) throw new Error('That is hotter than a home oven.');
  const nearest = gasMarks.reduce((best, mark) =>
    Math.abs(mark[0] - celsius) < Math.abs(best[0] - celsius) ? mark : best,
  );
  return {
    celsius,
    fahrenheit: (celsius * 9) / 5 + 32,
    fanCelsius: celsius - 20,
    gas: celsius < 130 ? '¼–½' : nearest[1],
  };
}

export function tinScale(fromDiameter: number, toDiameter: number) {
  if (!(fromDiameter > 0) || !(toDiameter > 0))
    throw new Error('Enter both tin diameters.');
  return (toDiameter / fromDiameter) ** 2;
}

export interface RecipeIngredient {
  item: string;
  amount: number;
  unit: 'g' | 'ml' | 'tsp' | 'tbsp' | 'pc';
}

export interface Recipe {
  id: string;
  name: string;
  about: string;
  serves: number;
  yieldLabel: string;
  prep: string;
  bake: string;
  celsius: number;
  tin: string;
  eggless: boolean;
  ingredients: RecipeIngredient[];
  steps: string[];
}

const i = (
  item: string,
  amount: number,
  unit: RecipeIngredient['unit'],
): RecipeIngredient => ({ item, amount, unit });

export const recipes: Recipe[] = [
  {
    id: 'sponge',
    name: 'Eggless vanilla sponge',
    about: 'A soft curd-based sponge that works for birthdays and tea time.',
    serves: 8,
    yieldLabel: 'slices',
    prep: '15 min',
    bake: '35 min',
    celsius: 180,
    tin: '18 cm round tin',
    eggless: true,
    ingredients: [
      i('Maida', 150, 'g'),
      i('Powdered sugar', 130, 'g'),
      i('Thick curd', 120, 'g'),
      i('Oil', 80, 'ml'),
      i('Milk', 60, 'ml'),
      i('Baking powder', 1.5, 'tsp'),
      i('Baking soda', 0.5, 'tsp'),
      i('Vanilla extract', 1, 'tsp'),
    ],
    steps: [
      'Preheat the oven to 180 °C and grease and line the tin.',
      'Whisk curd, sugar and oil until the sugar dissolves. Stir in milk and vanilla.',
      'Sift maida, baking powder and baking soda over the wet mix and fold gently until just smooth.',
      'Pour into the tin, tap once on the counter and bake for 30–35 minutes until a skewer comes out clean.',
      'Cool in the tin for 10 minutes, then on a rack before cutting.',
    ],
  },
  {
    id: 'banana',
    name: 'Whole-wheat banana bread',
    about: 'Atta and jaggery make this a wholesome, naturally sweet loaf.',
    serves: 8,
    yieldLabel: 'slices',
    prep: '15 min',
    bake: '45 min',
    celsius: 180,
    tin: '20 × 10 cm loaf tin',
    eggless: true,
    ingredients: [
      i('Ripe bananas', 3, 'pc'),
      i('Whole-wheat atta', 180, 'g'),
      i('Jaggery powder', 100, 'g'),
      i('Oil', 70, 'ml'),
      i('Thick curd', 60, 'g'),
      i('Baking soda', 1, 'tsp'),
      i('Baking powder', 0.5, 'tsp'),
      i('Cinnamon powder', 0.5, 'tsp'),
      i('Chopped walnuts', 50, 'g'),
    ],
    steps: [
      'Preheat the oven to 180 °C and line the loaf tin.',
      'Mash the bananas well, then whisk in jaggery, oil and curd.',
      'Mix atta, baking soda, baking powder and cinnamon, then fold into the banana mix. Add the walnuts.',
      'Pour into the tin and bake for 40–45 minutes. Cover with foil if the top browns too fast.',
      'Rest for 15 minutes before slicing.',
    ],
  },
  {
    id: 'nankhatai',
    name: 'Nankhatai',
    about: 'Crumbly ghee and cardamom shortbread cookies, no eggs needed.',
    serves: 16,
    yieldLabel: 'cookies',
    prep: '15 min',
    bake: '18 min',
    celsius: 160,
    tin: 'Lined baking tray',
    eggless: true,
    ingredients: [
      i('Maida', 120, 'g'),
      i('Besan (gram flour)', 40, 'g'),
      i('Soft ghee', 100, 'g'),
      i('Powdered sugar', 80, 'g'),
      i('Cardamom powder', 0.5, 'tsp'),
      i('Baking powder', 0.25, 'tsp'),
      i('Slivered pistachios', 2, 'tbsp'),
    ],
    steps: [
      'Preheat the oven to 160 °C.',
      'Beat the ghee and sugar until pale and creamy.',
      'Sift in maida, besan, baking powder and cardamom and bring together into a soft dough without kneading.',
      'Roll into small balls, flatten slightly, press a pistachio sliver on top and place apart on the tray.',
      'Bake for 16–18 minutes until pale golden. They firm up as they cool.',
    ],
  },
  {
    id: 'brownie',
    name: 'Fudgy chocolate brownies',
    about: 'Dense, shiny-topped brownies from pantry basics.',
    serves: 9,
    yieldLabel: 'squares',
    prep: '15 min',
    bake: '24 min',
    celsius: 180,
    tin: '20 cm square tin',
    eggless: false,
    ingredients: [
      i('Butter', 100, 'g'),
      i('Dark chocolate', 60, 'g'),
      i('Sugar', 150, 'g'),
      i('Eggs', 2, 'pc'),
      i('Cocoa powder', 40, 'g'),
      i('Maida', 60, 'g'),
      i('Vanilla extract', 1, 'tsp'),
      i('Salt', 0.25, 'tsp'),
    ],
    steps: [
      'Preheat the oven to 180 °C and line the tin.',
      'Melt butter and chocolate together, then stir in the sugar.',
      'Beat in the eggs one at a time and add the vanilla.',
      'Fold in sifted cocoa, maida and salt until just combined.',
      'Bake for 22–25 minutes; the centre should look just set. Cool fully before cutting.',
    ],
  },
  {
    id: 'bread',
    name: 'Simple white bread loaf',
    about: 'A reliable first yeast bread for a home oven.',
    serves: 10,
    yieldLabel: 'slices',
    prep: '2 h 30 min incl. rising',
    bake: '30 min',
    celsius: 190,
    tin: '20 × 10 cm loaf tin',
    eggless: true,
    ingredients: [
      i('Maida', 300, 'g'),
      i('Lukewarm water', 190, 'ml'),
      i('Instant yeast', 1.5, 'tsp'),
      i('Sugar', 1, 'tbsp'),
      i('Salt', 1, 'tsp'),
      i('Oil or melted butter', 2, 'tbsp'),
    ],
    steps: [
      'Mix yeast, sugar and water and rest for 5 minutes until frothy.',
      'Add maida, salt and oil and knead for 10 minutes until smooth and elastic.',
      'Cover and let it double, about 1 hour in a warm spot.',
      'Shape into a loaf, place in the greased tin and let it rise again for 30–40 minutes.',
      'Bake at 190 °C for 28–32 minutes until it sounds hollow when tapped.',
    ],
  },
  {
    id: 'ragi-cookies',
    name: 'Ragi & jaggery cookies',
    about: 'Finger millet cookies with a gentle caramel sweetness.',
    serves: 18,
    yieldLabel: 'cookies',
    prep: '15 min',
    bake: '15 min',
    celsius: 170,
    tin: 'Lined baking tray',
    eggless: true,
    ingredients: [
      i('Ragi flour', 100, 'g'),
      i('Whole-wheat atta', 50, 'g'),
      i('Butter or ghee', 90, 'g'),
      i('Jaggery powder', 70, 'g'),
      i('Milk', 2, 'tbsp'),
      i('Baking powder', 0.5, 'tsp'),
      i('Cardamom powder', 0.25, 'tsp'),
    ],
    steps: [
      'Preheat the oven to 170 °C.',
      'Cream the butter and jaggery until smooth.',
      'Add ragi, atta, baking powder and cardamom, then the milk, and mix into a dough.',
      'Roll to 1 cm thick, cut rounds and place on the tray.',
      'Bake for 14–16 minutes and cool on the tray; they crisp up as they cool.',
    ],
  },
];

export function scaleRecipe(recipe: Recipe, servings: number) {
  if (!(servings > 0 && servings <= 500))
    throw new Error('Enter a serving count between 1 and 500.');
  const factor = servings / recipe.serves;
  return {
    factor,
    ingredients: recipe.ingredients.map((ingredient) => ({
      ...ingredient,
      amount: ingredient.amount * factor,
    })),
  };
}

const quarters = ['', '¼', '½', '¾'];

export function formatAmount(amount: number, unit: RecipeIngredient['unit']) {
  if (unit === 'g' || unit === 'ml') return `${Math.round(amount)} ${unit}`;
  const quarter = Math.max(1, Math.round(amount * 4));
  const whole = Math.floor(quarter / 4);
  const text = `${whole > 0 ? whole : ''}${quarters[quarter % 4]}`;
  return unit === 'pc' ? text : `${text} ${unit}`;
}
