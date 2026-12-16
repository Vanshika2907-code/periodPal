export type Page = 'home' | 'tracker' | 'nutrition' | 'insights' | 'pcos' | 'settings' | 'student'
export type Cycle = { id: string; startDate: string; endDate: string; flow: 'Light' | 'Medium' | 'Heavy'; pain: number; symptoms: string[]; mood: string; energy: string; notes?: string; sleepHours?: number; stress?: number; exercise?: string; discharge?: string }
export type DailyLog = { id: string; date: string; symptoms: string[]; mood: string; energy: string; pain: number; concentration?: number; stress?: number; sleepHours?: number; sleepQuality?: string; productivity?: number; exercise?: string; discharge?: string; notes?: string }
export type WellnessCheckin = { id: string; date: string; energy: string; mood: string; concentration: number; stress: number; sleepHours: number; sleepQuality: string; pain: number; productivity: number; symptoms: string[]; notes: string }
export type PcosEntry = { id: string; date: string; symptoms: { name: string; severity: number; trend: 'improving' | 'same' | 'worsening' }[]; startedAt?: string; notes: string; mood?: string; energy?: string; sleepHours?: number; exercise?: string; nutrition?: string; waterGlasses?: number; medication?: string }
export type StudentEventCategory = 'Exam' | 'Assignment' | 'Presentation' | 'Submission' | 'Travel' | 'Event'
export type StudentChecklistItem = { id: string; title: string; done: boolean; custom?: boolean }
export type RescueTopic = { id: string; title: string; confidence: number; priority: 'high' | 'medium' | 'quick'; done: boolean }
export type RescueTask = { id: string; title: string; date: string; hours: number; priority: 'high' | 'medium' | 'quick'; done: boolean; topicId?: string }
export type ExamReflection = { preparedness: number; periodOverlap: boolean; symptoms: string[]; affectedPreparation: boolean; nextTime: string }
export type StudentEvent = { id: string; date: string; title: string; category: StudentEventCategory; time?: string; checklist?: StudentChecklistItem[]; reminderDays?: number[]; useSymptomContext?: boolean; topics?: RescueTopic[]; availableHours?: number; rescueTasks?: RescueTask[]; reflection?: ExamReflection }
export type PCOSResult = { score: number; band: 'few' | 'some' | 'several'; answers: Record<string, boolean>; other: string; completedAt: string }
export type UserData = {
	profile: {
		name: string;
		diet: string;
		weight: string;
		height: string;
		age: string;
		healthConditions: string;
	};
	cycles: Cycle[];
	logs: DailyLog[];
	pcosResult: PCOSResult | null;
	studentEvents: StudentEvent[];
	wellnessCheckins?: WellnessCheckin[];
	pcosEntries?: PcosEntry[];
	savedMeals?: { id: string; name: string }[];
	nutritionPreferences?: { allergies: string[]; dislikes: string[]; budget: 'any' | 'low' | 'medium' };
	completedSuggestions?: string[];
	savedSuggestions?: string[];
	setupComplete?: boolean
}
export type Phase = 'Period' | 'Follicular' | 'Ovulation' | 'Luteal'
