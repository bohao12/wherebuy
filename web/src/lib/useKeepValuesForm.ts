'use client';

import { startTransition, useActionState, type FormEvent } from 'react';
import type { FormState } from '@/app/actions';

/**
 * Like useActionState, but submits through onSubmit so React doesn't clear what the user typed
 * when the server sends back an error. (Successful posts redirect away anyway.)
 */
export function useKeepValuesForm(run: (prev: FormState, form: FormData) => Promise<FormState>) {
  const [state, action, pending] = useActionState<FormState, FormData>(run, {});
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(() => action(form));
  };
  // Use with <form method="post" onSubmit={onSubmit}>. (Passing `action` too would bring back the reset.)
  return { state, pending, onSubmit };
}
