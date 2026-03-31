export type Role = 'admin' | 'super-user' | 'user';
export type TaskStatus = 'pending' | 'in-progress' | 'completed';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  role: Role;
  teamId?: string;
  createdAt: any; // Firestore Timestamp
}

export interface Team {
  id: string;
  name: string;
  superUserId: string;
  createdAt: any; // Firestore Timestamp
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  assignedTo: string;
  teamId: string;
  status: TaskStatus;
  totalTimeLogged: number; // in minutes
  createdAt: any; // Firestore Timestamp
  attachments?: Attachment[];
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  type: string;
  createdAt: any;
}

export interface Comment {
  id: string;
  taskId: string;
  userId: string;
  text: string;
  createdAt: any;
}

export interface TimeLog {
  id: string;
  taskId: string;
  userId: string;
  duration: number; // in minutes
  comment?: string;
  createdAt: any; // Firestore Timestamp
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}
