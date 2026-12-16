import { fail, redirect } from '@sveltejs/kit';
import { sql, eq, asc, ilike, or, count, and } from 'drizzle-orm';

import { db } from '$lib/server/db';
import { user, sbu, level} from '$lib/server/db/schema';
import { requireRole } from '$lib/server/roles';

import type { Actions, PageServerLoad } from './$types';

const pageSize = 10;

function value(form: FormData, field: string) {
    const input = form.get(field);
    return typeof input === 'string' ? input.trim() : '';
}

export const load: PageServerLoad = async ({ locals, url }) => {
    const access = await requireRole(locals, ['superadmin', 'admin']);
    const search = url.searchParams.get('q')?.trim() ?? '';
    const requestedStatus = url.searchParams.get('status') ?? '';
    const statusFilter =
        requestedStatus === 'active' || requestedStatus === 'inactive' ? requestedStatus : null;
    const requestedPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
    const searchTerm = search ? `%${search}%` : undefined;
    const searchClause = searchTerm
        ? or(ilike(sbu.namaSbu, searchTerm), ilike(user.name, searchTerm))
        : undefined;
    const filterClause = and(
        searchClause,
        statusFilter ? eq(sbu.voidStatus, statusFilter === 'active' ? 0 : 1) : undefined
    );

    const [{ total }] = await db.select({ total: count() }).from(sbu).leftJoin(user, eq(sbu.useridSbu, user.legacyId)).where(filterClause);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(
        Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1),
        totalPages
    );
    const offset = (page - 1) * pageSize;

    const rows = await db
        .select({
            id: sbu.id,
            nama_sbu: sbu.namaSbu,
            input_date: sbu.inputDate,
            userid_sbu: sbu.useridSbu,
            gm_sbu: user.name,
            voidStatus: sbu.voidStatus
        })
        .from(sbu)
        .leftJoin(user, eq(sbu.useridSbu, user.legacyId))
        .where(filterClause)
        .orderBy(asc(sbu.namaSbu))
        .limit(pageSize)
        .offset(offset);

    const users = await db.select({ legacyId: user.legacyId, name: user.name }).from(user).orderBy(user.name);
    const gmUsers = await db.select({ legacyId: user.legacyId, name: user.name }).from(user).innerJoin(level, eq(user.idLevel, level.id)).where(and(eq(level.namaLevel, 'General Manager / Head'), eq(user.voidStatus, 0))).orderBy(user.name);
    return {
        ...access,
        users,
        gmUsers,
        search,
        statusFilter,
        sbu: rows.map((row) => ({
            id: Number(row.id),
            nama_sbu: String(row.nama_sbu ?? '-'),
            inputDate: row.input_date ? String(row.input_date) : null,
            userid_sbu: row.userid_sbu ?? null,
            gm_sbu: row.gm_sbu ?? null,
            voidStatus: Number(row.voidStatus ?? 0)
        })),
        pagination: { page, pageSize, total, totalPages }
    };
};

