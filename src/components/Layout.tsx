import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { UserProfile } from '../types';
import { LogOut, LayoutDashboard, Users, CheckSquare, Clock, Menu, X, UserPlus } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';

interface LayoutProps {
  children: React.ReactNode;
  userProfile: UserProfile | null;
}

export default function Layout({ children, userProfile }: LayoutProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/');
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'super-user', 'user'] },
    { name: 'Teams', path: '/teams', icon: Users, roles: ['admin'] },
    { name: 'Users', path: '/users', icon: UserPlus, roles: ['admin', 'super-user'] },
    { name: 'Tasks', path: '/tasks', icon: CheckSquare, roles: ['admin', 'super-user', 'user'] },
    { name: 'Time Logs', path: '/logs', icon: Clock, roles: ['admin', 'super-user', 'user'] },
  ];

  const filteredNavItems = navItems.filter(item => 
    userProfile && item.roles.includes(userProfile.role)
  );

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#141414] font-sans">
      {/* Mobile Header */}
      <header className="lg:hidden bg-white border-b border-[#141414]/10 p-4 flex justify-between items-center sticky top-0 z-50">
        <h1 className="text-xl font-bold italic serif">Seven Hands</h1>
        <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-2">
          {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className={`
          fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#141414]/10 transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0
          ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'}
        `}>
          <div className="p-8">
            <h1 className="text-2xl font-bold italic serif mb-8">Seven Hands</h1>
            <nav className="space-y-2">
              {filteredNavItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMenuOpen(false)}
                  className={`
                    flex items-center gap-3 p-3 rounded-xl transition-all
                    ${location.pathname === item.path 
                      ? 'bg-[#141414] text-white shadow-lg' 
                      : 'hover:bg-[#141414]/5 text-[#141414]/60 hover:text-[#141414]'}
                  `}
                >
                  <item.icon size={20} />
                  <span className="font-medium">{item.name}</span>
                </Link>
              ))}
            </nav>
          </div>

          <div className="absolute bottom-0 left-0 right-0 p-8 border-t border-[#141414]/10">
            {userProfile && (
              <div className="mb-4">
                <p className="text-xs uppercase tracking-widest text-[#141414]/40 font-bold mb-1">Signed in as</p>
                <p className="font-medium truncate">{userProfile.displayName || userProfile.email}</p>
                <p className="text-xs text-[#141414]/60 capitalize">{userProfile.role.replace('-', ' ')}</p>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 p-3 w-full text-red-500 hover:bg-red-50 rounded-xl transition-all"
            >
              <LogOut size={20} />
              <span className="font-medium">Logout</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-8 min-h-screen overflow-x-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Overlay */}
      {isMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setIsMenuOpen(false)}
        />
      )}
    </div>
  );
}
