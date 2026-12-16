import { fail, redirect } from '@sveltejs/kit';
import { sql, eq, and, or, ilike, count, asc } from 'drizzle-orm';

import { db } from '$lib/server/db';
import { level} from '$lib/server/db/schema';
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
    const searchTerm = search ? `%${search.toLowerCase()}%` : undefined;
    const searchClause = searchTerm
            ? or(ilike(level.namaLevel, searchTerm))
            : undefined;
        const filterClause = and(
            searchClause,
            statusFilter ? eq(level.voidStatus, statusFilter === 'active' ? 0 : 1) : undefined
        );

    const [{ total }] = await db.select({ total: count() }).from(level).where(filterClause);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(
        Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1),
        totalPages
    );
    const offset = (page - 1) * pageSize;

    const rows = await db
        .select({
            id: level.id,
            nama_level: level.namaLevel,
            input_date: level.inputDate,
            void_status: level.voidStatus
        })
        .from(level)
        .where(filterClause)
        .orderBy(asc(level.namaLevel))
        .limit(pageSize)
        .offset(offset);

    return {
        ...access,
        search,
        statusFilter,
        levels: rows.map((row) => ({
            id: Number(row.id),
            nama_level: String(row.nama_level ?? '-'),
            inputDate: row.input_date ? String(row.input_date) : null,
            voidStatus: Number(row.void_status ?? 0)
        })),
        pagination: { page, pageSize, total, totalPages }
    };
};

export const actions: Actions = {
    create: async ({ request, locals, url }) => {
        await requireRole(locals, ['admin', 'superadmin']);
        const form = await request.formData();
        const namaLevel = value(form, 'nama_level');
        const inputBy = locals.legacyUserId ?? 0;

        if (!namaLevel) {
            return fail(400, { error: 'Nama level harus diisi.' });
        }

        const [duplicate] = await db.execute(sql`
            SELECT 1
            FROM public.level
            WHERE lower(nama_level) = lower(${namaLevel})
            LIMIT 1
        `);
        if (duplicate) return fail(409, { error: 'Nama level tersebut sudah ada.' });

        await db.execute(sql`
            INSERT INTO public.level (nama_level, input_by_userid, input_date)
            VALUES (${namaLevel}, ${inputBy}, CURRENT_TIMESTAMP)
        `);

        throw redirect(303, `${url.pathname}${url.search}`);
    },

    update: async ({ request, locals, url }) => {
        await requireRole(locals, ['admin', 'superadmin']);
        const form = await request.formData();
        const levelId = Number.parseInt(value(form, 'levelid'), 10);
        const namaLevel = value(form, 'nama_level');
        const updateBy = locals.legacyUserId ?? 0;

        if (
            !Number.isInteger(levelId) ||
            !namaLevel
        ) {
            return fail(400, { error: 'Data level tidak valid.' });
        }

        await db.execute(sql`
            UPDATE public.level
            SET nama_level = ${namaLevel}, edit_by_userid = ${updateBy}, edit_date = CURRENT_TIMESTAMP
            WHERE id = ${levelId}
        `);

        throw redirect(303, `${url.pathname}${url.search}`);
    },

    toggleStatus: async ({ request, locals, url }) => {
        await requireRole(locals, ['admin', 'superadmin']);
        const form = await request.formData();
        const levelId = Number(value(form, 'levelId'));
        const currentVoidStatus = value(form, 'status');

        if (!Number.isInteger(levelId)) {
            return fail(400, { error: 'Level tidak ditemukan.' });
        }

        if (!['0', '1'].includes(currentVoidStatus)) {
            return fail(400, { error: 'Status level tidak valid.' });
        }

        const [target] = await db
            .select({ id: level.id, voidStatus: level.voidStatus })
            .from(level)
            .where(eq(level.id, levelId))
            .limit(1);

        if (!target) {
            return fail(404, { error: 'Level tidak ditemukan.' });
        }

        if (String(target.voidStatus) !== currentVoidStatus) {
            return fail(409, { error: 'Status level telah berubah. Silakan muat ulang halaman.' });
        }

        const newVoidStatus = target.voidStatus === 1 ? 0 : 1;
        const userId = locals.legacyUserId ?? 0;

        if (!userId) {
            return fail(401, { error: 'ID pengguna yang login tidak ditemukan.' });
        }

        try {
            await db.transaction(async (tx) => {
                await tx
                    .update(level)
                    .set({ 
                        voidStatus: newVoidStatus, 
                        voidByUserid: userId, 
                        voidDate: new Date() 
                    })
                    .where(eq(level.id, levelId));
            });
        } catch (error) {
            console.error('Gagal mengubah status level:', error);
            return fail(500, { error: 'Gagal mengubah status level. Silakan coba lagi.' });
        }
        throw redirect(303, `${url.pathname}${url.search}`);
    }

    // delete: async ({ request, locals, url }) => {
    //     await requireRole(locals, ['admin', 'superadmin']);
    //     const levelId = value(await request.formData(), 'levelId');
    //     if (!levelId) return fail(400, { error: 'Level tidak ditemukan.' })

    //     // Jangan hapus level yang masih digunakan pengguna.
    //     const [usage] = await db.execute(sql`
    //         SELECT COUNT(*)::int AS total
    //         FROM public."user"
    //         WHERE id_level = ${levelId}
    //     `);

    //     if (Number(usage?.total ?? 0) > 0) {
    //         return fail(409, {
    //             error: 'Level tidak dapat dihapus karena masih digunakan oleh pengguna.'
    //         });
    //     }

    //     try {
    //         await db.execute(sql`
    //             DELETE FROM public.level
    //             WHERE id = ${levelId}
    //         `);
    //     } catch (error) {
    //         console.error('Gagal menghapus level:', error);

    //         return fail(500, {
    //             error: 'Level gagal dihapus. Periksa apakah level masih digunakan oleh data lain.'
    //         });
    //     }

    //     throw redirect(303, `${url.pathname}${url.search}`);
    // }
};
