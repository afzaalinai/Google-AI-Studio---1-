import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, setDoc, doc, serverTimestamp, getDocs } from 'firebase/firestore';
import { Task, UserProfile, Team, OperationType, TaskStatus } from '../types';
import { CheckSquare, Plus, Clock, User, AlertCircle, Trash2, Eye, Edit2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { handleFirestoreError } from '../lib/firestoreUtils';
import TaskDetail from './TaskDetail';

interface TaskManagerProps {
  userProfile: UserProfile;
}

export default function TaskManager({ userProfile }: TaskManagerProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [teamMembers, setTeamMembers] = useState<UserProfile[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    assignedTo: '',
    teamId: userProfile.teamId || '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState<{ task: Task, mode: 'view' | 'edit' } | null>(null);

  useEffect(() => {
    const unsubTeams = onSnapshot(collection(db, 'teams'), (snap) => {
      setTeams(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Team)));
    });

    const tasksQuery = userProfile.role === 'admin' 
      ? collection(db, 'tasks') 
      : query(collection(db, 'tasks'), where('teamId', '==', userProfile.teamId));

    const unsubTasks = onSnapshot(tasksQuery, (snap) => {
      setTasks(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task)));
      setIsLoading(false);
    });

    const membersQuery = userProfile.role === 'admin'
      ? collection(db, 'users')
      : query(collection(db, 'users'), where('teamId', '==', newTask.teamId || userProfile.teamId));

    const unsubMembers = onSnapshot(membersQuery, (snap) => {
      setTeamMembers(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
    });

    return () => {
      unsubTeams();
      unsubTasks();
      unsubMembers();
    };
  }, [userProfile, newTask.teamId]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title || !newTask.assignedTo || !newTask.teamId) return;

    try {
      const taskRef = doc(collection(db, 'tasks'));
      await setDoc(taskRef, {
        id: taskRef.id,
        ...newTask,
        status: 'pending',
        totalTimeLogged: 0,
        createdAt: serverTimestamp(),
      });

      setNewTask({ title: '', description: '', assignedTo: '', teamId: userProfile.teamId || '' });
      setIsAddingTask(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'tasks');
    }
  };

  const handleUpdateStatus = async (taskId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'tasks', taskId), { status: newStatus });
    } catch (err) {
      console.error('Error updating task status:', err);
    }
  };

  const handleStartEdit = (task: Task) => {
    setSelectedTask({ task, mode: 'edit' });
  };

  if (isLoading) return <div className="flex justify-center p-12"><div className="w-12 h-12 border-4 border-[#141414]/10 border-t-[#141414] rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-8">
      <header className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold italic serif">Task Management</h2>
          <p className="text-[#141414]/60">Assign and track performance for your team.</p>
        </div>
        {(userProfile.role === 'admin' || userProfile.role === 'super-user') && (
          <button
            onClick={() => setIsAddingTask(true)}
            className="flex items-center gap-2 px-6 py-3 bg-[#141414] text-white rounded-2xl font-bold hover:bg-[#141414]/90 transition-all shadow-lg active:scale-95"
          >
            <Plus size={20} />
            <span>Create Task</span>
          </button>
        )}
      </header>

      <AnimatePresence>
        {isAddingTask && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white p-8 rounded-3xl border border-[#141414]/5 shadow-xl"
          >
            <form onSubmit={handleCreateTask} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Task Title</label>
                  <input
                    type="text"
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    placeholder="e.g., Optimize Amazon Listing"
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Description</label>
                  <textarea
                    value={newTask.description}
                    onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                    placeholder="Provide details about the task..."
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all h-32 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Assign Team</label>
                  <select
                    value={newTask.teamId}
                    onChange={(e) => setNewTask({ ...newTask, teamId: e.target.value, assignedTo: '' })}
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                    disabled={userProfile.role === 'super-user'}
                  >
                    <option value="">Select team...</option>
                    {teams.map(team => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Assign To</label>
                  <select
                    value={newTask.assignedTo}
                    onChange={(e) => setNewTask({ ...newTask, assignedTo: e.target.value })}
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                    disabled={!newTask.teamId}
                  >
                    <option value="">Select team member...</option>
                    {teamMembers.map(member => (
                      <option key={member.uid} value={member.uid}>{member.displayName || member.email}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-4">
                <button
                  type="button"
                  onClick={() => setIsAddingTask(false)}
                  className="px-6 py-3 text-[#141414]/60 font-bold hover:text-[#141414] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-8 py-3 bg-[#141414] text-white rounded-2xl font-bold hover:bg-[#141414]/90 transition-all shadow-lg active:scale-95"
                >
                  Create Task
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white rounded-3xl border border-[#141414]/5 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#141414]/5 text-[#141414]/40 text-xs font-bold uppercase tracking-widest">
                <th className="p-6">Task</th>
                <th className="p-6">Assigned To</th>
                <th className="p-6">Status</th>
                <th className="p-6">Time Logged</th>
                <th className="p-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141414]/5">
              {tasks.length > 0 ? (
                tasks.map((task) => {
                  const assignee = teamMembers.find(m => m.uid === task.assignedTo);
                  return (
                    <tr key={task.id} className="hover:bg-[#141414]/5 transition-colors group">
                      <td className="p-6">
                        <p className="font-bold">{task.title}</p>
                        <p className="text-sm text-[#141414]/60 truncate max-w-xs">{task.description || 'No description'}</p>
                      </td>
                      <td className="p-6">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#141414] flex items-center justify-center text-white text-xs font-bold">
                            {(assignee?.displayName || assignee?.email || '?').charAt(0).toUpperCase()}
                          </div>
                          <p className="text-sm font-medium">{assignee?.displayName || assignee?.email || 'Unknown'}</p>
                        </div>
                      </td>
                      <td className="p-6">
                        <select
                          value={task.status}
                          onChange={(e) => handleUpdateStatus(task.id, e.target.value)}
                          className={`
                            text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full border-none focus:ring-2 focus:ring-[#141414]
                            ${task.status === 'completed' ? 'bg-green-100 text-green-700' : 
                              task.status === 'in-progress' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}
                          `}
                        >
                          <option value="pending">Pending</option>
                          <option value="in-progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                      <td className="p-6">
                        <div className="flex items-center gap-2 text-sm font-bold">
                          <Clock size={16} className="text-[#141414]/40" />
                          <span>{Math.floor(task.totalTimeLogged / 60)}h {task.totalTimeLogged % 60}m</span>
                        </div>
                      </td>
                      <td className="p-6">
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => setSelectedTask({ task, mode: 'view' })}
                            className="p-2 text-blue-500 hover:bg-blue-50 rounded-xl transition-colors"
                            title="View Details"
                          >
                            <Eye size={20} />
                          </button>
                          {(userProfile.role === 'admin' || userProfile.role === 'super-user') && (
                            <button 
                              onClick={() => handleStartEdit(task)}
                              className="p-2 text-amber-500 hover:bg-amber-50 rounded-xl transition-colors"
                              title="Edit Task"
                            >
                              <Edit2 size={20} />
                            </button>
                          )}
                          <button className="p-2 text-[#141414]/40 hover:text-[#141414] transition-colors">
                            <AlertCircle size={20} />
                          </button>
                          <button className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors">
                            <Trash2 size={20} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-[#141414]/40">
                    <CheckSquare size={48} className="mx-auto mb-4 opacity-20" />
                    <p>No tasks assigned to this team yet.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <AnimatePresence>
        {selectedTask && (
          <TaskDetail 
            task={selectedTask.task} 
            userProfile={userProfile} 
            onClose={() => setSelectedTask(null)} 
            initialMode={selectedTask.mode}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
