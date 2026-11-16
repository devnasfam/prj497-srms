/** Every action in shared/actions.ts mapped to its handler. A missing one does not compile. */
import type { ActionName } from '../shared/actions';
import { academic } from './handlers/academic';
import { accounts } from './handlers/accounts';
import { corrections } from './handlers/corrections';
import { offerings } from './handlers/offerings';
import { results } from './handlers/results';
import { settings } from './handlers/settings';
import { signups } from './handlers/signups';
import { students } from './handlers/students';
import type { Handlers } from './types';

export const HANDLERS: Handlers<ActionName> = { ...accounts, ...students, ...signups, ...academic, ...offerings, ...settings, ...results, ...corrections };
