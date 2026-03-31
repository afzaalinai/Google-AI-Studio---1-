import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, getDocs, limit, orderBy } from 'firebase/firestore';
import { UserProfile, Team, Task, TimeLog } from '../types';
import { Users, CheckSquare, Clock, TrendingUp, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';

interface DashboardProps {
  userProfile: UserProfile;
}

export default function Dashboard({ userProfile }: DashboardProps) {
  const [stats, setStats] = useState({
    teams: 0,
    users: 0,
    tasks: 0,
    hours: 0,
  });
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    setIsLoading(true);
    const unsubscribes: (() => void)[] = [];

    // Fetch stats based on role
    if (userProfile.role === 'admin') {
      // Admin sees everything
      const teamsQuery = collection(db, 'teams');
      const usersQuery = collection(db, 'users');
      const tasksQuery = collection(db, 'tasks');
      const timeLogsQuery = collection(db, 'timeLogs');

      unsubscribes.push(onSnapshot(teamsQuery, (snap) => setStats(prev => ({ ...prev, teams: snap.size }))));
      unsubscribes.push(onSnapshot(usersQuery, (snap) => setStats(prev => ({ ...prev, users: snap.size }))));
      unsubscribes.push(onSnapshot(tasksQuery, (snap) => {
        setStats(prev => ({ ...prev, tasks: snap.size }));
        const tasks = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
        setRecentTasks(tasks.slice(0, 5));
      }));
      unsubscribes.push(onSnapshot(timeLogsQuery, (snap) => {
        const totalMinutes = snap.docs.reduce((acc, doc) => acc + (doc.data().duration || 0), 0);
        setStats(prev => ({ ...prev, hours: Math.round(totalMinutes / 60) }));
      }));
    } else if (userProfile.role === 'super-user') {
      // Super user sees their team
      if (userProfile.teamId) {
        const usersQuery = query(collection(db, 'users'), where('teamId', '==', userProfile.teamId));
        const tasksQuery = query(collection(db, 'tasks'), where('teamId', '==', userProfile.teamId));
        
        unsubscribes.push(onSnapshot(usersQuery, (snap) => setStats(prev => ({ ...prev, users: snap.size }))));
        unsubscribes.push(onSnapshot(tasksQuery, (snap) => {
          setStats(prev => ({ ...prev, tasks: snap.size }));
          const tasks = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
          setRecentTasks(tasks.slice(0, 5));
        }));
      }
    } else {
      // Regular user sees their tasks
      const tasksQuery = query(collection(db, 'tasks'), where('assignedTo', '==', userProfile.uid));
      const timeLogsQuery = query(collection(db, 'timeLogs'), where('userId', '==', userProfile.uid));

      unsubscribes.push(onSnapshot(tasksQuery, (snap) => {
        setStats(prev => ({ ...prev, tasks: snap.size }));
        const tasks = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
        setRecentTasks(tasks.slice(0, 5));
      }));
      unsubscribes.push(onSnapshot(timeLogsQuery, (snap) => {
        const totalMinutes = snap.docs.reduce((acc, doc) => acc + (doc.data().duration || 0), 0);
        setStats(prev => ({ ...prev, hours: Math.round(totalMinutes / 60) }));
      }));
    }

    setIsLoading(false);
    return () => unsubscribes.forEach(unsub => unsub());
  }, [userProfile]);

  const statCards = [
    { name: 'Total Teams', value: stats.teams, icon: Users, color: 'bg-blue-500', roles: ['admin'] },
    { name: 'Team Members', value: stats.users, icon: Users, color: 'bg-purple-500', roles: ['admin', 'super-user'] },
    { name: 'Active Tasks', value: stats.tasks, icon: CheckSquare, color: 'bg-green-500', roles: ['admin', 'super-user', 'user'] },
    { name: 'Hours Logged', value: stats.hours, icon: Clock, color: 'bg-orange-500', roles: ['admin', 'super-user', 'user'] },
  ].filter(card => card.roles.includes(userProfile.role));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-12 h-12 border-4 border-[#141414]/10 border-t-[#141414] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-3xl font-bold italic serif">Welcome back, {userProfile.displayName || 'Consultant'}</h2>
        <p className="text-[#141414]/60">Here's what's happening at Seven Hands today.</p>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, idx) => (
          <motion.div
            key={stat.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-white p-6 rounded-3xl border border-[#141414]/5 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-2xl ${stat.color} bg-opacity-10 text-${stat.color.split('-')[1]}-600`}>
                <stat.icon size={24} />
              </div>
              <TrendingUp size={20} className="text-green-500" />
            </div>
            <p className="text-sm font-bold text-[#141414]/40 uppercase tracking-widest">{stat.name}</p>
            <h3 className="text-3xl font-bold mt-1">{stat.value}</h3>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Tasks */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#141414]/5 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-[#141414]/5 flex justify-between items-center">
            <h3 className="text-xl font-bold italic serif">Recent Tasks</h3>
            <button 
              onClick={() => navigate('/tasks')}
              className="text-sm font-bold text-[#141414]/40 hover:text-[#141414] transition-colors"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-[#141414]/5">
            {recentTasks.length > 0 ? (
              recentTasks.map((task) => (
                <div key={task.id} className="p-6 flex items-center justify-between hover:bg-[#141414]/5 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-3 h-3 rounded-full ${
                      task.status === 'completed' ? 'bg-green-500' : 
                      task.status === 'in-progress' ? 'bg-blue-500' : 'bg-orange-500'
                    }`} />
                    <div>
                      <p className="font-bold">{task.title}</p>
                      <p className="text-sm text-[#141414]/60 truncate max-w-md">{task.description || 'No description'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold uppercase tracking-widest text-[#141414]/40">{task.status.replace('-', ' ')}</p>
                    <p className="text-xs text-[#141414]/60">{task.totalTimeLogged}m logged</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-12 text-center text-[#141414]/40">
                <AlertCircle size={48} className="mx-auto mb-4 opacity-20" />
                <p>No tasks found. Start by creating one!</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-3xl border border-[#141414]/5 shadow-sm p-8">
          <h3 className="text-xl font-bold italic serif mb-6">Quick Actions</h3>
          <div className="space-y-4">
            {userProfile.role !== 'user' && (
              <button 
                onClick={() => navigate('/tasks')}
                className="w-full p-4 bg-[#141414] text-white rounded-2xl font-bold hover:bg-[#141414]/90 transition-all shadow-lg active:scale-95"
              >
                Create New Task
              </button>
            )}
            {userProfile.role === 'admin' && (
              <button 
                onClick={() => navigate('/teams')}
                className="w-full p-4 border-2 border-[#141414] text-[#141414] rounded-2xl font-bold hover:bg-[#141414] hover:text-white transition-all active:scale-95"
              >
                Add New Team
              </button>
            )}
            <button 
              onClick={() => navigate('/logs')}
              className="w-full p-4 bg-orange-500 text-white rounded-2xl font-bold hover:bg-orange-600 transition-all shadow-lg active:scale-95"
            >
              Log Time
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
