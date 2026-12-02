import { fail, redirect } from '@sveltejs/kit';
import { hashPassword } from 'better-auth/crypto';
import { and, count, desc, eq, ilike, ne, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

import { db } from '$lib/server/db';
import { account, user, session, sbu, departement, level} from '$lib/server/db/schema';
import { requireRole, roles, type Role } from '$lib/server/roles';

import { passwordHelp, validPassword } from '$lib/password-policy';

import { parseIdInput } from './user-ids';
import { resolveNextVoidStatus } from './user-status';
import type { Actions, PageServerLoad } from './$types';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const usernamePattern = /^[a-z0-9._-]{3,64}$/;
const pageSize = 10;

const allStatus = ['active', 'inactive'] as const;
type AccountStatusFilter = (typeof allStatus)[number];

function validStatus(value: string): value is AccountStatusFilter {
	return allStatus.includes(value as AccountStatusFilter);
}

function value(form: FormData, field: string) {
	const input = form.get(field);
	return typeof input === 'string' ? input.trim() : '';
}

function validRole(role: string): role is Role {
	return roles.includes(role as Role);
}

function canAssignRole(actor: Role, role: Role) {
	return actor === 'superadmin' || role !== 'superadmin';
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const access = await requireRole(locals, ['admin', 'superadmin']);
	const search = url.searchParams.get('q')?.trim() ?? '';
	const requestedRole = url.searchParams.get('role') ?? '';
	const roleFilter = validRole(requestedRole) ? requestedRole : null;
	const requestedStatus = url.searchParams.get('status') ?? '';
	const statusFilter = validStatus(requestedStatus) ? requestedStatus : null;
	const requestedDept = url.searchParams.get('dept') ?? '';
	const deptFilter = parseIdInput(requestedDept);
	const requestedSbu = url.searchParams.get('sbu') ?? '';
	const sbuFilter = parseIdInput(requestedSbu);
	const requestedPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const searchFilter = search
		? or(
				ilike(user.name, `%${search}%`),
				ilike(user.username, `%${search}%`),
				ilike(user.email, `%${search}%`),
				ilike(user.nik, `%${search}%`)
			)
		: undefined;
	const filter = and(
		searchFilter,
		roleFilter ? eq(user.role, roleFilter) : undefined,
		statusFilter ? eq(user.accountStatus, statusFilter) : undefined,
		deptFilter !== null ? eq(user.idDepartement, deptFilter) : undefined,
		sbuFilter !== null ? eq(user.idSbu, sbuFilter) : undefined,
		access.role === 'admin' ? ne(user.role, 'superadmin') : undefined
	);
	const [{ total }] = await db.select({ total: count() }).from(user).where(filter);
	const totalPages = Math.max(1, Math.ceil(total / pageSize));
	const page = Math.min(
		Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1),
		totalPages
	);
	const users = await db
		.select({
			id: user.id,
			nik: user.nik,
			name: user.name,
			sbuId: user.idSbu,
			sbu: sbu.namaSbu,
			departmentId: user.idDepartement,
			department: departement.namaDepartement,
			levelId: user.idLevel,
			level: level.namaLevel,
			username: user.username,
			email: user.email,
			role: user.role,
			inputDate: user.inputDate,
			createdAt: user.createdAt,
			accountStatus: user.accountStatus,
			voidStatus: user.voidStatus
		})
		.from(user)
		.leftJoin(sbu, eq(user.idSbu, sbu.id))
		.leftJoin(departement, eq(user.idDepartement, departement.id))
		.leftJoin(level, eq(user.idLevel, level.id))
		.where(filter)
		.orderBy(desc(user.inputDate))
		.limit(pageSize)
		.offset((page - 1) * pageSize);

	const sbus = await db.select({ id: sbu.id, namaSbu: sbu.namaSbu }).from(sbu).where(eq(sbu.voidStatus, 0)).orderBy(sbu.namaSbu);
	const departments = await db
		.select({ id: departement.id, namaDepartement: departement.namaDepartement })
		.from(departement)
		.where(eq(departement.voidStatus, 0))
		.orderBy(departement.namaDepartement);
	// departemen yang mempunyai paling sedikit satu user
	const userDepartments = await db 
		.select({ id: departement.id, namaDepartement: departement.namaDepartement, userCount: count(user.id) })
		.from(departement)
		.innerJoin(user, eq(user.idDepartement, departement.id))
		.where(eq(departement.voidStatus, 0))
		.groupBy(departement.id, departement.namaDepartement)
		.orderBy(departement.namaDepartement);
	// sbu yang mempunyai paling sedikit satu user
	const userSbus = await db
		.select({ id: sbu.id, namaSbu: sbu.namaSbu, userCount: count(user.id) })
		.from(sbu)
		.innerJoin(user, eq(user.idSbu, sbu.id))
		.where(eq(sbu.voidStatus, 0))
		.groupBy(sbu.id, sbu.namaSbu)
		.orderBy(sbu.namaSbu);
	const levels = await db
		.select({ id: level.id, namaLevel: level.namaLevel })
		.from(level)
		.where(eq(level.voidStatus, 0))
		.orderBy(level.namaLevel);

	return {
		...access,
		users,
		sbus,
		departments,
		userDepartments,
		userSbus,
		levels,
		search,
		roleFilter,
		statusFilter,
		deptFilter,
		sbuFilter,
		allStatus,
		allRoles: roles,
		assignableRoles:
			access.role === 'superadmin' ? roles : roles.filter((role) => role !== 'superadmin'),
		pagination: { page, pageSize, total, totalPages }
	};
};