export const actions: Actions = {
    create: async ({ request, locals, url }) => {
        await requireRole(locals, ['admin', 'superadmin']);
        const form = await request.formData();
        const namaSbu = value(form, 'nama_sbu');
        const gmsbuId = value(form, 'gmsbu_id');
        const inputBy = locals.legacyUserId ?? 0;

        if (!namaSbu || !gmsbuId) {
            return fail(400, { error: 'Nama sbu dan GM harus diisi.' });
        }

        const [duplicate] = await db.execute(sql`
            SELECT 1
            FROM public.sbu
            WHERE lower(nama_sbu) = lower(${namaSbu})
            LIMIT 1
        `);
        if (duplicate) return fail(409, { error: 'Nama sbu tersebut sudah ada.' });

        await db.execute(sql`
            INSERT INTO public.sbu (nama_sbu, userid_sbu, input_by_userid, input_date)
            VALUES (${namaSbu}, ${gmsbuId}, ${inputBy}, CURRENT_TIMESTAMP)
        `);

        throw redirect(303, `${url.pathname}${url.search}`);
    },

    update: async ({ request, locals, url }) => {
        await requireRole(locals, ['admin', 'superadmin']);
        const form = await request.formData();
        const sbuId = Number(value(form, 'sbuId'));
        const namaSbu = value(form, 'nama_sbu');
        const gmsbuId = value(form, 'gmsbu_id');
        const updateBy = locals.legacyUserId ?? 0;

        if (
            !Number.isInteger(sbuId) ||
            !namaSbu || !gmsbuId
        ) {
            return fail(400, { error: 'Data sbu atau GM tidak valid.' });
        }

        await db.execute(sql`
            UPDATE public.sbu
            SET nama_sbu = ${namaSbu}, userid_sbu = ${gmsbuId}, edit_by_userid = ${updateBy}, edit_date = CURRENT_TIMESTAMP
            WHERE id = ${sbuId}
        `);

        throw redirect(303, `${url.pathname}${url.search}`);
    },

    toggleStatus: async ({ request, locals, url }) => {
        await requireRole(locals, ['admin', 'superadmin']);
        const form = await request.formData();
        const sbuId = Number(value(form, 'sbuId'));
        const currentVoidStatus = value(form, 'status');

        if (!Number.isInteger(sbuId)) {
            return fail(400, { error: 'SBU tidak ditemukan.' });
        }

        if (!['0', '1'].includes(currentVoidStatus)) {
            return fail(400, { error: 'Status SBU tidak valid.' });
        }

        const [target] = await db
            .select({ id: sbu.id, voidStatus: sbu.voidStatus })
            .from(sbu)
            .where(eq(sbu.id, sbuId))
            .limit(1);

        if (!target) {
            return fail(404, { error: 'SBU tidak ditemukan.' });
        }

        if (String(target.voidStatus) !== currentVoidStatus) {
            return fail(409, { error: 'Status SBU telah berubah. Silakan muat ulang halaman.' });
        }

        const newVoidStatus = target.voidStatus === 1 ? 0 : 1;
        const userId = locals.legacyUserId ?? 0;

        if (!userId) {
            return fail(401, { error: 'ID pengguna yang login tidak ditemukan.' });
        }

        try {
            await db.transaction(async (tx) => {
                await tx
                    .update(sbu)
                    .set({ 
                        voidStatus: newVoidStatus, 
                        voidByUserid: userId, 
                        voidDate: new Date() 
                    })
                    .where(eq(sbu.id, sbuId));
            });
        } catch (error) {
            console.error('Gagal mengubah status SBU:', error);
            return fail(500, { error: 'Gagal mengubah status SBU. Silakan coba lagi.' });
        }
        throw redirect(303, `${url.pathname}${url.search}`);
    }

    // delete: async ({ request, locals, url }) => {
    //     await requireRole(locals, ['admin', 'superadmin']);
    //     const sbuId = value(await request.formData(), 'sbuId');
    //     if (!sbuId) return fail(400, { error: 'SBU tidak ditemukan.' })

    //     // Jangan hapus sbu yang masih digunakan pengguna.
    //     const [usage] = await db.execute(sql`
    //         SELECT COUNT(*)::int AS total
    //         FROM public."user"
    //         WHERE id_sbu = ${sbuId}
    //     `);

    //     if (Number(usage?.total ?? 0) > 0) {
    //         return fail(409, {
    //             error: 'SBU tidak dapat dihapus karena masih digunakan oleh pengguna.'
    //         });
    //     }

    //     try {
    //         await db.execute(sql`
    //             DELETE FROM public.sbu
    //             WHERE id = ${sbuId}
    //         `);
    //     } catch (error) {
    //         console.error('Gagal menghapus sbu:', error);

    //         return fail(500, {
    //             error: 'SBU gagal dihapus. Periksa apakah SBU masih digunakan oleh data lain.'
    //         });
    //     }

    //     throw redirect(303, `${url.pathname}${url.search}`);
    // }
};
