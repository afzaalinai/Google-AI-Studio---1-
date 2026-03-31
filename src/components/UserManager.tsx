import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, setDoc, doc, serverTimestamp, getDocs } from 'firebase/firestore';
import { UserProfile, Team, Role } from '../types';
import { UserPlus, Mail, Shield, Users as UsersIcon, Trash2, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface UserManagerProps {
  currentUserProfile: UserProfile;
}

export default function UserManager({ currentUserProfile }: UserManagerProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newUser, setNewUser] = useState({
    email: '',
    displayName: '',
    role: 'user' as Role,
    teamId: '',
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubTeams = onSnapshot(collection(db, 'teams'), (snap) => {
      setTeams(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Team)));
    });

    const usersQuery = currentUserProfile.role === 'admin'
      ? collection(db, 'users')
      : query(collection(db, 'users'), where('teamId', '==', currentUserProfile.teamId));

    const unsubUsers = onSnapshot(usersQuery, (snap) => {
      setUsers(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
      setIsLoading(false);
    });

    return () => {
      unsubTeams();
      unsubUsers();
    };
  }, [currentUserProfile]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.email) return;

    try {
      // In a real app, we'd use Firebase Admin SDK to create the user account.
      // For this demo, we'll "pre-register" the user profile so when they log in with Google,
      // their role and team are already assigned.
      
      // Check if user already exists
      const existingUserQuery = query(collection(db, 'users'), where('email', '==', newUser.email));
      const existingUserSnap = await getDocs(existingUserQuery);
      
      if (!existingUserSnap.empty) {
        alert('A user with this email already exists.');
        return;
      }

      // We use a placeholder UID or just let the first login handle it.
      // Better approach for this environment: Create the doc with email as ID or a random ID
      // and update it when the user actually signs in.
      const userRef = doc(collection(db, 'users'));
      await setDoc(userRef, {
        uid: userRef.id,
        email: newUser.email,
        displayName: newUser.displayName,
        role: newUser.role,
        teamId: currentUserProfile.role === 'super-user' ? currentUserProfile.teamId : '',
        createdAt: serverTimestamp(),
      });

      setNewUser({ email: '', displayName: '', role: 'user', teamId: '' });
      setIsAddingUser(false);
    } catch (err) {
      console.error('Error adding user:', err);
    }
  };

  const filteredUsers = users.filter(u => 
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (u.displayName?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (isLoading) return <div className="flex justify-center p-12"><div className="w-12 h-12 border-4 border-[#141414]/10 border-t-[#141414] rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-8">
      <header className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold italic serif">User Management</h2>
          <p className="text-[#141414]/60">Manage consultancy members and their access levels.</p>
        </div>
        <button
          onClick={() => setIsAddingUser(true)}
          className="flex items-center gap-2 px-6 py-3 bg-[#141414] text-white rounded-2xl font-bold hover:bg-[#141414]/90 transition-all shadow-lg active:scale-95"
        >
          <UserPlus size={20} />
          <span>Add User</span>
        </button>
      </header>

      <AnimatePresence>
        {isAddingUser && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white p-8 rounded-3xl border border-[#141414]/5 shadow-xl"
          >
            <form onSubmit={handleAddUser} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Email Address</label>
                  <input
                    type="email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    placeholder="consultant@sevenhands.com"
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Full Name</label>
                  <input
                    type="text"
                    value={newUser.displayName}
                    onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })}
                    placeholder="John Doe"
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141414]/40 uppercase tracking-widest mb-2">Role</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value as Role })}
                    className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                    required
                  >
                    <option value="user">Consultant (User)</option>
                    <option value="super-user">Team Lead (Super User)</option>
                    {currentUserProfile.role === 'admin' && <option value="admin">Administrator</option>}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-4">
                <button
                  type="button"
                  onClick={() => setIsAddingUser(false)}
                  className="px-6 py-3 text-[#141414]/60 font-bold hover:text-[#141414] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-8 py-3 bg-[#141414] text-white rounded-2xl font-bold hover:bg-[#141414]/90 transition-all shadow-lg active:scale-95"
                >
                  Add User
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white rounded-3xl border border-[#141414]/5 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#141414]/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#141414]/40" size={18} />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-[#141414] transition-all text-sm"
            />
          </div>
          <div className="flex items-center gap-2 text-sm text-[#141414]/40 font-bold uppercase tracking-widest">
            <UsersIcon size={16} />
            <span>{filteredUsers.length} Users Found</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#141414]/5 text-[#141414]/40 text-xs font-bold uppercase tracking-widest">
                <th className="p-6">User</th>
                <th className="p-6">Role</th>
                <th className="p-6">Team</th>
                <th className="p-6">Status</th>
                <th className="p-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141414]/5">
              {filteredUsers.map((user) => {
                const team = teams.find(t => t.id === user.teamId);
                return (
                  <tr key={user.uid} className="hover:bg-[#141414]/5 transition-colors group">
                    <td className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-[#141414] flex items-center justify-center text-white font-bold">
                          {(user.displayName || user.email).charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold">{user.displayName || 'Pending Sign-in'}</p>
                          <p className="text-sm text-[#141414]/60">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-6">
                      <div className="flex items-center gap-2">
                        <Shield size={16} className={user.role === 'admin' ? 'text-red-500' : user.role === 'super-user' ? 'text-blue-500' : 'text-green-500'} />
                        <span className="text-sm font-medium capitalize">{user.role.replace('-', ' ')}</span>
                      </div>
                    </td>
                    <td className="p-6">
                      <p className="text-sm font-medium">{team?.name || 'Unassigned'}</p>
                    </td>
                    <td className="p-6">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${user.uid.startsWith('placeholder') ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}`}>
                        {user.uid.startsWith('placeholder') ? 'Invited' : 'Active'}
                      </span>
                    </td>
                    <td className="p-6">
                      <button className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors opacity-0 group-hover:opacity-100">
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
