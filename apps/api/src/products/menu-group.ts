export enum MenuGroup {
  Brewing = 'brewing',
  Hot = 'hot',
  Cold = 'cold',
  Cocktails = 'cocktails',
  Food = 'food',
}

export function menuGroupForCategorySlug(slug: string): MenuGroup {
  const normalized = slug.toLowerCase();
  if (normalized.includes('filtrad') || normalized.includes('brew'))
    return MenuGroup.Brewing;
  if (normalized.includes('coctel') || normalized.includes('cocktail'))
    return MenuGroup.Cocktails;
  if (normalized.includes('fria') || normalized.includes('cold'))
    return MenuGroup.Cold;
  if (
    normalized.includes('comida') ||
    normalized.includes('food') ||
    normalized.includes('pastel')
  )
    return MenuGroup.Food;
  return MenuGroup.Hot;
}
