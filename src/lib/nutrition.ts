import type { Phase, UserData } from '../types'

export type FoodSuggestion = { emoji: string; name: string; note: string }
export type MealSuggestion = { emoji: string; name: string; detail: string; time: 'Breakfast' | 'Lunch' | 'Dinner' }
export function buildNutrition(phase: Phase, data: UserData) {
  const recent = data.logs.slice(-3)
  const lowEnergy = recent.some((log) => log.energy.toLowerCase().includes('low'))
  const pain = recent.some((log) => log.pain >= 5)
  const vegetarian = ['Vegetarian', 'Vegan', 'Eggetarian'].includes(data.profile.diet)
  const protein = vegetarian
    ? { emoji: '🫘', name: 'Dal, beans & chickpeas', note: 'Plant-based protein that fits easily into familiar meals.' }
    : { emoji: '🥚', name: 'Eggs or lentils', note: 'A flexible protein option, based on what sounds good.' }
  const foods: FoodSuggestion[] = [
    { emoji: '🥬', name: 'Leafy greens', note: 'Add spinach or greens to a meal if they appeal today.' }, protein,
    { emoji: '🍊', name: 'Bright fruit', note: 'Citrus or berries pair nicely with plant-based iron foods.' },
    { emoji: '🍚', name: 'A balanced bowl', note: 'Try grains, protein and vegetables in any combination you enjoy.' },
    { emoji: '💧', name: 'Fluids through the day', note: 'Water, tea or another drink you enjoy can help you stay hydrated.' },
  ]
  const mealsByPhase: Record<Phase, MealSuggestion[]> = {
    Period: [
      { emoji: '🥣', name: 'Warm oats & berries', detail: 'Oats with fruit, seeds and your preferred milk.', time: 'Breakfast' },
      { emoji: '🍲', name: 'Dal, rice & greens', detail: 'A comforting bowl with lentils, rice and leafy vegetables.', time: 'Lunch' },
      { emoji: '🥔', name: 'Roasted veg bowl', detail: 'Potatoes, greens and a protein you enjoy, with a squeeze of lemon.', time: 'Dinner' },
    ],
    Follicular: [
      { emoji: '🥑', name: 'Avocado toast & fruit', detail: 'Whole-grain toast with avocado and a side of fresh fruit.', time: 'Breakfast' },
      { emoji: '🥗', name: 'Chickpea rainbow bowl', detail: 'Chickpeas, grains, crunchy vegetables and a bright dressing.', time: 'Lunch' },
      { emoji: '🍝', name: 'Veggie pasta', detail: 'Pasta with vegetables and beans or another protein you like.', time: 'Dinner' },
    ],
    Ovulation: [
      { emoji: '🍓', name: 'Yogurt or soy-yogurt bowl', detail: 'Top with berries, oats and seeds for a simple start.', time: 'Breakfast' },
      { emoji: '🌯', name: 'Hummus & veggie wrap', detail: 'A whole-grain wrap with hummus and crisp vegetables.', time: 'Lunch' },
      { emoji: '🍚', name: 'Ginger tofu rice bowl', detail: 'Tofu, rice and colourful vegetables with a mild sauce.', time: 'Dinner' },
    ],
    Luteal: [
      { emoji: '🍌', name: 'Banana peanut-oat bowl', detail: 'Oats with banana and nut or seed butter for a filling breakfast.', time: 'Breakfast' },
      { emoji: '🍠', name: 'Sweet potato & bean bowl', detail: 'Sweet potato, beans, greens and grains in a satisfying bowl.', time: 'Lunch' },
      { emoji: '🍛', name: 'Chickpea coconut curry', detail: 'Chickpeas and vegetables with rice; adjust spice to taste.', time: 'Dinner' },
    ],
  }
  const meals = mealsByPhase[phase].map((meal) => {
    if (data.profile.diet === 'Vegan' && meal.name.includes('Yogurt')) return { ...meal, name: 'Soy-yogurt & berry bowl' }
    return meal
  })
  let tip = phase === 'Period' ? 'During your period, balanced meals, fluids and iron-containing foods can be gentle options to consider.'
    : phase === 'Follicular' ? 'After your period, a mix of protein, fruits and vegetables can make a satisfying foundation.'
      : phase === 'Ovulation' ? 'Around ovulation, keep it simple with regular balanced meals and fluids that suit you.'
        : 'Before your period, regular balanced meals and familiar foods can be a comforting rhythm.'
  if (lowEnergy) tip += ' You have noted lower energy recently; easy, satisfying meals may feel more manageable.'
  else if (pain) tip += ' You have noted discomfort recently; choose foods and drinks that feel comfortable for you.'
  if (data.pcosResult && data.pcosResult.band !== 'few') tip += ' Fibre-rich foods, protein and whole grains are general wellness options for steady, satisfying meals.'
  return { foods, meals, tip }
}

export function buildInsight(data: UserData, phase: Phase) {
  const recent = data.logs.slice(-3)
  const counts = new Map<string, number>()
  recent.forEach((log) => log.symptoms.forEach((symptom) => counts.set(symptom, (counts.get(symptom) ?? 0) + 1)))
  const patterns = [...counts].filter(([, count]) => count >= 2).map(([name]) => name)
  const lowEnergyPeriods = data.cycles.slice(-3).filter((cycle) => cycle.energy.toLowerCase().includes('low')).length
  let title = 'Your patterns are still taking shape.'
  let body = 'As you add a few more entries, Period Pal can help you reflect on what repeats. Every cycle is individual, and variation can be normal.'
  if (patterns.length) {
    title = `${patterns.slice(0, 2).join(' and ')} came up more than once.`
    body = `You’ve noted ${patterns.slice(0, 2).join(' and ').toLowerCase()} in more than one recent entry. This is only an observation, not a diagnosis. You can keep tracking whether the pattern continues.`
  } else if (lowEnergyPeriods >= 2) {
    title = 'Low energy showed up in recent periods.'
    body = 'You have logged lower energy during more than one period. Regular balanced meals, fluids and foods containing iron and protein are general options to consider. Keep tracking to see whether this pattern repeats.'
  } else if (data.cycles.length) {
    title = `You’re in your ${phase.toLowerCase()} phase.`
    body = `Your recent cycle data suggests the ${phase.toLowerCase()} phase. Predictions are estimates, so keep noticing how you feel and log any changes that matter to you.`
  }
  return { title, body, patterns }
}