import React, { useState } from 'react';
import { useStore } from '../store';
import { format, parseISO } from 'date-fns';
import { CalendarDays, Target, Trash2, Plus, Minus } from 'lucide-react';

export function GoalsEvents() {
  const { events, goals, deleteEvent, deleteGoal, updateGoal } = useStore();
  
  const [activeTab, setActiveTab] = useState<'events' | 'goals'>('events');

  const handleUpdateProgress = (id: string, current: number, amount: number, target: number) => {
    const newCurrent = Math.max(0, Math.min(target, current + amount));
    updateGoal(id, { current: newCurrent, completed: newCurrent >= target });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Tabs */}
      <div className="flex p-1 bg-zinc-100 rounded-2xl w-fit mx-auto">
        <button
          onClick={() => setActiveTab('events')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-medium transition-all ${
            activeTab === 'events' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <CalendarDays size={18} />
          Events
        </button>
        <button
          onClick={() => setActiveTab('goals')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-medium transition-all ${
            activeTab === 'goals' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Target size={18} />
          Goals
        </button>
      </div>

      {/* Content */}
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
        {activeTab === 'events' ? (
          <div className="divide-y divide-zinc-100">
            {events.length === 0 ? (
              <div className="p-12 text-center text-zinc-500">
                <p>No events added yet.</p>
                <p className="text-sm mt-1">Tell the AI Assistant about your upcoming exams or deadlines.</p>
              </div>
            ) : (
              events.sort((a, b) => a.date.localeCompare(b.date)).map(event => (
                <div key={event.id} className="p-6 flex items-start justify-between hover:bg-zinc-50/50 transition-colors">
                  <div className="flex gap-4">
                    <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex flex-col items-center justify-center shrink-0">
                      <span className="text-xs font-semibold uppercase">{format(parseISO(event.date), 'MMM')}</span>
                      <span className="text-lg font-bold leading-none">{format(parseISO(event.date), 'd')}</span>
                    </div>
                    <div>
                      <h3 className="font-medium text-lg text-zinc-900">{event.title}</h3>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-800 capitalize">
                          {event.type}
                        </span>
                        {event.confidence && (
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                            event.confidence === 'high' ? 'bg-emerald-100 text-emerald-800' :
                            event.confidence === 'medium' ? 'bg-amber-100 text-amber-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {event.confidence} Confidence
                          </span>
                        )}
                      </div>
                      {event.notes && <p className="text-sm text-zinc-500 mt-2">{event.notes}</p>}
                    </div>
                  </div>
                  <button 
                    onClick={() => deleteEvent(event.id)}
                    className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {goals.length === 0 ? (
              <div className="p-12 text-center text-zinc-500">
                <p>No goals set yet.</p>
                <p className="text-sm mt-1">Ask the AI Assistant to help you set a new goal.</p>
              </div>
            ) : (
              goals.sort((a, b) => a.deadline.localeCompare(b.deadline)).map(goal => (
                <div key={goal.id} className="p-6 flex items-start justify-between hover:bg-zinc-50/50 transition-colors">
                  <div className="flex-1 pr-8">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium text-lg text-zinc-900">{goal.title}</h3>
                      <span className="text-sm text-zinc-500">
                        Due {format(parseISO(goal.deadline), 'MMM d, yyyy')}
                      </span>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-sm mb-2">
                        <div className="flex items-center gap-3">
                          <span className="font-medium text-zinc-700">{goal.current} / {goal.target} {goal.unit}</span>
                          <div className="flex items-center gap-1">
                            <button 
                              onClick={() => handleUpdateProgress(goal.id, goal.current, -1, goal.target)}
                              disabled={goal.current <= 0}
                              className="p-1 rounded bg-zinc-100 text-zinc-600 hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              <Minus size={14} />
                            </button>
                            <button 
                              onClick={() => handleUpdateProgress(goal.id, goal.current, 1, goal.target)}
                              disabled={goal.current >= goal.target}
                              className="p-1 rounded bg-zinc-100 text-zinc-600 hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </div>
                        <span className="text-zinc-500">{Math.round((goal.current / goal.target) * 100)}%</span>
                      </div>
                      <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-zinc-900 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, (goal.current / goal.target) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => deleteGoal(goal.id)}
                    className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
