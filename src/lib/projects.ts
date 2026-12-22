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
    engine: input.engine === 'yandexgpt' ? 'yandexgpt' : 'engine',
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
          engine: data.engine === 'yandexgpt' ? 'yandexgpt' : 'engine',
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
