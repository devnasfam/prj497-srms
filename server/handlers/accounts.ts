import type { Transaction } from 'firebase-admin/firestore';
import { ROLE_LABEL, type UserDoc } from '../../shared/models';
import { auth, db } from '../admin';
import { setupLink, withNewAuthUser } from '../authUsers';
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

export const accounts: Handlers<'users.create' | 'users.setStatus' | 'users.setRole' | 'users.setupLink' | 'profile.update'> = {
  'users.create': async (input, ctx) => {
    if (input.departmentId) await need('departments', input.departmentId, 'The department');
    const staffNo = await col('users').where('staffNo', '==', input.staffNo).limit(1).get();
    if (!staffNo.empty) throw conflict(`Staff number ${input.staffNo} is already in use.`);

    const uid = await withNewAuthUser(input.email, input.fullName, async (newUid) => {
      const user: UserDoc = {
        uid: newUid, fullName: input.fullName, email: input.email, role: input.role, status: 'active',
        studentId: null, staffNo: input.staffNo, departmentId: input.departmentId, phone: null, createdAt: ctx.now, updatedAt: ctx.now,
      };
      await ref('users', newUid).create(user);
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
      if (input.role !== 'admin') await assertAnAdminRemains(tx, user);
      tx.update(ref('users', input.uid), { role: input.role, updatedAt: ctx.now });
      return user;
    });
    return {
      data: {},
      audit: { targetType: 'user', targetId: input.uid, summary: `Changed ${before.fullName} from ${ROLE_LABEL[before.role]} to ${ROLE_LABEL[input.role]}.`, before: { role: before.role }, after: { role: input.role }, reason: input.reason },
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
