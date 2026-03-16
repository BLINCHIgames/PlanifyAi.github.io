import React, { useState, useEffect } from 'react';
import { useStore, Task, AppEvent, Goal } from '../store';
import { format, parseISO, addDays, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Check, Sparkles, X, Clock, Tag, Loader2, Palette, Hourglass, Calendar, Target, AlignLeft, Link as LinkIcon } from 'lucide-react';
import { processUserInput } from '../lib/customAi';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';

const PRESET_COLORS = [
  { hex: '#ffffff', name: 'White' },
  { hex: '#fef08a', name: 'Yellow' },
  { hex: '#bbf7d0', name: 'Green' },
  { hex: '#bfdbfe', name: 'Blue' },
  { hex: '#e9d5ff', name: 'Purple' },
  { hex: '#fbcfe8', name: 'Pink' },
  { hex: '#fed7aa', name: 'Orange' },
  { hex: '#fecaca', name: 'Red' },
];

export function DailyPlan() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDuration, setNewTaskDuration] = useState('');
  
  const [activeTab, setActiveTab] = useState<'task' | 'event' | 'goal'>('task');
  
  // Time slider state
  const [showTimeSlider, setShowTimeSlider] = useState(false);
  const [timeSliderValue, setTimeSliderValue] = useState(540); // 9:00 AM

  // Task states
  const [newTaskType, setNewTaskType] = useState('focus');
  const [newTaskColor, setNewTaskColor] = useState('#ffffff');
  
  // Event states
  const [newEventType, setNewEventType] = useState('meeting');
  const [newEventConfidence, setNewEventConfidence] = useState('medium');
  const [newEventNotes, setNewEventNotes] = useState('');

  // Goal states
  const [newGoalTarget, setNewGoalTarget] = useState('1');
  const [newGoalUnit, setNewGoalUnit] = useState('times');
  const [newGoalDeadline, setNewGoalDeadline] = useState('');

  const [isPlanning, setIsPlanning] = useState(false);
  const [alertTask, setAlertTask] = useState<Task | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);

  const { 
    tasks: allTasks, 
    events: allEvents, 
    goals: allGoals, 
    addTask, 
    toggleTask, 
    deleteTask, 
    updateTask, 
    addEvent, 
    updateEvent,
    deleteEvent,
    addGoal,
    updateGoal,
    deleteGoal
  } = useStore();

  const dateStr = format(currentDate, 'yyyy-MM-dd');

  const formatTime = (val: number) => {
    const h = Math.floor(val / 60);
    const m = val % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  type DailyItem = 
    | (Task & { itemType: 'task' })
    | (AppEvent & { itemType: 'event' })
    | (Goal & { itemType: 'goal' });

  const items: DailyItem[] = [
    ...allTasks.filter(t => t.date === dateStr).map(t => ({ ...t, itemType: 'task' as const })),
    ...allEvents.filter(e => e.date === dateStr).map(e => ({ ...e, itemType: 'event' as const })),
    ...allGoals.filter(g => g.deadline === dateStr || !g.deadline).map(g => ({ ...g, itemType: 'goal' as const }))
  ].sort((a, b) => {
    const timeA = a.itemType === 'task' ? a.startTime : undefined;
    const timeB = b.itemType === 'task' ? b.startTime : undefined;
    if (timeA && timeB) return timeA.localeCompare(timeB);
    if (timeA) return -1;
    if (timeB) return 1;
    return 0;
  });

  const completedCount = items.filter((t) => t.completed).length;
  const progress = items.length === 0 ? 0 : (completedCount / items.length) * 100;

  const checkDependenciesMet = (item: DailyItem) => {
    if (!item.dependencies || item.dependencies.length === 0) return true;
    
    // Find all dependencies across tasks, events, and goals
    const allItems = [...allTasks, ...allEvents, ...allGoals];
    
    for (const depId of item.dependencies) {
      const depItem = allItems.find(i => i.id === depId);
      if (depItem && !depItem.completed) {
        return false;
      }
    }
    return true;
  };

  const handleToggle = (item: DailyItem) => {
    const isCompleting = !item.completed;
    
    if (isCompleting && !checkDependenciesMet(item)) {
      alert("Cannot complete this item until all prerequisites are met.");
      return;
    }
    
    if (isCompleting) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#c4b5fd', '#fcd34d', '#86efac', '#fbcfe8', '#bfdbfe'],
        disableForReducedMotion: true
      });
    }

    if (item.itemType === 'task') {
      toggleTask(item.id);
    } else if (item.itemType === 'event') {
      updateEvent(item.id, { completed: isCompleting });
    } else if (item.itemType === 'goal') {
      updateGoal(item.id, { completed: isCompleting, current: isCompleting ? item.target : 0 });
    }
  };

  const handleGoalProgress = (goal: Goal & { itemType: 'goal' }, amount: number) => {
    if (amount > 0 && !checkDependenciesMet(goal)) {
      alert("Cannot progress this goal until all prerequisites are met.");
      return;
    }

    const newCurrent = Math.max(0, Math.min(goal.target, goal.current + amount));
    const isCompleting = newCurrent >= goal.target;
    
    if (isCompleting && !goal.completed) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#86efac', '#4ade80', '#22c55e'],
        disableForReducedMotion: true
      });
    }
    
    updateGoal(goal.id, { current: newCurrent, completed: isCompleting });
  };

  const handleDelete = (item: DailyItem) => {
    if (item.itemType === 'task') deleteTask(item.id);
    else if (item.itemType === 'event') deleteEvent(item.id);
    else if (item.itemType === 'goal') deleteGoal(item.id);
  };

  // Alert Logic
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentTime = format(now, 'HH:mm');
      const todayStr = format(now, 'yyyy-MM-dd');

      if (dateStr === todayStr) {
        allTasks.filter(t => t.date === dateStr).forEach(task => {
          if (!task.completed && task.startTime === currentTime && !task.alerted) {
            setAlertTask(task);
            updateTask(task.id, { alerted: true });
          }
        });
      }
    }, 10000); // Check every 10 seconds
    return () => clearInterval(interval);
  }, [allTasks, dateStr, updateTask]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    
    if (activeTab === 'task') {
      addTask({
        title: newTaskTitle,
        date: dateStr,
        completed: false,
        duration: newTaskDuration ? parseInt(newTaskDuration) : undefined,
        startTime: formatTime(timeSliderValue),
        type: newTaskType,
        color: newTaskColor,
      });
    } else if (activeTab === 'event') {
      addEvent({
        title: newTaskTitle,
        date: dateStr,
        type: newEventType as any,
        confidence: newEventConfidence as any,
        notes: newEventNotes,
        createdAt: new Date().toISOString(),
      });
    } else if (activeTab === 'goal') {
      addGoal({
        title: newTaskTitle,
        deadline: newGoalDeadline || dateStr,
        target: newGoalTarget ? parseInt(newGoalTarget) : 1,
        current: 0,
        unit: newGoalUnit || 'times',
        createdAt: new Date().toISOString(),
      });
    }
    
    setNewTaskTitle('');
    setNewTaskDuration('');
    setNewTaskType('focus');
    setNewTaskColor('#ffffff');
    setNewEventType('meeting');
    setNewEventConfidence('medium');
    setNewEventNotes('');
    setNewGoalTarget('1');
    setNewGoalUnit('times');
    setNewGoalDeadline('');
  };

  const handleAutoPlan = async () => {
    setIsPlanning(true);
    await processUserInput('plan my day', dateStr);
    setIsPlanning(false);
  };

  const handleRescheduleUncompleted = () => {
    const tomorrow = format(addDays(currentDate, 1), 'yyyy-MM-dd');
    items.forEach(item => {
      if (!item.completed) {
        if (item.itemType === 'task') updateTask(item.id, { date: tomorrow });
        else if (item.itemType === 'event') updateEvent(item.id, { date: tomorrow });
        else if (item.itemType === 'goal') updateGoal(item.id, { deadline: tomorrow });
      }
    });
  };

  const prevDay = () => setCurrentDate((prev) => subDays(prev, 1));
  const nextDay = () => setCurrentDate((prev) => addDays(prev, 1));

  return (
    <div className="max-w-2xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
        <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-start">
          <button onClick={prevDay} className="p-2 bg-white rounded-xl border-2 border-zinc-900 shadow-[2px_2px_0px_0px_#18181b] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all">
            <ChevronLeft size={20} />
          </button>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 text-center flex-1 sm:w-40">
            {format(currentDate, 'MMM d, yyyy')}
          </h2>
          <button onClick={nextDay} className="p-2 bg-white rounded-xl border-2 border-zinc-900 shadow-[2px_2px_0px_0px_#18181b] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all">
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {items.some(i => !i.completed) && (
            <button 
              onClick={handleRescheduleUncompleted}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-3 sm:py-2 bg-white text-zinc-900 font-bold rounded-xl border-2 border-zinc-900 shadow-[2px_2px_0px_0px_#18181b] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all"
            >
              <Calendar size={18} />
              <span className="hidden sm:inline">Reschedule</span>
            </button>
          )}
          <button
            onClick={handleAutoPlan}
            disabled={isPlanning}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-3 sm:py-2 bg-[#c4b5fd] text-zinc-900 font-bold rounded-xl border-2 border-zinc-900 shadow-[2px_2px_0px_0px_#18181b] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all disabled:opacity-70 disabled:active:shadow-[2px_2px_0px_0px_#18181b] disabled:active:translate-x-0 disabled:active:translate-y-0"
          >
            {isPlanning ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            Auto-Plan
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-8">
        <div className="flex justify-between text-sm font-bold text-zinc-700 mb-2">
          <span>Daily Progress</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-4 bg-zinc-100 rounded-full overflow-hidden border-2 border-zinc-900">
          <div
            className="h-full bg-[#86efac] transition-all duration-500 ease-out border-r-2 border-zinc-900"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Add Item Form */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border-2 border-zinc-900 shadow-[4px_4px_0px_0px_#18181b] mb-8 flex flex-col gap-4">
        <div className="flex gap-2 mb-2 border-b-2 border-zinc-100 pb-4 overflow-x-auto">
          <button type="button" onClick={() => setActiveTab('task')} className={`px-4 py-2 font-bold rounded-xl border-2 transition-all shrink-0 ${activeTab === 'task' ? 'bg-[#c4b5fd] border-zinc-900 shadow-[2px_2px_0px_0px_#18181b]' : 'bg-zinc-50 border-transparent text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'}`}>Task</button>
          <button type="button" onClick={() => setActiveTab('event')} className={`px-4 py-2 font-bold rounded-xl border-2 transition-all shrink-0 ${activeTab === 'event' ? 'bg-[#fcd34d] border-zinc-900 shadow-[2px_2px_0px_0px_#18181b]' : 'bg-zinc-50 border-transparent text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'}`}>Event</button>
          <button type="button" onClick={() => setActiveTab('goal')} className={`px-4 py-2 font-bold rounded-xl border-2 transition-all shrink-0 ${activeTab === 'goal' ? 'bg-[#86efac] border-zinc-900 shadow-[2px_2px_0px_0px_#18181b]' : 'bg-zinc-50 border-transparent text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'}`}>Goal</button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder={activeTab === 'task' ? "What needs to be done?" : activeTab === 'event' ? "What's happening?" : "What's your goal?"}
            className="w-full font-bold text-xl outline-none placeholder:text-zinc-400 bg-transparent"
          />
          
          {activeTab === 'task' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-1 relative">
                <button
                  type="button"
                  onClick={() => setShowTimeSlider(!showTimeSlider)}
                  className="flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 hover:border-zinc-900 transition-colors w-full h-full text-left"
                >
                  <Clock size={16} className="text-zinc-500 shrink-0" />
                  <span className="text-sm sm:text-base font-medium text-zinc-900 flex-1">
                    {formatTime(timeSliderValue)}
                  </span>
                </button>
                
                {showTimeSlider && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowTimeSlider(false)} />
                    <div className="absolute top-full left-0 mt-2 p-4 bg-white border-2 border-zinc-900 shadow-[4px_4px_0px_0px_#18181b] rounded-xl z-20 w-64 animate-in fade-in zoom-in-95 duration-100">
                      <div className="flex justify-between items-center mb-4">
                        <span className="font-bold text-zinc-900">Start Time</span>
                        <span className="font-bold text-[#c4b5fd] bg-zinc-900 px-2 py-1 rounded-lg text-sm">{formatTime(timeSliderValue)}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1439"
                        step="15"
                        value={timeSliderValue}
                        onChange={(e) => setTimeSliderValue(parseInt(e.target.value))}
                        className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer"
                        style={{ accentColor: '#18181b' }}
                      />
                      <div className="flex justify-between text-xs font-bold text-zinc-400 mt-2">
                        <span>00:00</span>
                        <span>12:00</span>
                        <span>23:59</span>
                      </div>
                    </div>
                  </>
                )}
              </div>
              
              <div className="col-span-1 flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 focus-within:border-zinc-900 transition-colors">
                <Hourglass size={16} className="text-zinc-500 shrink-0" />
                <select
                  value={newTaskDuration}
                  onChange={(e) => setNewTaskDuration(e.target.value)}
                  className="bg-transparent text-sm sm:text-base font-medium outline-none w-full cursor-pointer appearance-none"
                >
                  <option value="">Duration</option>
                  <option value="15">15 min</option>
                  <option value="30">30 min</option>
                  <option value="45">45 min</option>
                  <option value="60">1 hour</option>
                  <option value="90">1.5 hours</option>
                  <option value="120">2 hours</option>
                  <option value="180">3 hours</option>
                  <option value="240">4 hours</option>
                </select>
              </div>
              
              <div className="col-span-1 flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 focus-within:border-zinc-900 transition-colors">
                <Tag size={16} className="text-zinc-500 shrink-0" />
                <select
                  value={newTaskType}
                  onChange={(e) => setNewTaskType(e.target.value)}
                  className="bg-transparent text-sm sm:text-base font-medium outline-none capitalize w-full cursor-pointer appearance-none"
                >
                  <option value="focus">Focus</option>
                  <option value="meeting">Meeting</option>
                  <option value="break">Break</option>
                  <option value="revision">Revision</option>
                  <option value="goal">Goal</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="col-span-1 relative">
                <button
                  type="button"
                  onClick={() => setShowColorPicker(!showColorPicker)}
                  className="flex items-center justify-between bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 hover:border-zinc-900 transition-colors w-full h-full"
                >
                  <div className="flex items-center gap-2">
                    <Palette size={16} className="text-zinc-500 shrink-0" />
                    <span className="text-sm sm:text-base font-medium text-zinc-700">Color</span>
                  </div>
                  <div className="w-5 h-5 rounded-full border-2 border-zinc-300 shadow-sm" style={{ backgroundColor: newTaskColor }} />
                </button>
                
                {showColorPicker && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowColorPicker(false)} />
                    <div className="absolute top-full right-0 sm:left-0 mt-2 p-3 bg-white border-2 border-zinc-900 shadow-[4px_4px_0px_0px_#18181b] rounded-xl z-20 grid grid-cols-4 gap-3 w-52 animate-in fade-in zoom-in-95 duration-100">
                      {PRESET_COLORS.map(c => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => { setNewTaskColor(c.hex); setShowColorPicker(false); }}
                          className={`w-8 h-8 rounded-full border-2 border-zinc-900 transition-all mx-auto ${newTaskColor === c.hex ? 'scale-110 shadow-[2px_2px_0px_0px_#18181b]' : 'hover:scale-110'}`}
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {activeTab === 'event' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="col-span-1 flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 focus-within:border-zinc-900 transition-colors">
                <Calendar size={16} className="text-zinc-500 shrink-0" />
                <select
                  value={newEventType}
                  onChange={(e) => setNewEventType(e.target.value)}
                  className="bg-transparent text-sm sm:text-base font-medium outline-none capitalize w-full cursor-pointer appearance-none"
                >
                  <option value="meeting">Meeting</option>
                  <option value="exam">Exam</option>
                  <option value="deadline">Deadline</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="col-span-1 flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 focus-within:border-zinc-900 transition-colors">
                <Target size={16} className="text-zinc-500 shrink-0" />
                <select
                  value={newEventConfidence}
                  onChange={(e) => setNewEventConfidence(e.target.value)}
                  className="bg-transparent text-sm sm:text-base font-medium outline-none capitalize w-full cursor-pointer appearance-none"
                >
                  <option value="low">Low Confidence</option>
                  <option value="medium">Medium Confidence</option>
                  <option value="high">High Confidence</option>
                </select>
              </div>
              <div className="col-span-1 sm:col-span-3 flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 focus-within:border-zinc-900 transition-colors">
                <AlignLeft size={16} className="text-zinc-500 shrink-0" />
                <input
                  type="text"
                  value={newEventNotes}
                  onChange={(e) => setNewEventNotes(e.target.value)}
                  placeholder="Notes (optional)"
                  className="bg-transparent text-sm sm:text-base font-medium outline-none w-full"
                />
              </div>
            </div>
          )}

          {activeTab === 'goal' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="col-span-1 flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 focus-within:border-zinc-900 transition-colors">
                <Target size={16} className="text-zinc-500 shrink-0" />
                <input
                  type="number"
                  value={newGoalTarget}
                  onChange={(e) => setNewGoalTarget(e.target.value)}
                  placeholder="Target Amount"
                  className="bg-transparent text-sm sm:text-base font-medium outline-none w-full"
                  min="1"
                />
              </div>
              <div className="col-span-1 flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 focus-within:border-zinc-900 transition-colors">
                <Tag size={16} className="text-zinc-500 shrink-0" />
                <input
                  type="text"
                  value={newGoalUnit}
                  onChange={(e) => setNewGoalUnit(e.target.value)}
                  placeholder="Unit (e.g. pages, times)"
                  className="bg-transparent text-sm sm:text-base font-medium outline-none w-full"
                />
              </div>
              <div className="col-span-1 flex items-center gap-2 bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2.5 focus-within:border-zinc-900 transition-colors">
                <Calendar size={16} className="text-zinc-500 shrink-0" />
                <input
                  type="date"
                  value={newGoalDeadline}
                  onChange={(e) => setNewGoalDeadline(e.target.value)}
                  className="bg-transparent text-sm sm:text-base font-medium outline-none w-full"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={!newTaskTitle.trim()}
              className={`w-full sm:w-auto py-3 px-8 text-zinc-900 font-bold rounded-xl border-2 border-zinc-900 shadow-[2px_2px_0px_0px_#18181b] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all disabled:opacity-50 disabled:active:shadow-[2px_2px_0px_0px_#18181b] disabled:active:translate-x-0 disabled:active:translate-y-0 flex items-center justify-center gap-2 ${
                activeTab === 'task' ? 'bg-[#c4b5fd]' : activeTab === 'event' ? 'bg-[#fcd34d]' : 'bg-[#86efac]'
              }`}
            >
              <Plus size={20} />
              <span>Add {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Task List */}
      <div className="space-y-4">
        {items.length === 0 ? (
          <div className="text-center py-12 text-zinc-500 font-medium border-2 border-dashed border-zinc-300 rounded-2xl">
            No items for this day. Add one above or auto-plan!
          </div>
        ) : (
          <AnimatePresence>
            {items.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ 
                  opacity: item.completed ? 0.6 : 1, 
                  scale: item.completed ? 0.98 : 1,
                  y: 0 
                }}
                exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                transition={{ duration: 0.2 }}
                className={`group flex items-start sm:items-center gap-3 sm:gap-4 p-4 sm:p-5 rounded-2xl border-2 border-zinc-900 transition-all ${
                  item.completed ? 'bg-zinc-50' : 'shadow-[4px_4px_0px_0px_#18181b] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_#18181b]'
                }`}
                style={{ backgroundColor: item.completed ? undefined : ((item as any).color && (item as any).color !== '#ffffff' ? (item as any).color : '#ffffff') }}
              >
                <motion.button
                  whileTap={{ scale: 0.8 }}
                  onClick={() => handleToggle(item)}
                  className={`mt-1 sm:mt-0 w-7 h-7 rounded-lg border-2 border-zinc-900 flex items-center justify-center transition-all shrink-0 ${
                    item.completed
                      ? 'bg-[#86efac] shadow-none translate-x-[2px] translate-y-[2px]'
                      : 'bg-white shadow-[2px_2px_0px_0px_#18181b]'
                  }`}
                >
                  <AnimatePresence>
                    {item.completed && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                      >
                        <Check size={16} className="text-zinc-900 stroke-[3]" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.button>
                
                <div className="flex-1 min-w-0">
                  <p className={`font-bold text-zinc-900 break-words text-base sm:text-lg flex items-center gap-2 ${item.completed ? 'line-through' : ''}`}>
                    {item.dependencies && item.dependencies.length > 0 && <span title="Has prerequisites"><LinkIcon size={16} className="text-rose-500" /></span>}
                    {item.title}
                  </p>
                  <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-2">
                    {item.itemType === 'task' && (
                      <>
                        {item.startTime && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold bg-white/80 border-2 border-zinc-900 px-2 py-0.5 rounded-lg shadow-[1px_1px_0px_0px_#18181b]">
                            <Clock size={12} /> {item.startTime}
                          </span>
                        )}
                        {item.duration && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold bg-white/80 border-2 border-zinc-900 px-2 py-0.5 rounded-lg shadow-[1px_1px_0px_0px_#18181b]">
                            {item.duration} min
                          </span>
                        )}
                        {item.type && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold bg-white/80 border-2 border-zinc-900 px-2 py-0.5 rounded-lg shadow-[1px_1px_0px_0px_#18181b] capitalize">
                            <Tag size={12} /> {item.type}
                          </span>
                        )}
                      </>
                    )}
                    {item.itemType === 'event' && (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs font-bold bg-[#fcd34d]/80 border-2 border-zinc-900 px-2 py-0.5 rounded-lg shadow-[1px_1px_0px_0px_#18181b] capitalize">
                          <Calendar size={12} /> Event: {item.type}
                        </span>
                        {item.confidence && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold bg-white/80 border-2 border-zinc-900 px-2 py-0.5 rounded-lg shadow-[1px_1px_0px_0px_#18181b] capitalize">
                            <Target size={12} /> {item.confidence}
                          </span>
                        )}
                      </>
                    )}
                    {item.itemType === 'goal' && (
                      <div className="flex flex-col gap-2 mt-2 w-full">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-bold bg-[#86efac]/80 border-2 border-zinc-900 px-2 py-0.5 rounded-lg shadow-[1px_1px_0px_0px_#18181b]">
                            <Target size={12} /> Goal: {item.current} / {item.target} {item.unit}
                          </span>
                          {item.deadline && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold bg-white/80 border-2 border-zinc-900 px-2 py-0.5 rounded-lg shadow-[1px_1px_0px_0px_#18181b]">
                              <Calendar size={12} /> Due: {item.deadline}
                            </span>
                          )}
                        </div>
                        
                        {!item.completed && (
                          <div className="flex items-center gap-2 mt-1">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleGoalProgress(item, -1); }}
                              className="w-8 h-8 rounded-lg border-2 border-zinc-900 bg-white flex items-center justify-center shadow-[2px_2px_0px_0px_#18181b] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all"
                            >
                              -
                            </button>
                            
                            <div className="flex-1 h-3 bg-zinc-200 rounded-full border-2 border-zinc-900 overflow-hidden">
                              <div 
                                className="h-full bg-[#86efac] transition-all duration-300"
                                style={{ width: `${Math.min(100, (item.current / item.target) * 100)}%` }}
                              />
                            </div>
                            
                            <button
                              onClick={(e) => { e.stopPropagation(); handleGoalProgress(item, 1); }}
                              className="w-8 h-8 rounded-lg border-2 border-zinc-900 bg-white flex items-center justify-center shadow-[2px_2px_0px_0px_#18181b] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                
                <button
                  onClick={() => handleDelete(item)}
                  className="mt-1 sm:mt-0 shrink-0 p-2 text-zinc-900 bg-white rounded-xl border-2 border-zinc-900 shadow-[2px_2px_0px_0px_#18181b] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all hover:bg-red-100"
                >
                  <X size={18} strokeWidth={3} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* Alert Toast */}
      {alertTask && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-white border-2 border-zinc-900 shadow-[8px_8px_0px_0px_#18181b] p-5 rounded-2xl z-50 flex flex-col gap-3 w-[90%] max-w-sm animate-in slide-in-from-bottom-8">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-2 text-indigo-600">
              <Clock size={20} className="animate-pulse" />
              <h4 className="font-bold text-lg text-zinc-900">Time for your next task!</h4>
            </div>
            <button onClick={() => setAlertTask(null)} className="text-zinc-500 hover:text-zinc-900 bg-zinc-100 rounded-lg p-1">
              <X size={20} strokeWidth={3} />
            </button>
          </div>
          <p className="text-zinc-900 font-bold text-xl">{alertTask.title}</p>
          <div className="flex gap-2 text-sm text-zinc-700 font-bold">
            {alertTask.duration && <span className="bg-zinc-100 px-2 py-1 rounded-lg border-2 border-zinc-900">{alertTask.duration} min</span>}
            {alertTask.type && <span className="bg-zinc-100 px-2 py-1 rounded-lg border-2 border-zinc-900 capitalize">{alertTask.type}</span>}
          </div>
          <button 
            onClick={() => { toggleTask(alertTask.id); setAlertTask(null); }}
            className="mt-2 py-3 bg-[#86efac] text-zinc-900 font-bold text-lg rounded-xl border-2 border-zinc-900 shadow-[4px_4px_0px_0px_#18181b] active:shadow-none active:translate-x-[4px] active:translate-y-[4px] transition-all flex items-center justify-center gap-2"
          >
            <Check size={24} strokeWidth={3} /> Mark as Done
          </button>
        </div>
      )}
    </div>
  );
}
