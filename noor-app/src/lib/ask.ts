import { useSyncExternalStore } from 'react';

/*
 * Every question of the app (a permission, a download, "are you sure?") comes in the same popup, one at a
 * time. The pages only wait for the answer:  if (await ask({…}) === 'yes') …
 */

export type AskIcon = 'location' | 'reminders' | 'clock' | 'microphone' | 'download' | 'remove' | 'question';

export interface Question {
  icon: AskIcon;
  title: string;
  text: string;
  /** Short facts under the text */
  points?: string[];
  yes: string;
  /** A second way to go on */
  other?: string;
  /** Closing the popup means the same */
  no: string;
  /** Yes deletes something */
  danger?: boolean;
}

export type Answer = 'yes' | 'other' | 'no';

interface Waiting {
  id: number;
  question: Question;
  tell: (answer: Answer) => void;
}

let waiting: Waiting[] = [];
let lastId = 0;
const watchers = new Set<() => void>();
const changed = (next: Waiting[]) => {
  waiting = next;
  watchers.forEach(w => w());
};

export function ask(question: Question): Promise<Answer> {
  return new Promise(tell => changed([...waiting, { id: ++lastId, question, tell }]));
}

export function answer(id: number, value: Answer) {
  const asked = waiting.find(w => w.id === id);
  changed(waiting.filter(w => w !== asked));
  asked?.tell(value);
}

export const useQuestion = () =>
  useSyncExternalStore(
    tell => {
      watchers.add(tell);
      return () => watchers.delete(tell);
    },
    () => waiting[0] ?? null
  );