export const actions: Actions = {
	create: async ({ request, locals, url }) => {
		const access = await requireRole(locals, ['admin', 'superadmin']);
		const form = await request.formData();
		const nik = value(form, 'nik');
		const name = value(form, 'name');
		const sbuId = parseIdInput(value(form, 'sbuId'));
		const departementId = parseIdInput(value(form, 'departementId'));
		const levelId = parseIdInput(value(form, 'levelId'));
		const username = value(form, 'username').toLowerCase();
		const email = value(form, 'email').toLowerCase();
		const password = String(form.get('password') ?? '');
		if (!validPassword(password)) return fail(400, { error: passwordHelp });
		const role = value(form, 'role');

		if (
			!nik ||
			!name ||
			sbuId === null ||
			departementId === null ||
			levelId === null ||
			!usernamePattern.test(username) ||
			!emailPattern.test(email) ||
			password.length < 8 ||
			!validRole(role) ||
			!canAssignRole(access.role, role)
		) {
			return fail(400, {
				error:
					'Isi nik, nama, sbu, departement, level, username valid, email valid, password minimal 8 karakter, dan role dengan benar.'
			});
		}

		const [existing] = await db
			.select({ id: user.id })
			.from(user)
			.where(eq(user.email, email))
			.limit(1);
		if (existing) return fail(409, { error: 'Email tersebut sudah terdaftar.' });
		const [existingUsername] = await db
			.select({ id: user.id })
			.from(user)
			.where(eq(user.username, username))
			.limit(1);
		if (existingUsername) return fail(409, { error: 'Username tersebut sudah digunakan.' });

		const userId = randomUUID();
		const legacyId = await db.select({ maxId: sql`MAX(${user.legacyId})` }).from(user).then(([row]) => row.maxId + 1);
		const passwordHash = await hashPassword(password);
		try {
			await db.transaction(async (tx) => {
				await tx.insert(user).values({
					id: userId,
					legacyId: legacyId,
					nik:nik,
					name: name,
					idSbu: sbuId,
					idDepartement: departementId,
					idLevel: levelId,
					username:username,
					email: email,
					role: role,
					inputByUserid: locals.legacyUserId ?? 0,
					inputDate: new Date(),
					voidStatus: 0,
					createdAt: new Date(),
					updatedAt: new Date()
				});
				await tx.insert(account).values({
					id: randomUUID(),
					accountId: userId,
					providerId: 'credential',
					userId,
					password: passwordHash,
					createdAt: new Date(),
					updatedAt: new Date()
				});
			});
		} catch (cause) {
			console.error('Gagal menambahkan pengguna', cause);
			return fail(500, { error: 'Pengguna gagal ditambahkan. Silakan coba kembali.' });
		}

		redirect(303, `${url.pathname}${url.search}`);
	},

	update: async ({ request, locals, url }) => {
		const access = await requireRole(locals, ['admin', 'superadmin']);
		const form = await request.formData();
		const userId = value(form, 'userId');
		const nik = value(form, 'nik');
		const name = value(form, 'name');
		const sbuId = parseIdInput(value(form, 'sbuId'));
		const departementId = parseIdInput(value(form, 'departementId'));
		const levelId = parseIdInput(value(form, 'levelId'));
		const username = value(form, 'username').toLowerCase();
		const role = value(form, 'role');

		if (
			!userId ||
			!nik ||
			!name ||
			sbuId === null ||
			departementId === null ||
			levelId === null ||
			!usernamePattern.test(username) ||
			!validRole(role) ||
			!canAssignRole(access.role, role)
		)
			return fail(400, { error: 'Data pengguna tidak valid.' });
		if (userId === access.userId && role !== access.role) {
			return fail(400, { error: 'Role akun sendiri tidak dapat diubah dari halaman ini.' });
		}
		const [target] = await db
			.select({ role: user.role })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'Pengguna tidak ditemukan.' });
		if (access.role === 'admin' && target.role === 'superadmin')
			return fail(403, { error: 'Admin tidak dapat mengubah akun superadmin.' });

		const [existingUsername] = await db
			.select({ id: user.id })
			.from(user)
			.where(eq(user.username, username))
			.limit(1);
		if (existingUsername && existingUsername.id !== userId)
			return fail(409, { error: 'Username tersebut sudah digunakan.' });

		try {
			await db.transaction(async (tx) => {
				await tx
					.update(user)
					.set({
						nik,
						name,
						idSbu: sbuId,
						idDepartement: departementId,
						idLevel: levelId,
						username,
						role,
						updatedAt: new Date(),
						editByUserid: locals.legacyUserId ?? 0,
						editDate: new Date()
					})
					.where(eq(user.id, userId));
			});
		} catch (cause) {
			console.error('Gagal memperbarui pengguna', cause);
			return fail(500, { error: 'Pengguna gagal diperbarui. Silakan coba kembali.' });
		}
		redirect(303, `${url.pathname}${url.search}`);
	},

	resetPassword: async ({ request, locals }) => {
		const access = await requireRole(locals, ['admin', 'superadmin']);
		const form = await request.formData();
		const userId = value(form, 'userId');
		const password = String(form.get('password') ?? '');

		if (!userId) return fail(400, { error: 'Pengguna tidak ditemukan.' });
		if (userId === access.userId)
			return fail(400, { error: 'Ganti password akun sendiri melalui halaman Profil.' });
		if (!validPassword(password)) return fail(400, { error: passwordHelp });

		const [target] = await db
			.select({ role: user.role, name: user.name })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'Pengguna tidak ditemukan.' });
		if (access.role === 'admin' && target.role === 'superadmin')
			return fail(403, { error: 'Admin tidak dapat mereset password akun superadmin.' });

		const passwordHash = await hashPassword(password);
		try {
			await db.transaction(async (tx) => {
				const [credential] = await tx
					.select({ id: account.id })
					.from(account)
					.where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
					.limit(1);
				if (credential) {
					await tx
						.update(account)
						.set({ password: passwordHash, updatedAt: new Date() })
						.where(eq(account.id, credential.id));
				} else {
					await tx.insert(account).values({
						id: randomUUID(),
						accountId: userId,
						providerId: 'credential',
						userId,
						password: passwordHash,
						createdAt: new Date(),
						updatedAt: new Date()
					});
				}
				// Password dari admin bersifat sementara: pengguna wajib menggantinya saat login berikutnya.
				await tx
					.update(user)
					.set({
						passwordChangedAt: null,
						editByUserid: locals.legacyUserId ?? 0,
						editDate: new Date(),
						updatedAt: new Date()
					})
					.where(eq(user.id, userId));
				await tx.delete(session).where(eq(session.userId, userId));
			});
		} catch (cause) {
			console.error('Gagal mereset password pengguna', cause);
			return fail(500, { error: 'Password gagal direset. Silakan coba kembali.' });
		}
		return {
			success: `Password ${target.name} berhasil direset. Pengguna wajib mengganti password saat login berikutnya.`
		};
	},

	toggleStatus: async ({ request, locals, url }) => {
		const access = await requireRole(locals, ['admin', 'superadmin']);
		const form = await request.formData();
		const userId = value(form, 'userId');
		const currentVoidStatus = value(form, 'status');

		if (!userId) return fail(400, { error: 'Pengguna tidak ditemukan.' });
		if (!['0', '1'].includes(currentVoidStatus)) return fail(400, { error: 'Status pengguna tidak valid.' });
		if (userId === access.userId)
			return fail(400, { error: 'Akun sendiri tidak dapat diubah statusnya.' });

		const [target] = await db
			.select({ role: user.role, voidStatus: user.voidStatus })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'Pengguna tidak ditemukan.' });
		if (access.role === 'admin' && target.role === 'superadmin')
			return fail(403, { error: 'Admin tidak dapat mengubah status akun superadmin.' });

		const newVoidStatus = resolveNextVoidStatus(target.voidStatus, currentVoidStatus);

		try {
			await db.transaction(async (tx) => {
				await tx
					.update(user)
					.set({
						voidStatus: newVoidStatus,
						accountStatus: newVoidStatus === 1 ? 'inactive' : 'active',
						voidByUserid: locals.legacyUserId ?? 0,
						voidDate: new Date(),
						updatedAt: new Date()
					})
					.where(eq(user.id, userId));
				if (newVoidStatus === 1) await tx.delete(session).where(eq(session.userId, userId));
			});
		} catch (cause) {
			console.error('Gagal mengubah status pengguna', cause);
			return fail(500, { error: 'Status pengguna gagal diubah. Silakan coba kembali.' });
		}
		redirect(303, `${url.pathname}${url.search}`);
	},

	delete: async ({ request, locals, url }) => {
		const access = await requireRole(locals, ['admin', 'superadmin']);
		const userId = value(await request.formData(), 'userId');
		if (!userId) return fail(400, { error: 'Pengguna tidak ditemukan.' });
		if (userId === access.userId) return fail(400, { error: 'Akun sendiri tidak dapat dihapus.' });
		const [target] = await db
			.select({ role: user.role })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'Pengguna tidak ditemukan.' });
		if (access.role === 'admin' && target.role === 'superadmin')
			return fail(403, { error: 'Admin tidak dapat menghapus akun superadmin.' });

		await db.delete(user).where(eq(user.id, userId));
		redirect(303, `${url.pathname}${url.search}`);
	}
};
