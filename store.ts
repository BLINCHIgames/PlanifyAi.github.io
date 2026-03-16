import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { format, isSameDay, subDays, parseISO } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';

export type EventType = 'exam' | 'meeting' | 'deadline' | 'other';
export type ConfidenceLevel = 'low' | 'medium' | 'high';

export interface AppEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  type: EventType;
  confidence?: ConfidenceLevel;
  notes?: string;
  createdAt: string;
  completed?: boolean;
  dependencies?: string[];
}

export interface Goal {
  id: string;
  title: string;
  deadline: string; // YYYY-MM-DD
  target: number;
  current: number;
  unit: string;
  createdAt: string;
  completed?: boolean;
  dependencies?: string[];
}

export interface Task {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  duration?: number; // minutes
  type?: string;
  eventId?: string;
  goalId?: string;
  goalAmount?: number;
  color?: string;
  startTime?: string;
  alerted?: boolean;
  dependencies?: string[];
}

export interface DayHistory {
  date: string; // YYYY-MM-DD
  completedTasks: number;
  totalTasks: number;
}

interface AppState {
  userContext: string;
  events: AppEvent[];
  goals: Goal[];
  tasks: Task[];
  streaks: { current: number; longest: number; lastActiveDate: string | null };
  history: DayHistory[];
  
  // Actions
  updateUserContext: (context: string) => void;
  addEvent: (event: Omit<AppEvent, 'id'>) => void;
  updateEvent: (id: string, event: Partial<AppEvent>) => void;
  deleteEvent: (id: string) => void;
  addGoal: (goal: Omit<Goal, 'id'>) => void;
  updateGoal: (id: string, goal: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  addTask: (task: Omit<Task, 'id'>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
  setTasksForDate: (date: string, tasks: Omit<Task, 'id'>[]) => void;
  recordDay: (date: string) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      userContext: "I am a student looking to organize my days and prepare for upcoming exams.",
      events: [],
      goals: [],
      tasks: [],
      streaks: { current: 0, longest: 0, lastActiveDate: null },
      history: [],

      updateUserContext: (context) => set({ userContext: context }),
      
      addEvent: (event) => set((state) => ({ events: [...state.events, { ...event, id: uuidv4() }] })),
      updateEvent: (id, event) => set((state) => ({
        events: state.events.map((e) => (e.id === id ? { ...e, ...event } : e)),
      })),
      deleteEvent: (id) => set((state) => ({ events: state.events.filter((e) => e.id !== id) })),
      
      addGoal: (goal) => set((state) => ({ goals: [...state.goals, { ...goal, id: uuidv4() }] })),
      updateGoal: (id, goal) => set((state) => ({
        goals: state.goals.map((g) => (g.id === id ? { ...g, ...goal } : g)),
      })),
      deleteGoal: (id) => set((state) => ({ goals: state.goals.filter((g) => g.id !== id) })),
      
      addTask: (task) => set((state) => ({ tasks: [...state.tasks, { ...task, id: uuidv4() }] })),
      updateTask: (id, updates) => set((state) => ({
        tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
      })),
      deleteTask: (id) => set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) })),
      toggleTask: (id) => set((state) => {
        const task = state.tasks.find(t => t.id === id);
        if (!task) return state;

        const newCompleted = !task.completed;
        const newTasks = state.tasks.map((t) => (t.id === id ? { ...t, completed: newCompleted } : t));
        
        let newGoals = state.goals;
        if (task.goalId && task.goalAmount) {
          newGoals = state.goals.map(g => {
            if (g.id === task.goalId) {
              return {
                ...g,
                current: newCompleted ? g.current + task.goalAmount! : Math.max(0, g.current - task.goalAmount!)
              };
            }
            return g;
          });
        }

        return { tasks: newTasks, goals: newGoals };
      }),
      setTasksForDate: (date, newTasks) => set((state) => {
        const otherTasks = state.tasks.filter(t => t.date !== date);
        const tasksWithIds = newTasks.map(t => ({ ...t, id: uuidv4() }));
        return { tasks: [...otherTasks, ...tasksWithIds] };
      }),
      
      recordDay: (date) => set((state) => {
        const tasksForDay = state.tasks.filter(t => t.date === date);
        if (tasksForDay.length === 0) return state;

        const completed = tasksForDay.filter(t => t.completed).length;
        const total = tasksForDay.length;
        
        const existingHistory = state.history.filter(h => h.date !== date);
        const newHistory = [...existingHistory, { date, completedTasks: completed, totalTasks: total }].sort((a, b) => a.date.localeCompare(b.date));
        
        // Calculate streak
        let currentStreak = 0;
        let longestStreak = state.streaks.longest;
        
        // Simple streak calculation: count backwards from today
        const today = new Date();
        let checkDate = today;
        
        while (true) {
          const dateStr = format(checkDate, 'yyyy-MM-dd');
          const dayData = newHistory.find(h => h.date === dateStr);
          
          if (dayData && dayData.completedTasks > 0 && dayData.completedTasks === dayData.totalTasks) {
            currentStreak++;
            checkDate = subDays(checkDate, 1);
          } else if (isSameDay(checkDate, today)) {
            // If today isn't complete, check yesterday to see if streak is still alive
            checkDate = subDays(checkDate, 1);
            const yestData = newHistory.find(h => h.date === format(checkDate, 'yyyy-MM-dd'));
            if (yestData && yestData.completedTasks > 0 && yestData.completedTasks === yestData.totalTasks) {
                // Streak is alive from yesterday
                currentStreak++;
                checkDate = subDays(checkDate, 1);
            } else {
                break;
            }
          } else {
            break;
          }
        }
        
        if (currentStreak > longestStreak) {
          longestStreak = currentStreak;
        }

        return {
          history: newHistory,
          streaks: { current: currentStreak, longest: longestStreak, lastActiveDate: date }
        };
      })
    }),
    {
      name: 'planning-app-storage',
    }
  )
);
