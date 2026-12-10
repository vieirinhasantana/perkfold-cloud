import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	changeUserPassword,
	getUserById,
	hasPassword,
	listLinkedProviders,
	listUserSessions,
	revokeOtherSessions,
	revokeSession,
	updateUserName
} from '#lib/server/db.ts';
import { SESSION_COOKIE_NAME } from '#lib/server/env.ts';
import { validateName, validatePassword } from '#lib/domain/validation.ts';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const current = locals.user!;
	const token = cookies.get(SESSION_COOKIE_NAME) ?? '';
	const profile = getUserById(current.id) ?? current;
	return {
		profile,
		hasPassword: hasPassword(current.id),
		sessions: listUserSessions(current.id, token),
		linkedProviders: listLinkedProviders(current.id)
	};
};

export const actions: Actions = {
	updateProfile: async ({ locals, request }) => {
		const form = await request.formData();
		const name = String(form.get('name') || '');
		const error = validateName(name);
		if (error) return fail(400, { profileErrors: { name: error } });
		updateUserName(locals.user!.id, name);
		return { profileSaved: true };
	},

	changePassword: async ({ locals, request }) => {
		const form = await request.formData();
		const currentPassword = String(form.get('currentPassword') || '');
		const newPassword = String(form.get('newPassword') || '');
		const confirmPassword = String(form.get('confirmPassword') || '');

		const passwordErrors: Record<string, string> = {};
		const passwordError = validatePassword(newPassword);
		if (passwordError) passwordErrors.newPassword = passwordError;
		if (newPassword !== confirmPassword) {
			passwordErrors.confirmPassword = 'Passwords do not match.';
		}
		if (Object.keys(passwordErrors).length > 0) {
			return fail(400, { passwordErrors });
		}

		const result = changeUserPassword(locals.user!.id, currentPassword, newPassword);
		if (!result.ok) {
			return fail(400, { passwordErrors: { currentPassword: result.error } });
		}
		return { passwordSaved: true };
	},

	revokeSession: async ({ locals, request }) => {
		const form = await request.formData();
		const sessionId = String(form.get('sessionId') || '');
		if (!sessionId) return fail(400, { sessionError: 'Missing session id.' });
		revokeSession(locals.user!.id, sessionId);
		return { sessionRevoked: true };
	},

	revokeOthers: async ({ locals, cookies }) => {
		const token = cookies.get(SESSION_COOKIE_NAME) ?? '';
		const count = revokeOtherSessions(locals.user!.id, token);
		return { othersRevoked: count };
	}
};
