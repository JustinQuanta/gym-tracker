export type Big3 = 'squat' | 'bench' | 'deadlift'
export type SetType = 'warmup' | 'normal' | 'drop' | 'failure'
export type Sex = 'male' | 'female'

export interface ExercisePref {
  rep_min?: number
  rep_max?: number
  increment_kg?: number
  rest_sec?: number
  /** Bar weight for plate entry (barbell exercises). Default 20, EZ bar 10. */
  bar_kg?: number
}

export interface Profile {
  id: string
  display_name: string
  sex: Sex | null
  birth_year: number | null
  bodyweight_kg: number | null
  weekly_goal: number
  reminders_enabled: boolean
  reminder_days: number[]
  reminder_time: string
  timezone: string
  color: string
  exercise_prefs: Record<string, ExercisePref>
  /** Type barbell weights as plates on one side (default true). */
  plate_entry?: boolean
}

export interface Crew {
  id: string
  name: string
  invite_code: string
}

export interface Exercise {
  id: string
  name: string
  muscle_group: string
  equipment: 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'other'
  big3: Big3 | null
  increment_kg: number
  rep_min: number
  rep_max: number
  created_by: string | null
}

export interface WorkoutSet {
  id: string
  workout_id: string
  user_id: string
  exercise_id: string
  exercise_index: number
  set_index: number
  set_type: SetType
  weight_kg: number
  reps: number
  rpe: number | null
}

export interface Reaction {
  workout_id: string
  user_id: string
  emoji: string
}

export interface Workout {
  id: string
  user_id: string
  name: string
  started_at: string
  ended_at: string | null
  notes: string | null
  bodyweight_kg: number | null
  routine_id: string | null
  workout_sets: WorkoutSet[]
  workout_reactions: Reaction[]
}

export interface RoutineItem {
  exercise_id: string
  sets: number
}

export interface Routine {
  id: string
  user_id: string
  name: string
  notes: string | null
  items: RoutineItem[]
  position: number
}

export interface Goal {
  id: string
  user_id: string
  kind: 'e1rm' | 'reps' | 'bodyweight'
  exercise_id: string | null
  /** kg for e1rm and bodyweight goals; reps (or seconds) for reps goals. */
  target_kg: number
  start_kg: number | null
  deadline: string | null
  achieved_at: string | null
  created_at: string
}

export interface Bodyweight {
  id: string
  user_id: string
  measured_on: string
  weight_kg: number
}

/* ---------- Active (in-progress) workout, kept in localStorage ---------- */
export interface DraftSet {
  key: string
  set_type: SetType
  weight: string
  reps: string
  rpe: string
  done: boolean
  /** When the set was ticked (ms). Local only, used to show rest taken. */
  doneAt?: number
}

export interface DraftExercise {
  key: string
  exercise_id: string
  sets: DraftSet[]
  note?: string
  /** Set when this exercise's weights are typed as plates per side: the bar weight to add. */
  bar?: number
}

export interface DraftWorkout {
  id: string
  name: string
  started_at: string
  routine_id: string | null
  exercises: DraftExercise[]
  notes: string
  bodyweight: string
  editing?: boolean // true when editing a past workout
  ended_at?: string | null
}
