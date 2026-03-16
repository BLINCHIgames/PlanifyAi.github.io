import React, { useState, useMemo } from 'react';
import { useStore } from '../store';
import { 
  format, parseISO, differenceInDays, addDays, subDays, isSameDay, 
  addMinutes, differenceInMonths, addMonths, differenceInYears, addYears,
  startOfMonth, endOfMonth, startOfYear, endOfYear
} from 'date-fns';
import { X, ZoomIn, ZoomOut, Link as LinkIcon, Calendar as CalendarIcon, Clock } from 'lucide-react';

type ZoomLevel = 'days' | 'months' | 'years';

type GanttItem = {
  id: string;
  name: string;
  start: Date;
  end: Date;
  type: 'task' | 'event' | 'goal';
  progress: number;
  dependencies: string[];
  original: any;
};

export function GanttChart() {
  const { tasks, events, goals, updateTask, updateEvent, updateGoal } = useStore();
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>('days');
  const [selectedItem, setSelectedItem] = useState<GanttItem | null>(null);

  // Combine all items
  const items: GanttItem[] = useMemo(() => {
    return [
      ...tasks.map(t => {
        const start = parseISO(`${t.date}T${t.startTime || '00:00'}`);
        const end = addMinutes(start, t.duration || 60);
        return {
          id: t.id,
          name: t.title,
          start,
          end,
          type: 'task' as const,
          progress: t.completed ? 100 : 0,
          dependencies: t.dependencies || [],
          original: t,
        };
      }),
      ...events.map(e => {
        const start = parseISO(e.createdAt || format(new Date(), 'yyyy-MM-dd'));
        const end = parseISO(e.date);
        return {
          id: e.id,
          name: e.title,
          start: start > end ? end : start,
          end,
          type: 'event' as const,
          progress: e.completed ? 100 : (e.type === 'exam' ? (e.confidence === 'high' ? 100 : e.confidence === 'medium' ? 50 : 20) : 0),
          dependencies: e.dependencies || [],
          original: e,
        };
      }),
      ...goals.map(g => {
        const start = parseISO(g.createdAt || format(new Date(), 'yyyy-MM-dd'));
        const end = parseISO(g.deadline || format(new Date(), 'yyyy-MM-dd'));
        return {
          id: g.id,
          name: g.title,
          start: start > end ? end : start,
          end,
          type: 'goal' as const,
          progress: g.target > 0 ? (g.current / g.target) * 100 : 0,
          dependencies: g.dependencies || [],
          original: g,
        };
      })
    ].sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [tasks, events, goals]);

  const { startDate, endDate, units } = useMemo(() => {
    if (items.length === 0) return { startDate: new Date(), endDate: new Date(), totalUnits: 0, units: [] };

    const minDate = new Date(Math.min(...items.map(p => p.start.getTime())));
    const maxDate = new Date(Math.max(...items.map(p => p.end.getTime())));
    
    let start, end, total, unitArr;

    if (zoomLevel === 'days') {
      start = subDays(minDate, 2);
      end = addDays(maxDate, 2);
      total = differenceInDays(end, start) + 1;
      unitArr = Array.from({ length: total }).map((_, i) => addDays(start, i));
    } else if (zoomLevel === 'months') {
      start = startOfMonth(subDays(minDate, 30));
      end = endOfMonth(addDays(maxDate, 30));
      total = differenceInMonths(end, start) + 1;
      unitArr = Array.from({ length: total }).map((_, i) => addMonths(start, i));
    } else {
      start = startOfYear(subDays(minDate, 365));
      end = endOfYear(addDays(maxDate, 365));
      total = differenceInYears(end, start) + 1;
      unitArr = Array.from({ length: total }).map((_, i) => addYears(start, i));
    }

    return { startDate: start, endDate: end, totalUnits: total, units: unitArr };
  }, [items, zoomLevel]);

  const rangeStartMs = startDate.getTime();
  const rangeEndMs = endDate.getTime();
  const rangeDurationMs = rangeEndMs - rangeStartMs;

  const handleSaveItem = (id: string, type: string, updates: any) => {
    if (type === 'task') {
      updateTask(id, updates);
    } else if (type === 'event') {
      updateEvent(id, updates);
    } else if (type === 'goal') {
      updateGoal(id, updates);
    }
    setSelectedItem(null);
  };

  if (items.length === 0) {
    return <div className="p-8 text-center text-zinc-500">No projects or tasks to display in Gantt chart. Add some first.</div>;
  }

  return (
    <div className="bg-white rounded-2xl border-2 border-zinc-900 shadow-[4px_4px_0px_0px_#18181b] overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="p-4 border-b-2 border-zinc-900 flex justify-between items-center bg-zinc-50">
        <h2 className="font-bold text-lg flex items-center gap-2">
          <CalendarIcon size={20} />
          Project Timeline
        </h2>
        <div className="flex items-center gap-2 bg-white border-2 border-zinc-900 rounded-xl p-1 shadow-[2px_2px_0px_0px_#18181b]">
          <button 
            onClick={() => setZoomLevel('days')}
            className={`px-3 py-1 rounded-lg text-sm font-bold transition-colors ${zoomLevel === 'days' ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-100'}`}
          >
            Days
          </button>
          <button 
            onClick={() => setZoomLevel('months')}
            className={`px-3 py-1 rounded-lg text-sm font-bold transition-colors ${zoomLevel === 'months' ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-100'}`}
          >
            Months
          </button>
          <button 
            onClick={() => setZoomLevel('years')}
            className={`px-3 py-1 rounded-lg text-sm font-bold transition-colors ${zoomLevel === 'years' ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-100'}`}
          >
            Years
          </button>
        </div>
      </div>

      {/* Chart Area */}
      <div className="overflow-x-auto relative min-h-[400px]">
        <div className="min-w-[800px] p-4">
          {/* Header */}
          <div className="flex border-b-2 border-zinc-200 pb-2 mb-4">
            <div className="w-48 shrink-0 font-bold text-sm text-zinc-500">Task / Event</div>
            <div className="flex-1 flex relative">
              {units.map((unit, i) => (
                <div key={i} className="flex-1 text-center text-xs font-bold text-zinc-400 relative">
                  {zoomLevel === 'days' && (unit.getDate() === 1 || i === 0 ? format(unit, 'MMM d') : unit.getDate())}
                  {zoomLevel === 'months' && format(unit, 'MMM yyyy')}
                  {zoomLevel === 'years' && format(unit, 'yyyy')}
                  
                  {zoomLevel === 'days' && isSameDay(unit, new Date()) && (
                    <div className="absolute top-0 bottom-[-2000px] left-1/2 w-0.5 bg-red-400 z-0" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Rows & Dependencies */}
          <div className="relative z-10">
            {/* SVG for Dependency Lines */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none z-0" style={{ minHeight: items.length * 48 }}>
              {items.map((item, i) => {
                if (!item.dependencies || item.dependencies.length === 0) return null;
                
                const itemY = i * 48 + 16;
                const itemLeft = ((item.start.getTime() - rangeStartMs) / rangeDurationMs) * 100;
                
                return item.dependencies.map(depId => {
                  const depIndex = items.findIndex(x => x.id === depId);
                  if (depIndex === -1) return null;
                  
                  const depItem = items[depIndex];
                  const depY = depIndex * 48 + 16;
                  const depRight = ((depItem.end.getTime() - rangeStartMs) / rangeDurationMs) * 100;
                  
                  // Draw a curved line from the end of the dependency to the start of the item
                  return (
                    <path
                      key={`${depId}-${item.id}`}
                      d={`M ${depRight}% ${depY} C ${(depRight + itemLeft)/2}% ${depY}, ${(depRight + itemLeft)/2}% ${itemY}, ${itemLeft}% ${itemY}`}
                      fill="none"
                      stroke="#f43f5e"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                      className="opacity-60"
                    />
                  );
                });
              })}
            </svg>

            {/* Item Rows */}
            <div className="space-y-4 relative z-10">
              {items.map((item, i) => {
                const leftPercent = ((item.start.getTime() - rangeStartMs) / rangeDurationMs) * 100;
                const widthPercent = Math.max(0.5, ((item.end.getTime() - item.start.getTime()) / rangeDurationMs) * 100);

                let bgColor = 'bg-zinc-100 border-zinc-300';
                let progressColor = 'bg-zinc-300';
                if (item.type === 'task') { bgColor = 'bg-[#c4b5fd] border-[#a78bfa]'; progressColor = 'bg-[#8b5cf6]'; }
                if (item.type === 'event') { bgColor = 'bg-[#fcd34d] border-[#fbbf24]'; progressColor = 'bg-[#f59e0b]'; }
                if (item.type === 'goal') { bgColor = 'bg-[#86efac] border-[#4ade80]'; progressColor = 'bg-[#22c55e]'; }

                return (
                  <div key={item.id} className="flex items-center group h-8" style={{ marginTop: i === 0 ? 0 : 16 }}>
                    <div className="w-48 shrink-0 pr-4 truncate text-sm font-bold text-zinc-700 flex items-center gap-2">
                      {item.dependencies?.length > 0 && <LinkIcon size={12} className="text-rose-500" />}
                      {item.name}
                    </div>
                    <div className="flex-1 relative h-full bg-zinc-50/50 rounded-lg border-2 border-zinc-100/50">
                      <div 
                        onClick={() => setSelectedItem(item)}
                        className={`absolute top-0 bottom-0 rounded-md shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] overflow-hidden flex items-center border-2 cursor-pointer hover:brightness-95 transition-all active:translate-y-[1px] active:shadow-none ${bgColor}`}
                        style={{ 
                          left: `${Math.max(0, leftPercent)}%`, 
                          width: `${Math.min(100 - leftPercent, widthPercent)}%`,
                          minWidth: '24px'
                        }}
                      >
                        {/* Progress fill */}
                        <div 
                          className={`absolute top-0 bottom-0 left-0 opacity-40 ${progressColor}`}
                          style={{ width: `${item.progress}%` }}
                        />
                        <span className="relative z-10 px-2 text-xs font-bold text-zinc-900 truncate mix-blend-color-burn">
                          {item.name}
                        </span>
                        
                        {/* Tooltip */}
                        <div className="absolute opacity-0 group-hover:opacity-100 transition-opacity bg-zinc-900 text-white text-xs font-bold rounded-md py-1 px-2 -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap z-50 pointer-events-none shadow-lg">
                          {format(item.start, 'MMM d')} - {format(item.end, 'MMM d')}
                          {item.progress > 0 && ` (${item.progress.toFixed(0)}%)`}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {selectedItem && (
        <EditModal 
          item={selectedItem} 
          items={items}
          onClose={() => setSelectedItem(null)} 
          onSave={(updates) => handleSaveItem(selectedItem.id, selectedItem.type, updates)}
        />
      )}
    </div>
  );
}

function EditModal({ item, items, onClose, onSave }: { item: GanttItem, items: GanttItem[], onClose: () => void, onSave: (updates: any) => void }) {
  const [name, setName] = useState(item.name);
  const [date, setDate] = useState(format(item.start, 'yyyy-MM-dd'));
  const [duration, setDuration] = useState(item.type === 'task' ? item.original.duration || 60 : 0);
  const [dependencies, setDependencies] = useState<string[]>(item.dependencies || []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updates: any = { title: name, dependencies };
    
    if (item.type === 'task') {
      updates.date = date;
      updates.duration = duration;
    } else if (item.type === 'event' || item.type === 'goal') {
      updates.createdAt = date; // Update start date
    }
    
    onSave(updates);
  };

  return (
    <div className="fixed inset-0 bg-zinc-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border-2 border-zinc-900 shadow-[8px_8px_0px_0px_#18181b] w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-4 border-b-2 border-zinc-900 flex justify-between items-center bg-zinc-50">
          <h3 className="font-bold text-lg capitalize">Edit {item.type}</h3>
          <button onClick={onClose} className="p-1 hover:bg-zinc-200 rounded-lg transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-bold text-zinc-700 mb-1">Name</label>
            <input 
              type="text" 
              value={name} 
              onChange={e => setName(e.target.value)}
              className="w-full bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2 focus:border-zinc-900 outline-none font-medium"
              required
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-zinc-700 mb-1">Start Date</label>
              <input 
                type="date" 
                value={date} 
                onChange={e => setDate(e.target.value)}
                className="w-full bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2 focus:border-zinc-900 outline-none font-medium"
                required
              />
            </div>
            {item.type === 'task' && (
              <div>
                <label className="block text-sm font-bold text-zinc-700 mb-1">Duration (min)</label>
                <input 
                  type="number" 
                  value={duration} 
                  onChange={e => setDuration(parseInt(e.target.value))}
                  className="w-full bg-zinc-50 border-2 border-zinc-200 rounded-xl px-3 py-2 focus:border-zinc-900 outline-none font-medium"
                  min="1"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-zinc-700 mb-2 flex items-center gap-2">
              <LinkIcon size={16} /> Dependencies (Prerequisites)
            </label>
            <div className="bg-zinc-50 border-2 border-zinc-200 rounded-xl p-3 max-h-40 overflow-y-auto space-y-2">
              {items.filter(i => i.id !== item.id).length === 0 ? (
                <p className="text-sm text-zinc-500 italic">No other items available.</p>
              ) : (
                items.filter(i => i.id !== item.id).map(other => (
                  <label key={other.id} className="flex items-center gap-3 p-1 hover:bg-zinc-100 rounded cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={dependencies.includes(other.id)}
                      onChange={(e) => {
                        if (e.target.checked) setDependencies([...dependencies, other.id]);
                        else setDependencies(dependencies.filter(id => id !== other.id));
                      }}
                      className="w-4 h-4 rounded border-2 border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                    />
                    <span className="text-sm font-medium text-zinc-700">{other.name}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <button 
              type="button" 
              onClick={onClose}
              className="px-4 py-2 font-bold text-zinc-600 hover:bg-zinc-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className="px-6 py-2 bg-zinc-900 text-white font-bold rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,0.2)] active:shadow-none active:translate-y-[2px] transition-all"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
