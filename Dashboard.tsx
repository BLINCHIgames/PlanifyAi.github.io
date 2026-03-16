import React from 'react';
import { useStore } from '../store';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, parseISO } from 'date-fns';
import { Flame, CheckCircle, Target } from 'lucide-react';
import { GanttChart } from './GanttChart';

export function Dashboard() {
  const { streaks, history, goals } = useStore();

  const chartData = history.slice(-7).map(h => ({
    name: format(parseISO(h.date), 'EEE'),
    completed: h.completedTasks,
    total: h.totalTasks,
  }));

  return (
    <div className="space-y-8">
      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-orange-100 text-orange-600 rounded-xl">
            <Flame size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Current Streak</p>
            <p className="text-2xl font-semibold">{streaks.current} Days</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-100 text-emerald-600 rounded-xl">
            <CheckCircle size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Longest Streak</p>
            <p className="text-2xl font-semibold">{streaks.longest} Days</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-blue-100 text-blue-600 rounded-xl">
            <Target size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Active Goals</p>
            <p className="text-2xl font-semibold">{goals.length}</p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-8">
        {/* Progress Line Chart */}
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <h3 className="text-lg font-medium mb-6">Task Completion (Last 7 Days)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 12 }} dx={-10} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  cursor={{ stroke: '#e4e4e7', strokeWidth: 2 }}
                />
                <Line type="monotone" dataKey="completed" stroke="#18181b" strokeWidth={3} dot={{ r: 4, fill: '#18181b' }} activeDot={{ r: 6 }} />
                <Line type="monotone" dataKey="total" stroke="#a1a1aa" strokeWidth={2} strokeDasharray="5 5" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gantt Chart */}
        <div className="flex flex-col">
          <h3 className="text-lg font-medium mb-6">Project Timeline</h3>
          <GanttChart />
        </div>
      </div>
    </div>
  );
}
