import { SceneryItem } from '../types';

/**
 * Semantic parser for theatrical scenery items from natural language text prompts.
 * Used as high-fidelity architectural fallback and offline engineering generator.
 */
export function parseSemanticScenery(prompt: string): SceneryItem[] {
  const cleanPrompt = (prompt || '').trim();
  const lower = cleanPrompt.toLowerCase();

  // 1. Detect location prepositional phrases (e.g. "на помості 0.8м", "на станку")
  const isOnPlatformPhrase = lower.includes('на помост') || lower.includes('на станк') || lower.includes('на подиум') || lower.includes('на платформ');
  let platformElevation = 0;
  if (isOnPlatformPhrase) {
    const elevMatch = cleanPrompt.match(/(?:на\s+(?:помості|помосте|станку|подиуме|платформі|платформе))\s*(?:висотою|высотой|h\s*=?)?\s*(\d+[.,]?\d*)\s*(?:м|m)?/i) ||
                      cleanPrompt.match(/(?:висотою|высотой)\s*(\d+[.,]?\d*)\s*(?:м|m)?\s*(?:на\s+(?:помості|помосте))/i);
    if (elevMatch) {
      platformElevation = parseFloat(elevMatch[1].replace(',', '.'));
    } else {
      platformElevation = 0.8; // Standard theatrical platform height
    }
  }

  // 2. Identify the primary subject noun
  const hasFurnitureNoun = lower.includes('стіл') || lower.includes('стол') || 
                           lower.includes('стілець') || lower.includes('стул') || 
                           lower.includes('крісл') || lower.includes('кресл') || 
                           lower.includes('трон') || lower.includes('диван') || 
                           lower.includes('шаф') || lower.includes('ліжк') || 
                           lower.includes('кроват') || lower.includes('банкетк') || 
                           lower.includes('лавка') || lower.includes('лавк') || 
                           lower.includes('комод') || lower.includes('пуф');

  const hasTextileNoun = lower.includes('завіс') || lower.includes('завес') || 
                         lower.includes('куліс') || lower.includes('кулис') || 
                         lower.includes('падуг') || lower.includes('задник') || 
                         lower.includes('штор') || lower.includes('драпір') || 
                         lower.includes('тюль');

  const hasStructureNoun = (lower.includes('поміст') || lower.includes('помост') || 
                            lower.includes('станок') || lower.includes('сходи') || 
                            lower.includes('лестниц') || lower.includes('колона') || 
                            lower.includes('колонн') || lower.includes('подиум') || 
                            lower.includes('куб') || lower.includes('арка') || 
                            lower.includes('пандус')) && !isOnPlatformPhrase;

  // Determine true category
  let cat: 'furniture' | 'structure' | 'textile' | 'scenery' = 'scenery';
  if (hasFurnitureNoun) cat = 'furniture';
  else if (hasTextileNoun) cat = 'textile';
  else if (hasStructureNoun) cat = 'structure';
  else if (lower.includes('скриня') || lower.includes('сундук') || lower.includes('дзеркал') || lower.includes('зеркал') || lower.includes('статуя') || lower.includes('ліхтар')) cat = 'scenery';
  else if (isOnPlatformPhrase) cat = 'furniture';

  const isPlatform = cat === 'structure' && (lower.includes('поміст') || lower.includes('помост') || lower.includes('станок') || lower.includes('подиум') || lower.includes('платформ'));

  // 3. Extract dimensions from prompt
  let width = isPlatform ? 3.0 : cat === 'textile' ? 1.0 : cat === 'furniture' ? (lower.includes('стіл') || lower.includes('стол') ? 1.8 : 0.6) : 1.2;
  let depth = isPlatform ? 2.0 : cat === 'textile' ? 0.3 : cat === 'furniture' ? (lower.includes('стіл') || lower.includes('стол') ? 0.9 : 0.6) : 0.8;
  let height = isPlatform ? 0.8 : cat === 'textile' ? 4.0 : cat === 'furniture' ? (lower.includes('стіл') || lower.includes('стол') ? 0.8 : 0.9) : 1.0;

  // Match dimension pairs: "2.2 × 1", "3x2", "2.2*1.0"
  const dimPairMatch = cleanPrompt.match(/(\d+[.,]?\d*)\s*(?:х|x|×|\*)\s*(\d+[.,]?\d*)/i);
  if (dimPairMatch) {
    const val1 = parseFloat(dimPairMatch[1].replace(',', '.'));
    const val2 = parseFloat(dimPairMatch[2].replace(',', '.'));
    if (cat === 'textile') {
      // In theatrical curtains: height is usually the larger dimension
      if (val1 >= val2) {
        height = val1;
        width = val2;
        depth = 0.3;
      } else {
        height = val2;
        width = val1;
        depth = 0.3;
      }
    } else {
      width = val1;
      depth = val2;
    }
  }

  // Keywords for width/depth/height (accounting for inflections like "высотой", "висотою", "шириной", etc.)
  const heightFirstMatch = cleanPrompt.match(/(?:висот[а-яa-z]*|высот[а-яa-z]*|заввишки|height|h\s*[:=]?)\s*(\d+[.,]?\d*)\s*(?:м|m)?/i);
  const heightSecondMatch = cleanPrompt.match(/(\d+[.,]?\d*)\s*(?:м|m)?\s*(?:висот[а-яa-z]*|высот[а-яa-z]*|заввишки|height)/i);
  const heightMatch = heightFirstMatch || heightSecondMatch;
  if (heightMatch && !isOnPlatformPhrase) {
    height = parseFloat(heightMatch[1].replace(',', '.'));
  }

  const widthFirstMatch = cleanPrompt.match(/(?:ширин[а-яa-z]*|width|w\s*[:=]?)\s*(\d+[.,]?\d*)\s*(?:м|m)?/i);
  const widthSecondMatch = cleanPrompt.match(/(\d+[.,]?\d*)\s*(?:м|m)?\s*(?:ширин[а-яa-z]*|завширшки|width)/i);
  const widthMatch = widthFirstMatch || widthSecondMatch;
  if (widthMatch) width = parseFloat(widthMatch[1].replace(',', '.'));

  const depthFirstMatch = cleanPrompt.match(/(?:глибин[а-яa-z]*|глубин[а-яa-z]*|depth|d\s*[:=]?)\s*(\d+[.,]?\d*)\s*(?:м|m)?/i);
  const depthSecondMatch = cleanPrompt.match(/(\d+[.,]?\d*)\s*(?:м|m)?\s*(?:глубин[а-яa-z]*|глибин[а-яa-z]*|depth)/i);
  const depthMatch = depthFirstMatch || depthSecondMatch;
  if (depthMatch) depth = parseFloat(depthMatch[1].replace(',', '.'));

  // 4. Material detection
  let material = 'дерево';
  if (lower.includes('дуб')) material = 'дуб';
  else if (lower.includes('камен') || lower.includes('камін') || lower.includes('мрамор') || lower.includes('мармур') || lower.includes('граніт')) material = 'камінь';
  else if (lower.includes('метал') || lower.includes('кован') || lower.includes('сталь')) material = 'метал';
  else if (lower.includes('оксамит') || lower.includes('бархат')) material = 'оксамит';
  else if (lower.includes('шовк') || lower.includes('шелк')) material = 'шовк';
  else if (isPlatform) material = 'дерево/сталь';

  // 5. Color extraction
  let color = '#92400e';
  if (material === 'камінь') color = '#475569';
  else if (material === 'оксамит' || lower.includes('червон') || lower.includes('красн') || lower.includes('багрян')) color = '#991b1b';
  else if (lower.includes('темн') && (lower.includes('дерев') || lower.includes('дуб'))) color = '#451a03';
  else if (lower.includes('золот') && !material.includes('камін')) color = '#d97706';
  else if (lower.includes('син') || lower.includes('блакит') || lower.includes('голуб')) color = '#1e3a8a';
  else if (lower.includes('чорн') || lower.includes('черн')) color = '#0f172a';
  else if (lower.includes('біл') || lower.includes('бел') || lower.includes('мармур')) color = '#cbd5e1';
  else if (cat === 'structure') color = '#334155';
  else if (cat === 'textile') color = '#1e293b';

  // 6. Weight extraction or approximation
  let weight = isPlatform ? 70 : cat === 'textile' ? 18 : cat === 'furniture' ? 25 : 20;
  const weightMatch = cleanPrompt.match(/(\d+)\s*(?:кг|kg)/i);
  if (weightMatch) {
    weight = parseInt(weightMatch[1], 10);
  } else if (material === 'камінь' && (lower.includes('тяж') || lower.includes('важк') || lower.includes('трон'))) {
    weight = 180;
  } else {
    if (material === 'дуб') weight = Math.max(weight, 60);
    if (lower.includes('велик') || lower.includes('больш')) weight = Math.max(weight, 55);
    if (lower.includes('тяж') || lower.includes('важк') || lower.includes('масив') || lower.includes('массив')) {
      weight = Math.max(weight, material === 'дуб' ? 68 : 55);
    }
  }

  // 7. Shape
  const isCircle = lower.includes('кругл') || lower.includes('круг') || lower.includes('овальн') || lower.includes('циліндр');
  const isLine = cat === 'textile' || lower.includes('стінк') || lower.includes('стенк') || lower.includes('ширм');
  const shape: 'rectangle' | 'circle' | 'line' = isCircle ? 'circle' : isLine ? 'line' : 'rectangle';

  // 8. Name generation
  let name = cleanPrompt;
  if (name.length > 36) {
    if (lower.includes('трон')) name = 'Трон ' + material;
    else if (lower.includes('стіл') || lower.includes('стол')) name = 'Стіл ' + material;
    else if (lower.includes('поміст') || lower.includes('помост')) name = `Поміст ${width}×${depth}м`;
    else if (lower.includes('куліс') || lower.includes('кулис')) name = `Куліса ${material}`;
    else if (lower.includes('стілець') || lower.includes('стул')) name = 'Стілець ' + (isOnPlatformPhrase ? `(h=${platformElevation}м)` : material);
    else name = name.slice(0, 35) + '…';
  }

  name = name.charAt(0).toUpperCase() + name.slice(1);

  return [
    {
      id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      category: cat,
      width: Number(Math.max(0.2, Math.min(12, width)).toFixed(2)),
      depth: Number(Math.max(0.2, Math.min(12, depth)).toFixed(2)),
      height: Number(Math.max(0.1, Math.min(10, height)).toFixed(2)),
      shape,
      isPlatform,
      platformHeight: isPlatform ? Number(height.toFixed(2)) : undefined,
      zElevation: isOnPlatformPhrase ? Number(platformElevation.toFixed(2)) : 0,
      material,
      weight: Math.max(1, Math.min(500, Math.round(weight))),
      color,
      notes: isOnPlatformPhrase ? `Встановлюється на помості висотою ${platformElevation}м` : `Матеріал: ${material}, габарити ${width}×${depth}м`,
      generatedByAI: true,
      sourcePrompt: cleanPrompt,
    }
  ];
}
