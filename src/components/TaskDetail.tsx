import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, serverTimestamp, runTransaction, orderBy, setDoc } from 'firebase/firestore';
import { Task, UserProfile, Comment, TimeLog, OperationType, Team } from '../types';
import { X, MessageSquare, Clock, Paperclip, Send, Trash2, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { handleFirestoreError } from '../lib/firestoreUtils';

interface TaskDetailProps {
  task: Task;
  userProfile: UserProfile;
  onClose: () => void;
  initialMode?: 'view' | 'edit';
}

export default function TaskDetail({ task, userProfile, onClose, initialMode = 'view' }: TaskDetailProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isLoggingTime, setIsLoggingTime] = useState(false);
  const [newLog, setNewLog] = useState({ duration: '', comment: '' });
  const [users, setUsers] = useState<Record<string, UserProfile>>({});
  const [teams, setTeams] = useState<Team[]>([]);
  const [isEditing, setIsEditing] = useState(initialMode === 'edit');
  const [editData, setEditData] = useState({
    title: task.title,
    description: task.description || '',
    status: task.status,
    assignedTo: task.assignedTo,
    teamId: task.teamId,
  });
  const [isAddingAttachment, setIsAddingAttachment] = useState(false);
  const [newAttachment, setNewAttachment] = useState({ name: '', url: '' });

  useEffect(() => {
    const q = query(
      collection(db, 'comments'),
      where('taskId', '==', task.id),
      orderBy('createdAt', 'asc')
    );
    const unsubComments = onSnapshot(q, (snap) => {
      setComments(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Comment)));
    });

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      const userMap: Record<string, UserProfile> = {};
      snap.docs.forEach(doc => {
        userMap[doc.id] = { uid: doc.id, ...doc.data() } as UserProfile;
      });
      setUsers(userMap);
    });

    const unsubTeams = onSnapshot(collection(db, 'teams'), (snap) => {
      setTeams(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Team)));
    });

    return () => {
      unsubComments();
      unsubUsers();
      unsubTeams();
    };
  }, [task.id]);

  const handleSaveEdit = async () => {
    try {
      await updateDoc(doc(db, 'tasks', task.id), editData);
      setIsEditing(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'tasks');
    }
  };

  const handleAddAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAttachment.name || !newAttachment.url) return;

    try {
      const attachment = {
        id: Math.random().toString(36).substr(2, 9),
        name: newAttachment.name,
        url: newAttachment.url,
        type: newAttachment.url.split('.').pop() || 'file',
        createdAt: new Date().toISOString(),
      };

      const updatedAttachments = [...(task.attachments || []), attachment];
      await updateDoc(doc(db, 'tasks', task.id), {
        attachments: updatedAttachments
      });

      setNewAttachment({ name: '', url: '' });
      setIsAddingAttachment(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'tasks');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      const commentRef = doc(collection(db, 'comments'));
      await setDoc(commentRef, {
        id: commentRef.id,
        taskId: task.id,
        userId: userProfile.uid,
        text: newComment,
        createdAt: serverTimestamp(),
      });
      setNewComment('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'comments');
    }
  };

  const handleLogTime = async (e: React.FormEvent) => {
    e.preventDefault();
    const duration = parseInt(newLog.duration);
    if (isNaN(duration) || duration <= 0) return;

    try {
      await runTransaction(db, async (transaction) => {
        const taskRef = doc(db, 'tasks', task.id);
        const taskDoc = await transaction.get(taskRef);
        if (!taskDoc.exists()) throw new Error("Task does not exist!");

        const currentTotal = taskDoc.data().totalTimeLogged || 0;
        const logRef = doc(collection(db, 'timeLogs'));
        
        transaction.set(logRef, {
          id: logRef.id,
          taskId: task.id,
          userId: userProfile.uid,
          duration: duration,
          comment: newLog.comment,
          createdAt: serverTimestamp(),
        });

        transaction.update(taskRef, {
          totalTimeLogged: currentTotal + duration,
          status: 'in-progress'
        });
      });

      setNewLog({ duration: '', comment: '' });
      setIsLoggingTime(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'timeLogs');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-[#141414]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="bg-white w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-8 border-b border-[#141414]/5 flex justify-between items-start">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              {isEditing ? (
                <select
                  value={editData.status}
                  onChange={e => setEditData({ ...editData, status: e.target.value as any })}
                  className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#141414]"
                >
                  <option value="pending">Pending</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              ) : (
                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                  task.status === 'completed' ? 'bg-green-100 text-green-700' : 
                  task.status === 'in-progress' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'
                }`}>
                  {task.status}
                </span>
              )}
              <span className="text-xs text-[#141414]/40 font-bold uppercase tracking-widest">
                Task ID: {task.id.slice(0, 8)}
              </span>
            </div>
            {isEditing ? (
              <input
                type="text"
                value={editData.title}
                onChange={e => setEditData({ ...editData, title: e.target.value })}
                className="text-3xl font-bold italic serif w-full bg-[#F5F5F0] rounded-xl px-4 py-2 border-none focus:ring-2 focus:ring-[#141414]"
              />
            ) : (
              <h2 className="text-3xl font-bold italic serif">{task.title}</h2>
            )}
          </div>
          <div className="flex items-center gap-2">
            {(userProfile.role === 'admin' || userProfile.role === 'super-user') && (
              <button
                onClick={() => isEditing ? handleSaveEdit() : setIsEditing(true)}
                className={`px-4 py-2 rounded-xl font-bold text-sm transition-all ${
                  isEditing ? 'bg-green-500 text-white hover:bg-green-600' : 'bg-[#141414] text-white hover:bg-[#141414]/90'
                }`}
              >
                {isEditing ? 'Save Changes' : 'Edit Task'}
              </button>
            )}
            <button onClick={onClose} className="p-2 hover:bg-[#141414]/5 rounded-full transition-colors">
              <X size={24} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Details & Comments */}
          <div className="lg:col-span-2 space-y-8">
            <section>
              <h3 className="text-xs font-bold text-[#141414]/40 uppercase tracking-widest mb-4">Description</h3>
              {isEditing ? (
                <textarea
                  value={editData.description}
                  onChange={e => setEditData({ ...editData, description: e.target.value })}
                  className="w-full p-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all h-32 resize-none"
                  placeholder="Provide details about the task..."
                />
              ) : (
                <p className="text-[#141414]/80 leading-relaxed whitespace-pre-wrap">
                  {task.description || 'No description provided.'}
                </p>
              )}
            </section>

            <section>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xs font-bold text-[#141414]/40 uppercase tracking-widest">Attachments</h3>
                <button 
                  onClick={() => setIsAddingAttachment(!isAddingAttachment)}
                  className="text-[10px] font-bold text-blue-500 uppercase tracking-widest hover:underline"
                >
                  + Add Attachment
                </button>
              </div>
              
              <AnimatePresence>
                {isAddingAttachment && (
                  <motion.form
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    onSubmit={handleAddAttachment}
                    className="mb-6 p-4 bg-[#F5F5F0] rounded-2xl space-y-4 overflow-hidden"
                  >
                    <div className="grid grid-cols-2 gap-4">
                      <input
                        type="text"
                        placeholder="File Name (e.g., Design.pdf)"
                        value={newAttachment.name}
                        onChange={e => setNewAttachment({ ...newAttachment, name: e.target.value })}
                        className="p-3 bg-white rounded-xl border-none text-sm focus:ring-2 focus:ring-[#141414]"
                        required
                      />
                      <input
                        type="url"
                        placeholder="URL (e.g., https://...)"
                        value={newAttachment.url}
                        onChange={e => setNewAttachment({ ...newAttachment, url: e.target.value })}
                        className="p-3 bg-white rounded-xl border-none text-sm focus:ring-2 focus:ring-[#141414]"
                        required
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button 
                        type="button" 
                        onClick={() => setIsAddingAttachment(false)}
                        className="px-4 py-2 text-xs font-bold text-[#141414]/40"
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit"
                        className="px-4 py-2 bg-[#141414] text-white rounded-lg text-xs font-bold"
                      >
                        Add
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              <div className="grid grid-cols-2 gap-4">
                {task.attachments && task.attachments.length > 0 ? (
                  task.attachments.map(att => (
                    <a 
                      key={att.id} 
                      href={att.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 bg-[#F5F5F0] rounded-2xl group hover:bg-[#141414]/5 transition-colors"
                    >
                      <Paperclip size={18} className="text-[#141414]/40" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold truncate">{att.name}</p>
                        <p className="text-[10px] text-[#141414]/40 uppercase">{att.type}</p>
                      </div>
                    </a>
                  ))
                ) : (
                  <p className="text-sm text-[#141414]/40 italic">No attachments.</p>
                )}
              </div>
            </section>

            <section className="space-y-6">
              <h3 className="text-xs font-bold text-[#141414]/40 uppercase tracking-widest flex items-center gap-2">
                <MessageSquare size={16} /> Comments ({comments.length})
              </h3>
              
              <div className="space-y-4 max-h-64 overflow-y-auto pr-2">
                {comments.map(comment => {
                  const author = users[comment.userId];
                  return (
                    <div key={comment.id} className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-[#141414] flex-shrink-0 flex items-center justify-center text-white text-[10px] font-bold">
                        {(author?.displayName || author?.email || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 bg-[#F5F5F0] p-4 rounded-2xl rounded-tl-none">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-bold">{author?.displayName || author?.email}</span>
                          <span className="text-[10px] text-[#141414]/40">{comment.createdAt?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <p className="text-sm text-[#141414]/80">{comment.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleAddComment} className="relative">
                <input
                  type="text"
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  placeholder="Write a comment..."
                  className="w-full p-4 pr-12 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#141414] transition-all"
                />
                <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#141414] hover:bg-[#141414]/5 rounded-xl transition-all">
                  <Send size={20} />
                </button>
              </form>
            </section>
          </div>

          {/* Right Column: Stats & Time Logging */}
          <div className="space-y-8">
            <section className="bg-[#F5F5F0] p-6 rounded-3xl space-y-6">
              <h3 className="text-xs font-bold text-[#141414]/40 uppercase tracking-widest">Task Stats</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-[#141414]/60">Total Time</span>
                  <span className="font-bold flex items-center gap-2">
                    <Clock size={16} className="text-orange-500" />
                    {Math.floor(task.totalTimeLogged / 60)}h {task.totalTimeLogged % 60}m
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-[#141414]/60">Assigned To</span>
                  {isEditing ? (
                    <select
                      value={editData.assignedTo}
                      onChange={e => setEditData({ ...editData, assignedTo: e.target.value })}
                      className="font-bold text-sm bg-white rounded-lg border-none p-1 focus:ring-2 focus:ring-[#141414]"
                    >
                      {Object.values(users)
                        .filter((u: UserProfile) => u.teamId === editData.teamId)
                        .map((u: UserProfile) => (
                          <option key={u.uid} value={u.uid}>{u.displayName || u.email}</option>
                        ))}
                    </select>
                  ) : (
                    <span className="font-bold text-sm">{users[task.assignedTo]?.displayName || 'Unknown'}</span>
                  )}
                </div>
                {isEditing && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-[#141414]/60">Team</span>
                    <select
                      value={editData.teamId}
                      onChange={e => setEditData({ ...editData, teamId: e.target.value, assignedTo: '' })}
                      className="font-bold text-sm bg-white rounded-lg border-none p-1 focus:ring-2 focus:ring-[#141414]"
                      disabled={userProfile.role === 'super-user'}
                    >
                      {teams.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-sm text-[#141414]/60">Created</span>
                  <span className="font-bold text-sm">{task.createdAt?.toDate().toLocaleDateString()}</span>
                </div>
              </div>

              <button
                onClick={() => setIsLoggingTime(!isLoggingTime)}
                className="w-full py-3 bg-orange-500 text-white rounded-2xl font-bold hover:bg-orange-600 transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2"
              >
                <Clock size={18} />
                <span>Log Time</span>
              </button>

              <AnimatePresence>
                {isLoggingTime && (
                  <motion.form
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    onSubmit={handleLogTime}
                    className="space-y-4 pt-4 border-t border-[#141414]/5 overflow-hidden"
                  >
                    <div>
                      <label className="block text-[10px] font-bold text-[#141414]/40 uppercase mb-1">Duration (min)</label>
                      <input
                        type="number"
                        value={newLog.duration}
                        onChange={e => setNewLog({ ...newLog, duration: e.target.value })}
                        placeholder="e.g., 60"
                        className="w-full p-3 bg-white rounded-xl border-none focus:ring-2 focus:ring-[#141414] text-sm"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#141414]/40 uppercase mb-1">Comment</label>
                      <textarea
                        value={newLog.comment}
                        onChange={e => setNewLog({ ...newLog, comment: e.target.value })}
                        placeholder="What did you do?"
                        className="w-full p-3 bg-white rounded-xl border-none focus:ring-2 focus:ring-[#141414] text-sm h-20 resize-none"
                      />
                    </div>
                    <button type="submit" className="w-full py-2 bg-[#141414] text-white rounded-xl font-bold text-sm">
                      Submit Log
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </section>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
