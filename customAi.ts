import { useStore } from '../store';
import { format, parseISO, differenceInDays, addDays } from 'date-fns';

export async function processUserInput(input: string, currentDate: string) {
  // Simulate network delay to feel like an AI
  await new Promise(resolve => setTimeout(resolve, 800));
  
  const state = useStore.getState();
  const lowerInput = input.toLowerCase();
  let actionsTaken: string[] = [];
  let responseText = "I'm not sure I understood that. Try telling me about an exam (e.g., 'I have a math exam on 2026-05-02'), a goal (e.g., 'My goal is to read 10 books by 2026-12-31'), or ask me to 'plan my day'.";

  // 1. Check for "plan my day"
  if (lowerInput.includes('plan my day') || lowerInput.includes('generate schedule') || lowerInput.includes('plan today')) {
    const tasks = generateSchedule(currentDate, state);
    state.setTasksForDate(currentDate, tasks);
    actionsTaken.push(`Generated schedule for ${currentDate}`);
    responseText = `I've planned your day for ${currentDate}! I added ${tasks.length} tasks based on your upcoming events and goals.`;
    return { text: responseText, actions: actionsTaken };
  }

  // 2. Check for Exam/Deadline
  const examMatch = input.match(/(?:have|got) (?:a|an)?\s*(.*?)\s*(?:exam|test|deadline) on (\d{4}-\d{2}-\d{2})/i);
  if (examMatch) {
    const title = examMatch[1].trim() || 'General';
    const date = examMatch[2];
    
    let confidence: 'low' | 'medium' | 'high' = 'medium';
    if (lowerInput.includes('very confident') || lowerInput.includes('high confidence')) confidence = 'high';
    else if (lowerInput.includes('not confident') || lowerInput.includes('low confidence')) confidence = 'low';

    state.addEvent({
      title: `${title} Exam`,
      date: date,
      type: 'exam',
      confidence,
      createdAt: format(new Date(), 'yyyy-MM-dd'),
    });
    actionsTaken.push(`Added exam: ${title} on ${date}`);
    responseText = `Got it! I've added your ${title} exam on ${date}. I'll make sure to schedule revision time for it.`;
    return { text: responseText, actions: actionsTaken };
  }

  // 3. Check for Confidence update
  const confMatch = input.match(/confident in (.*?)$/i) || input.match(/confidence (?:for|in) (.*?) is (low|medium|high)/i);
  if (confMatch) {
    const subject = confMatch[1].trim().toLowerCase();
    const event = state.events.find(e => e.title.toLowerCase().includes(subject));
    if (event) {
      let newConf: 'low' | 'medium' | 'high' = 'high';
      if (lowerInput.includes('not confident') || lowerInput.includes('low')) newConf = 'low';
      else if (lowerInput.includes('medium')) newConf = 'medium';

      state.updateEvent(event.id, { confidence: newConf });
      actionsTaken.push(`Updated confidence for ${event.title} to ${newConf}`);
      responseText = `I've updated your confidence level for ${event.title} to ${newConf}. I'll adjust your revision time accordingly.`;
      return { text: responseText, actions: actionsTaken };
    }
  }

  // 4. Check for Goal
  const goalMatch = input.match(/(?:goal is to|want to) (.*?) (\d+) (.*?) by (\d{4}-\d{2}-\d{2})/i);
  if (goalMatch) {
    const action = goalMatch[1].trim();
    const target = parseInt(goalMatch[2]);
    const unit = goalMatch[3].trim();
    const deadline = goalMatch[4];

    state.addGoal({
      title: `${action} ${target} ${unit}`,
      deadline,
      target,
      current: 0,
      unit,
      createdAt: format(new Date(), 'yyyy-MM-dd'),
    });
    actionsTaken.push(`Added goal: ${action} ${target} ${unit}`);
    responseText = `Awesome goal! I've added it. I'll help you work towards ${target} ${unit} by ${deadline}.`;
    return { text: responseText, actions: actionsTaken };
  }

  return { text: responseText, actions: actionsTaken };
}

export function generateSchedule(dateStr: string, state: any) {
  const tasks = [];
  const targetDate = parseISO(dateStr);

  // 1. Add revision for upcoming exams
  const upcomingExams = state.events.filter((e: any) => e.type === 'exam' && parseISO(e.date) >= targetDate);
  
  for (const exam of upcomingExams) {
    const daysUntil = differenceInDays(parseISO(exam.date), targetDate);
    if (daysUntil >= 0 && daysUntil <= 30) {
      let duration = 60;
      if (exam.confidence === 'high') duration = 30;
      if (exam.confidence === 'low') duration = 120;
      
      if (daysUntil <= 7) duration += 30;
      if (daysUntil <= 2) duration += 60;

      tasks.push({
        title: `Revise for ${exam.title}`,
        duration,
        type: 'revision',
        eventId: exam.id,
      });
    }
  }

  // 2. Add progress for goals
  const activeGoals = state.goals.filter((g: any) => g.current < g.target && parseISO(g.deadline) >= targetDate);
  for (const goal of activeGoals) {
    const daysUntil = differenceInDays(parseISO(goal.deadline), targetDate);
    if (daysUntil >= 0) {
      const remaining = goal.target - goal.current;
      const dailyTarget = Math.ceil(remaining / (daysUntil + 1));
      
      if (dailyTarget > 0) {
        tasks.push({
          title: `Work on: ${goal.title} (${dailyTarget} ${goal.unit})`,
          duration: 45,
          type: 'goal',
          goalId: goal.id,
          goalAmount: dailyTarget,
        });
      }
    }
  }

  if (tasks.length < 3) {
    tasks.push({
      title: 'Daily Review & Planning',
      duration: 15,
      type: 'planning',
    });
  }

  let currentHour = 9;
  let currentMinute = 0;

  tasks.forEach((task: any) => {
    const startStr = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;
    task.startTime = startStr;
    
    currentMinute += task.duration;
    while (currentMinute >= 60) {
      currentHour += 1;
      currentMinute -= 60;
    }
    
    if (task.type === 'revision') task.color = '#fef08a';
    else if (task.type === 'goal') task.color = '#bfdbfe';
    else if (task.type === 'planning') task.color = '#e9d5ff';
    else task.color = '#ffffff';
  });

  return tasks;
}
