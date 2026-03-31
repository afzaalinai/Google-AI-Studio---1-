import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, setDoc, doc, serverTimestamp, getDocs } from 'firebase/firestore';
import { Team, UserProfile, OperationType } from '../types';
import { Users, Plus, Shield, UserPlus, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { handleFirestoreError } from '../lib/firestoreUtils';

export default function TeamManager() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isAddingTeam, setIsAddingTeam] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [selectedSuperUser, setSelectedSuperUser] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubTeams = onSnapshot(collection(db, 'teams'), (snap) => {
      setTeams(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Team)));
      setIsLoading(false);
    });

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      setUsers(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
    });

    return () => {
      unsubTeams();
      unsubUsers();
    };
  }, []);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName || !selectedSuperUser) return;

    try {
      const teamRef = doc(collection(db, 'teams'));
      await setDoc(teamRef, {
        id: teamRef.id,
        name: newTeamName,
        superUserId: selectedSuperUser,
        createdAt: serverTimestamp(),
      });

      // Update super user's role and teamId
      const userRef = doc(db, 'users', selectedSuperUser);
      await updateDoc(userRef, {
        role: 'super-user',
        teamId: teamRef.id,
      });

      setNewTeamName('');
      setSelectedSuperUser('');
      setIsAddingTeam(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'teams');
    }
  };

  if (isLoading) return <div className="flex justify-center p-12"><div className="w-12 h-12 border-4 border-[#141414]/10 border-t-[#141414] rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-8">
      <header className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold italic serif">Team Management</h2>
          <p className="text-[#141414]/60">Organize your consultancy into high-performance teams.</p>
        </div>
        <button
          onClick={() => setIsAddingTeam(true)}
          className="flex items-center gap-2 px-6 py-3 bg-[#141414] text-white rounded-2xl font-bold hover:bg-[#141414]/90 transition-all shadow-lg active:scale-95"
        >
          <Plus size={20} />
          <span>Create Team</span>
        </button>
      </header>

      <AnimatePresence>
        {isAddingTeam && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white p-8 rounded-3xl border border-[#141414]/5 shadow-xl"
          >
            <form onSubmit={handleCreateTeam} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Team Name</label>
                  <input
                    type="text"
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="e.g., Amazon Logistics"
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Assign Super User</label>
                  <select
                    value={selectedSuperUser}
                    onChange={(e) => setSelectedSuperUser(e.target.value)}
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                  >
                    <option value="">Select a user...</option>
                    {users.filter(u => u.role !== 'admin').map(user => (
                      <option key={user.uid} value={user.uid}>{user.displayName || user.email}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-4">
                <button
                  type="button"
                  onClick={() => setIsAddingTeam(false)}
                  className="px-6 py-3 text-[#141414]/60 font-bold hover:text-[#141414] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-8 py-3 bg-[#141414] text-white rounded-2xl font-bold hover:bg-[#141414]/90 transition-all shadow-lg active:scale-95"
                >
                  Create Team
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {teams.map((team) => {
          const superUser = users.find(u => u.uid === team.superUserId);
          const teamMembers = users.filter(u => u.teamId === team.id);

          return (
            <motion.div
              key={team.id}
              layout
              className="bg-white rounded-3xl border border-[#141414]/5 shadow-sm hover:shadow-md transition-all overflow-hidden"
            >
              <div className="p-8">
                <div className="flex items-center justify-between mb-6">
                  <div className="p-4 bg-blue-500 bg-opacity-10 text-blue-600 rounded-2xl">
                    <Users size={24} />
                  </div>
                  <button className="text-red-500 hover:bg-red-50 p-2 rounded-xl transition-colors">
                    <Trash2 size={20} />
                  </button>
                </div>
                <h3 className="text-2xl font-bold italic serif mb-2">{team.name}</h3>
                <div className="flex items-center gap-2 text-sm text-[#141414]/60 mb-6">
                  <Shield size={16} className="text-blue-500" />
                  <span>Managed by <span className="font-bold text-[#141414]">{superUser?.displayName || 'Unknown'}</span></span>
                </div>
                
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-bold text-[#141414]/40 uppercase tracking-widest">Team Members</p>
                    <span className="bg-[#141414]/5 px-3 py-1 rounded-full text-xs font-bold">{teamMembers.length}</span>
                  </div>
                  <div className="flex -space-x-3 overflow-hidden">
                    {teamMembers.map((member, i) => (
                      <div 
                        key={member.uid} 
                        className="inline-block h-10 w-10 rounded-full ring-4 ring-white bg-[#141414] flex items-center justify-center text-white text-xs font-bold"
                        title={member.displayName || member.email}
                      >
                        {(member.displayName || member.email).charAt(0).toUpperCase()}
                      </div>
                    ))}
                    <button className="inline-block h-10 w-10 rounded-full ring-4 ring-white bg-[#F5F5F0] flex items-center justify-center text-[#141414]/40 hover:text-[#141414] transition-colors">
                      <UserPlus size={16} />
                    </button>
                  </div>
                </div>
              </div>
              <div className="bg-[#141414]/5 p-6 flex justify-between items-center">
                <button className="text-sm font-bold text-[#141414] hover:underline">Manage Members</button>
                <button className="text-sm font-bold text-[#141414] hover:underline">View Tasks</button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
