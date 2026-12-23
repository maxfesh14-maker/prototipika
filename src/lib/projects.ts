import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { EngineType, LayoutType } from './site-engine';

export interface ProjectRecord {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  engine: EngineType;
  layout: LayoutType;
  slug: string;
  html: string;
  screensCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProjectWriteInput {
  title: string;
  prompt: string;
  engine: EngineType;
  layout: LayoutType;
  slug: string;
  html: string;
  screensCount: number;
}

const PROJECTS_COLLECTION = 'projects';

function sanitizeProjectInput(input: ProjectWriteInput): ProjectWriteInput {
  const title = input.title.trim().slice(0, 120) || 'Новый проект';
  const prompt = input.prompt.trim().slice(0, 2000) || 'Описание проекта';
  const slug = input.slug.trim().slice(0, 80) || 'project.site';
  const html = input.html.slice(0, 200000) || '<!doctype html><html lang="ru"><body></body></html>';
  const screensCount = Math.max(1, Math.min(50, Math.round(input.screensCount || 1)));
  return {
    title,
    prompt,
    engine:
      input.engine === 'yandexgpt' || input.engine === 'ai'
        ? input.engine
        : 'engine',
    layout: ['landing', 'dashboard', 'app', 'shop'].includes(input.layout)
      ? input.layout
      : 'landing',
    slug,
    html,
    screensCount,
  };
}

export function subscribeUserProjects(
  uid: string,
  onData: (projects: ProjectRecord[]) => void,
  onError: (err: Error) => void,
) {
  const q = query(
    collection(db, PROJECTS_COLLECTION),
    where('ownerId', '==', uid),
    limit(50),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const records: ProjectRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(data.ownerId ?? ''),
          title: String(data.title ?? 'Без названия'),
          prompt: String(data.prompt ?? ''),
          engine:
            data.engine === 'yandexgpt' || data.engine === 'ai'
              ? (data.engine as EngineType)
              : 'engine',
          layout: ['landing', 'dashboard', 'app', 'shop'].includes(data.layout)
            ? (data.layout as LayoutType)
            : 'landing',
          slug: String(data.slug ?? 'project.site'),
          html: String(data.html ?? ''),
          screensCount: Number(data.screensCount ?? 1),
          createdAt: (data.createdAt as Timestamp | null | undefined) ?? null,
          updatedAt: (data.updatedAt as Timestamp | null | undefined) ?? null,
        };
      });
      records.sort((a, b) => {
        const ta = a.updatedAt?.toMillis?.() ?? 0;
        const tb = b.updatedAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PROJECTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createProjectRecord(
  uid: string,
  input: ProjectWriteInput,
): Promise<string> {
  const clean = sanitizeProjectInput(input);
  try {
    const ref = await addDoc(collection(db, PROJECTS_COLLECTION), {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, PROJECTS_COLLECTION);
  }
}

export async function updateProjectRecord(
  projectId: string,
  input: ProjectWriteInput,
): Promise<void> {
  const clean = sanitizeProjectInput(input);
  const path = `${PROJECTS_COLLECTION}/${projectId}`;
  try {
    await updateDoc(doc(db, PROJECTS_COLLECTION, projectId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameProjectRecord(
  projectId: string,
  title: string,
): Promise<void> {
  const cleanTitle = title.trim().slice(0, 120) || 'Новый проект';
  const path = `${PROJECTS_COLLECTION}/${projectId}`;
  try {
    await updateDoc(doc(db, PROJECTS_COLLECTION, projectId), {
      title: cleanTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectRecord(projectId: string): Promise<void> {
  const path = `${PROJECTS_COLLECTION}/${projectId}`;
  try {
    await deleteDoc(doc(db, PROJECTS_COLLECTION, projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface ChatMessageRecord {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  engine: EngineType;
  didUpdateSite: boolean;
  createdAt?: Timestamp | null;
}

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
  engine: EngineType;
  didUpdateSite: boolean;
}

function messagesCollectionPath(projectId: string) {
  return `${PROJECTS_COLLECTION}/${projectId}/messages`;
}

export async function loadProjectMessages(
  projectId: string,
  uid: string,
): Promise<ChatMessageRecord[]> {
  const colPath = messagesCollectionPath(projectId);
  try {
    const { getDocs } = await import('firebase/firestore');
    const q = query(
      collection(db, PROJECTS_COLLECTION, projectId, 'messages'),
      where('ownerId', '==', uid),
      limit(60),
    );
    const snap = await getDocs(q);
    const items: ChatMessageRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? ''),
        role: data.role === 'assistant' ? 'assistant' : 'user',
        content: String(data.content ?? ''),
        engine:
          data.engine === 'yandexgpt' || data.engine === 'ai'
            ? (data.engine as EngineType)
            : 'engine',
        didUpdateSite: Boolean(data.didUpdateSite),
        createdAt: (data.createdAt as Timestamp | null | undefined) ?? null,
      };
    });
    items.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return ta - tb;
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function appendProjectMessage(
  projectId: string,
  uid: string,
  input: ChatMessageInput,
): Promise<string> {
  const colPath = messagesCollectionPath(projectId);
  const content = input.content.trim().slice(0, 4000) || '…';
  const engine: EngineType =
    input.engine === 'yandexgpt' || input.engine === 'ai' ? input.engine : 'engine';
  try {
    const ref = await addDoc(
      collection(db, PROJECTS_COLLECTION, projectId, 'messages'),
      {
        ownerId: uid,
        role: input.role === 'assistant' ? 'assistant' : 'user',
        content,
        engine,
        didUpdateSite: Boolean(input.didUpdateSite),
        createdAt: serverTimestamp(),
      },
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}
