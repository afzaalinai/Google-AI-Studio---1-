import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, serverTimestamp, getDoc, runTransaction } from 'firebase/firestore';
import { Task, UserProfile, TimeLog } from '../types';
import { Clock, Plus, AlertCircle, Trash2, MessageSquare, Calendar, Filter, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface TimeLoggerProps {
  userProfile: UserProfile;
}

export default function TimeLogger({ userProfile }: TimeLoggerProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [isLogging, setIsLogging] = useState(false);
  const [newLog, setNewLog] = useState({
    taskId: '',
    duration: '',
    comment: '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterTaskId, setFilterTaskId] = useState('');

  useEffect(() => {
    const tasksQuery = userProfile.role === 'admin' 
      ? collection(db, 'tasks')
      : query(collection(db, 'tasks'), where('assignedTo', '==', userProfile.uid));
    
    const unsubTasks = onSnapshot(tasksQuery, (snap) => {
      setTasks(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task)));
      setIsLoading(false);
    });

    const logsQuery = userProfile.role === 'admin'
      ? collection(db, 'timeLogs')
      : query(collection(db, 'timeLogs'), where('userId', '==', userProfile.uid));

    const unsubLogs = onSnapshot(logsQuery, (snap) => {
      setLogs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as TimeLog)));
    });

    return () => {
      unsubTasks();
      unsubLogs();
    };
  }, [userProfile]);

  const filteredLogs = logs.filter(log => {
    const logDate = log.createdAt?.toDate();
    if (!logDate) return true;
    
    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;
    if (end) end.setHours(23, 59, 59, 999);

    const matchesDate = (!start || logDate >= start) && (!end || logDate <= end);
    const matchesTask = !filterTaskId || log.taskId === filterTaskId;

    return matchesDate && matchesTask;
  });

  const handleLogTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLog.taskId || !newLog.duration) return;

    const durationMinutes = parseInt(newLog.duration);
    if (isNaN(durationMinutes) || durationMinutes <= 0) return;

    try {
      await runTransaction(db, async (transaction) => {
        const taskRef = doc(db, 'tasks', newLog.taskId);
        const taskDoc = await transaction.get(taskRef);
        
        if (!taskDoc.exists()) throw new Error("Task does not exist!");

        const currentTotal = taskDoc.data().totalTimeLogged || 0;
        
        // Add log
        const logRef = doc(collection(db, 'timeLogs'));
        transaction.set(logRef, {
          id: logRef.id,
          taskId: newLog.taskId,
          userId: userProfile.uid,
          duration: durationMinutes,
          comment: newLog.comment,
          createdAt: serverTimestamp(),
        });

        // Update task total
        transaction.update(taskRef, {
          totalTimeLogged: currentTotal + durationMinutes,
          status: 'in-progress' // Automatically move to in-progress if time is logged
        });
      });

      setNewLog({ taskId: '', duration: '', comment: '' });
      setIsLogging(false);
    } catch (err) {
      console.error('Error logging time:', err);
    }
  };

  if (isLoading) return <div className="flex justify-center p-12"><div className="w-12 h-12 border-4 border-[#141414]/10 border-t-[#141414] rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-8">
      <header className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold italic serif">Time Tracking</h2>
          <p className="text-[#141414]/60">Log your daily performance and progress.</p>
        </div>
        <button
          onClick={() => setIsLogging(true)}
          className="flex items-center gap-2 px-6 py-3 bg-orange-500 text-white rounded-2xl font-bold hover:bg-orange-600 transition-all shadow-lg active:scale-95"
        >
          <Plus size={20} />
          <span>Log Time</span>
        </button>
      </header>

      <AnimatePresence>
        {isLogging && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white p-8 rounded-3xl border border-[#141414]/5 shadow-xl"
          >
            <form onSubmit={handleLogTime} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Select Task</label>
                  <select
                    value={newLog.taskId}
                    onChange={(e) => setNewLog({ ...newLog, taskId: e.target.value })}
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                  >
                    <option value="">Select task...</option>
                    {tasks.map(task => (
                      <option key={task.id} value={task.id}>{task.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Duration (minutes)</label>
                  <input
                    type="number"
                    value={newLog.duration}
                    onChange={(e) => setNewLog({ ...newLog, duration: e.target.value })}
                    placeholder="e.g., 60"
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Work Done / Comment</label>
                  <textarea
                    value={newLog.comment}
                    onChange={(e) => setNewLog({ ...newLog, comment: e.target.value })}
                    placeholder="Describe what you worked on..."
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all h-24 resize-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-4">
                <button
                  type="button"
                  onClick={() => setIsLogging(false)}
                  className="px-6 py-3 text-[#141414]/60 font-bold hover:text-[#141414] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-8 py-3 bg-orange-500 text-white rounded-2xl font-bold hover:bg-orange-600 transition-all shadow-lg active:scale-95"
                >
                  Log Time
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters */}
      <div className="bg-white p-6 rounded-3xl border border-[#141414]/5 shadow-sm flex flex-wrap gap-6 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-bold text-[#141414]/40 uppercase tracking-widest mb-2 flex items-center gap-2">
            <Filter size={12} /> Filter by Task
          </label>
          <select
            value={filterTaskId}
            onChange={(e) => setFilterTaskId(e.target.value)}
            className="w-full p-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-[#141414] text-sm"
          >
            <option value="">All Tasks</option>
            {tasks.map(task => (
              <option key={task.id} value={task.id}>{task.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-[#141414]/40 uppercase tracking-widest mb-2 flex items-center gap-2">
            <Calendar size={12} /> Start Date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="p-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-[#141414] text-sm"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-[#141414]/40 uppercase tracking-widest mb-2 flex items-center gap-2">
            <Calendar size={12} /> End Date
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="p-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-[#141414] text-sm"
          />
        </div>
        <button 
          onClick={() => { setStartDate(''); setEndDate(''); setFilterTaskId(''); }}
          className="px-6 py-3 text-xs font-bold text-[#141414]/40 hover:text-[#141414] uppercase tracking-widest transition-colors"
        >
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Logs */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#141414]/5 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-[#141414]/5 flex justify-between items-center">
            <h3 className="text-xl font-bold italic serif">Time Logs</h3>
            <span className="text-xs font-bold text-[#141414]/40 uppercase tracking-widest">
              Showing {filteredLogs.length} entries
            </span>
          </div>
          <div className="divide-y divide-[#141414]/5">
            {filteredLogs.length > 0 ? (
              filteredLogs.map((log) => {
                const task = tasks.find(t => t.id === log.taskId);
                return (
                  <div key={log.id} className="p-6 flex items-start justify-between hover:bg-[#141414]/5 transition-colors">
                    <div className="flex gap-4">
                      <div className="p-3 bg-orange-500 bg-opacity-10 text-orange-600 rounded-2xl h-fit">
                        <Clock size={20} />
                      </div>
                      <div>
                        <p className="font-bold">{task?.title || 'Unknown Task'}</p>
                        <p className="text-sm text-[#141414]/60 mb-2">{log.comment || 'No comment provided'}</p>
                        <div className="flex items-center gap-4 text-xs font-bold text-[#141414]/40 uppercase tracking-widest">
                          <span className="flex items-center gap-1"><Clock size={12} /> {log.duration}m</span>
                          <span>{log.createdAt?.toDate().toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    <button className="text-red-500 hover:bg-red-50 p-2 rounded-xl transition-colors">
                      <Trash2 size={18} />
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="p-12 text-center text-[#141414]/40">
                <Clock size={48} className="mx-auto mb-4 opacity-20" />
                <p>No time logs found for the selected criteria.</p>
              </div>
            )}
          </div>
        </div>

        {/* Task Summary */}
        <div className="bg-white rounded-3xl border border-[#141414]/5 shadow-sm p-8">
          <h3 className="text-xl font-bold italic serif mb-6">Task Progress</h3>
          <div className="space-y-6">
            {tasks.map(task => (
              <div key={task.id} className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-bold truncate max-w-[150px]">{task.title}</span>
                  <span className="text-[#141414]/40">{Math.floor(task.totalTimeLogged / 60)}h {task.totalTimeLogged % 60}m</span>
                </div>
                <div className="w-full h-2 bg-[#141414]/5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min((task.totalTimeLogged / 480) * 100, 100)}%` }} // Assuming 8h (480m) is a "full" task for visualization
                    className={`h-full rounded-full ${
                      task.status === 'completed' ? 'bg-green-500' : 'bg-orange-500'
                    }`}
                  />
                </div>
              </div>
            ))}
            {tasks.length === 0 && (
              <p className="text-sm text-[#141414]/40 text-center italic">No active tasks assigned.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
