import type { Transaction } from 'firebase-admin/firestore';
import { ROLE_LABEL, type UserDoc } from '../../shared/models';
import { auth, db } from '../admin';
import { setupLink, withNewAuthUser } from '../authUsers';
import { staffUser } from '../build';
import { conflict, forbidden } from '../errors';
import { col, need, ref } from '../store';
import type { Ctx, Handlers } from '../types';

/** Refuses a change that would leave no active administrator. Reads inside the transaction. */
async function assertAnAdminRemains(tx: Transaction, leaving: UserDoc): Promise<void> {
  if (leaving.role !== 'admin' || leaving.status !== 'active') return;
  const admins = await tx.get(col('users').where('role', '==', 'admin').where('status', '==', 'active'));
  if (!admins.docs.some((doc) => doc.id !== leaving.uid)) throw conflict('The last active administrator cannot be removed.');
}

function assertNotSelf(uid: string, ctx: Ctx): void {
  if (uid === ctx.actor.uid) throw forbidden('You cannot suspend, deactivate or change the role of your own account.');
}

const OWNER_ONLY = 'Only the master administrator can add, remove, suspend or reactivate administrators.';
const OWNER_PROTECTED = 'The master administrator cannot be suspended, deactivated or given another role. Transfer the master role first.';

/** The actor is re-read inside the transaction: a transfer of the master role takes effect at once. */
async function assertOwner(tx: Transaction, ctx: Ctx, message = OWNER_ONLY): Promise<UserDoc> {
  const actor = await need('users', ctx.actor.uid, 'Your account', tx);
  if (actor.owner !== true || actor.role !== 'admin' || actor.status !== 'active') throw forbidden(message);
  return actor;
}

export const accounts: Handlers<'users.create' | 'users.setStatus' | 'users.setRole' | 'users.transferOwnership' | 'users.setupLink' | 'profile.update'> = {
  'users.create': async (input, ctx) => {
    if (input.role === 'admin') await db().runTransaction((tx) => assertOwner(tx, ctx));
    if (input.departmentId) await need('departments', input.departmentId, 'The department');
    const staffNo = await col('users').where('staffNo', '==', input.staffNo).limit(1).get();
    if (!staffNo.empty) throw conflict(`Staff number ${input.staffNo} is already in use.`);

    const uid = await withNewAuthUser(input.email, input.fullName, async (newUid) => {
      await ref('users', newUid).create(staffUser(input, newUid, ctx.now));
      return newUid;
    });
    return {
      data: { uid, setupLink: await setupLink(input.email) },
      audit: { targetType: 'user', targetId: uid, summary: `Created the ${ROLE_LABEL[input.role]} account for ${input.fullName}.`, after: { role: input.role, staffNo: input.staffNo } },
    };
  },

  'users.setStatus': async (input, ctx) => {
    if (input.status !== 'active') assertNotSelf(input.uid, ctx);
    const before = await db().runTransaction(async (tx) => {
      const user = await need('users', input.uid, 'The account', tx);
      if (user.owner === true && input.status !== 'active') throw forbidden(OWNER_PROTECTED);
      if (user.role === 'admin') await assertOwner(tx, ctx);
      if (input.status !== 'active') await assertAnAdminRemains(tx, user);
      tx.update(ref('users', input.uid), { status: input.status, updatedAt: ctx.now });
      return user;
    });
    // Firestore is the authority and is already updated; Auth follows so existing sessions end too.
    await auth().updateUser(input.uid, { disabled: input.status !== 'active' });
    if (input.status !== 'active') await auth().revokeRefreshTokens(input.uid);
    return {
      data: {},
      audit: { targetType: 'user', targetId: input.uid, summary: `Set the account of ${before.fullName} to ${input.status}.`, before: { status: before.status }, after: { status: input.status }, reason: input.reason },
    };
  },

  'users.setRole': async (input, ctx) => {
    assertNotSelf(input.uid, ctx);
    const before = await db().runTransaction(async (tx) => {
      const user = await need('users', input.uid, 'The account', tx);
      if (user.role === 'student') throw conflict('A student account cannot be given a staff role.');
      if (user.owner === true) throw forbidden(OWNER_PROTECTED);
      if (user.role === 'admin' || input.role === 'admin') await assertOwner(tx, ctx);
      if (input.role !== 'admin') await assertAnAdminRemains(tx, user);
      tx.update(ref('users', input.uid), { role: input.role, updatedAt: ctx.now });
      return user;
    });
    return {
      data: {},
      audit: { targetType: 'user', targetId: input.uid, summary: `Changed ${before.fullName} from ${ROLE_LABEL[before.role]} to ${ROLE_LABEL[input.role]}.`, before: { role: before.role }, after: { role: input.role }, reason: input.reason },
    };
  },

  'users.transferOwnership': async (input, ctx) => {
    if (input.uid === ctx.actor.uid) throw conflict('You already hold the master role.');
    const target = await db().runTransaction(async (tx) => {
      await assertOwner(tx, ctx, 'Only the master administrator can transfer the master role.');
      const user = await need('users', input.uid, 'The account', tx);
      if (user.role !== 'admin' || user.status !== 'active') throw conflict('The master role can only go to an active administrator.');
      tx.update(ref('users', ctx.actor.uid), { owner: false, updatedAt: ctx.now });
      tx.update(ref('users', input.uid), { owner: true, updatedAt: ctx.now });
      return user;
    });
    return {
      data: {},
      audit: {
        targetType: 'user', targetId: input.uid, reason: input.reason, before: { owner: ctx.actor.uid }, after: { owner: input.uid },
        summary: `Transferred the master administrator role from ${ctx.actor.fullName} to ${target.fullName}.`,
      },
    };
  },

  'users.setupLink': async (input) => {
    const user = await need('users', input.uid, 'The account');
    if (user.status !== 'active') throw conflict(`This account is ${user.status}. Reactivate it first.`);
    return {
      data: { setupLink: await setupLink(user.email) },
      audit: { targetType: 'user', targetId: user.uid, summary: `Issued a set-password link for ${user.fullName}.` },
    };
  },

  'profile.update': async (input, ctx) => {
    const phone = input.phone || null;
    await ref('users', ctx.actor.uid).update({ phone, updatedAt: ctx.now });
    return { data: {}, audit: { targetType: 'user', targetId: ctx.actor.uid, summary: 'Updated own phone number.', before: { phone: ctx.actor.phone }, after: { phone } } };
  },
};
