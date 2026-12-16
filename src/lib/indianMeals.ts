import type { Phase } from '../types'

export type IndianMeal = { id: string; name: string; detail: string; phase: Phase[]; meal: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'; diet: 'vegetarian' | 'vegan' | 'egg' | 'non-vegetarian'; budget: 'low' | 'medium'; tags: string[]; hostelFriendly: boolean }

export const indianMeals: IndianMeal[] = [
  { id: 'poha', name: 'Vegetable poha', detail: 'Flattened rice with peas, peanuts, lemon and seasonal vegetables.', phase: ['Period', 'Follicular'], meal: 'Breakfast', diet: 'vegan', budget: 'low', tags: ['iron', 'fibre'], hostelFriendly: true },
  { id: 'idli-sambar', name: 'Idli with sambar', detail: 'Steamed idli with lentil and vegetable sambar.', phase: ['Follicular', 'Ovulation'], meal: 'Breakfast', diet: 'vegan', budget: 'low', tags: ['protein', 'fibre'], hostelFriendly: true },
  { id: 'ragi-dosa', name: 'Ragi dosa', detail: 'Ragi dosa with chutney or a bowl of sambar.', phase: ['Period', 'Luteal'], meal: 'Breakfast', diet: 'vegan', budget: 'low', tags: ['iron', 'fibre'], hostelFriendly: true },
  { id: 'moong-chilla', name: 'Moong dal chilla', detail: 'Savoury lentil pancakes with coriander chutney.', phase: ['Follicular', 'Ovulation'], meal: 'Breakfast', diet: 'vegan', budget: 'low', tags: ['protein'], hostelFriendly: false },
  { id: 'upma', name: 'Vegetable upma', detail: 'Semolina with vegetables, peas and a side of curd if you enjoy it.', phase: ['Period', 'Luteal'], meal: 'Breakfast', diet: 'vegetarian', budget: 'low', tags: ['fibre'], hostelFriendly: true },
  { id: 'besan-cheela', name: 'Besan cheela', detail: 'Chickpea-flour pancakes with tomato or leafy greens.', phase: ['Period', 'Follicular'], meal: 'Breakfast', diet: 'vegan', budget: 'low', tags: ['protein', 'iron'], hostelFriendly: true },
  { id: 'oats', name: 'Masala oats', detail: 'Oats cooked with vegetables and mild spices; add seeds if available.', phase: ['Luteal'], meal: 'Breakfast', diet: 'vegan', budget: 'low', tags: ['fibre'], hostelFriendly: true },
  { id: 'dal-rice', name: 'Dal, rice & sabzi', detail: 'A familiar plate with lentils, rice and any seasonal vegetable.', phase: ['Period', 'Follicular'], meal: 'Lunch', diet: 'vegan', budget: 'low', tags: ['protein', 'iron', 'fibre'], hostelFriendly: true },
  { id: 'paneer-roti', name: 'Roti with paneer bhurji', detail: 'Whole-wheat roti with paneer, tomato and vegetables.', phase: ['Follicular', 'Ovulation'], meal: 'Lunch', diet: 'vegetarian', budget: 'medium', tags: ['protein'], hostelFriendly: false },
  { id: 'rajma', name: 'Rajma chawal', detail: 'Kidney beans with rice and a side of vegetables or salad.', phase: ['Luteal', 'Follicular'], meal: 'Lunch', diet: 'vegan', budget: 'low', tags: ['protein', 'fibre'], hostelFriendly: true },
  { id: 'chole-roti', name: 'Chole with roti', detail: 'Chickpeas with whole-wheat roti; adjust spice to taste.', phase: ['Period', 'Ovulation'], meal: 'Lunch', diet: 'vegan', budget: 'low', tags: ['protein', 'iron', 'fibre'], hostelFriendly: true },
  { id: 'khichdi-lunch', name: 'Vegetable khichdi', detail: 'Rice and moong dal cooked with vegetables; serve with curd if preferred.', phase: ['Period', 'Luteal'], meal: 'Lunch', diet: 'vegetarian', budget: 'low', tags: ['protein'], hostelFriendly: true },
  { id: 'curd-rice', name: 'Curd rice', detail: 'Rice with curd and a simple tempering; add cucumber or fruit on the side.', phase: ['Ovulation', 'Follicular'], meal: 'Lunch', diet: 'vegetarian', budget: 'low', tags: ['comfort'], hostelFriendly: true },
  { id: 'millet-bowl', name: 'Millet, dal & vegetables', detail: 'A millet bowl with dal and seasonal vegetables.', phase: ['Luteal', 'Period'], meal: 'Lunch', diet: 'vegan', budget: 'medium', tags: ['fibre', 'protein'], hostelFriendly: false },
  { id: 'moong-khichdi', name: 'Moong dal khichdi', detail: 'A gentle rice and lentil meal with vegetables and a little ghee if desired.', phase: ['Period', 'Luteal'], meal: 'Dinner', diet: 'vegetarian', budget: 'low', tags: ['protein'], hostelFriendly: true },
  { id: 'dalia', name: 'Vegetable dalia', detail: 'Broken wheat with vegetables and a side of curd or roasted chana.', phase: ['Follicular', 'Luteal'], meal: 'Dinner', diet: 'vegetarian', budget: 'low', tags: ['fibre'], hostelFriendly: true },
  { id: 'paneer-veg', name: 'Paneer with vegetables', detail: 'Paneer and vegetables served with roti or rice.', phase: ['Ovulation', 'Follicular'], meal: 'Dinner', diet: 'vegetarian', budget: 'medium', tags: ['protein'], hostelFriendly: false },
  { id: 'roti-dal', name: 'Roti with dal', detail: 'Whole-wheat roti, lentils and a vegetable side.', phase: ['Period', 'Luteal'], meal: 'Dinner', diet: 'vegan', budget: 'low', tags: ['protein', 'iron'], hostelFriendly: true },
  { id: 'egg-bhurji', name: 'Egg bhurji with roti', detail: 'Eggs with tomato and vegetables, served with roti.', phase: ['Ovulation', 'Follicular'], meal: 'Dinner', diet: 'egg', budget: 'medium', tags: ['protein'], hostelFriendly: true },
  { id: 'chicken-dal', name: 'Chicken, dal & rice', detail: 'A simple chicken portion with lentils, rice and vegetables.', phase: ['Follicular', 'Ovulation'], meal: 'Dinner', diet: 'non-vegetarian', budget: 'medium', tags: ['protein'], hostelFriendly: false },
  { id: 'roasted-chana', name: 'Roasted chana & fruit', detail: 'A portable snack with roasted chickpeas and a seasonal fruit.', phase: ['Period', 'Follicular', 'Ovulation', 'Luteal'], meal: 'Snack', diet: 'vegan', budget: 'low', tags: ['protein', 'iron', 'hostel-friendly'], hostelFriendly: true },
  { id: 'peanut-banana', name: 'Banana with peanuts', detail: 'A simple filling snack using easy-to-find ingredients.', phase: ['Period', 'Follicular', 'Ovulation', 'Luteal'], meal: 'Snack', diet: 'vegan', budget: 'low', tags: ['hostel-friendly'], hostelFriendly: true },
  { id: 'yogurt-fruit', name: 'Curd with fruit', detail: 'Curd or soy curd with fruit and a sprinkle of seeds.', phase: ['Period', 'Follicular', 'Ovulation', 'Luteal'], meal: 'Snack', diet: 'vegetarian', budget: 'low', tags: ['protein'], hostelFriendly: true },
]

export function getMeals(phase: Phase, diet: string, preferences: { allergies?: string[]; dislikes?: string[]; budget?: string }) {
  const allergyTerms = (preferences.allergies ?? []).map((term) => term.trim().toLowerCase()).filter(Boolean)
  const dislikes = (preferences.dislikes ?? []).map((term) => term.trim().toLowerCase()).filter(Boolean)
  const allowedDiets = diet === 'Vegan' ? ['vegan'] : diet === 'Eggetarian' ? ['vegan', 'vegetarian', 'egg'] : diet === 'Non-vegetarian' ? ['vegan', 'vegetarian', 'egg', 'non-vegetarian'] : ['vegan', 'vegetarian']
  return indianMeals.filter((meal) => meal.phase.includes(phase) && allowedDiets.includes(meal.diet) && !(preferences.budget === 'low' && meal.budget !== 'low') && ![...allergyTerms, ...dislikes].some((term) => `${meal.name} ${meal.detail} ${meal.tags.join(' ')}`.toLowerCase().includes(term)))
}
