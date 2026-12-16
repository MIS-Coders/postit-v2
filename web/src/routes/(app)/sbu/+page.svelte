<script lang="ts">
	import { cn } from '$lib/utils';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Swal from 'sweetalert2';
	import RiSaveLine from 'remixicon-svelte/icons/save-line';
	import RiShutDownLine from 'remixicon-svelte/icons/shut-down-line';

	let { data, form } = $props();
	let openRow = $state<{ id: number; panel: 'edit' | 'reset' } | null>(null);
	let searchQuery = $state('');
	let sbuFilter = $state('all');

	$effect(() => {
		searchQuery = data.search ?? '';
		sbuFilter = data.statusFilter ?? 'all';
	});


	const field =
		'mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary';
	const pageNumbers = $derived(
		Array.from({ length: data.pagination.totalPages }, (_, index) => index + 1).filter(
			(page) =>
				page === 1 ||
				page === data.pagination.totalPages ||
				Math.abs(page - data.pagination.page) <= 1
		)
	);

	function toggleRow(id: number, panel: 'edit' | 'reset'){
		openRow = openRow?.id === id && openRow.panel === panel ? null : { id, panel };
	}

	function statusBadge(status: number | null | undefined) {
		if (status === 1)
			return { label: 'Nonaktif', class: 'bg-red-100 text-red-800 border dark:bg-red-950 dark:text-red-300' };
		return {
			label: 'Aktif',
			class: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
		};
	}

	function pageHref(page: number) {
		const params = new URLSearchParams();
		if (data.search) params.set('q', data.search);
		if (data.statusFilter) params.set('status', data.statusFilter);
		params.set('page', String(page));
		return `?${params.toString()}`;
	}

    function formattedDate(date: Date | string | null | undefined) {
        if (!date) return 'Tidak tersedia';

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return 'Tidak tersedia';
        }

        return new Intl.DateTimeFormat('id-ID', {
            dateStyle: 'medium'
        }).format(parsedDate);
    }

	function searchSbus(event: Event) {
		const input = event.currentTarget;
		if (!(input instanceof HTMLInputElement) || !input.form) return;

		const params = new URLSearchParams();
		new FormData(input.form).forEach((value, key) => {
			if (typeof value === 'string') params.set(key, value);
		});
		params.set('page', '1');

		void goto(`?${params}`, { replaceState: true, keepFocus: true, noScroll: true });
	}

	function filterSbus(event: Event) {
		const select = event.currentTarget;
		if (!(select instanceof HTMLSelectElement) || !select.form) return;

		const params = new URLSearchParams();
		new FormData(select.form).forEach((value, key) => {
			if (typeof value === 'string' && value) params.set(key, value);
		});

		if (sbuFilter === 'all') params.delete('status');
		params.set('page', '1');
		void goto(`?${params}`, { replaceState: true, keepFocus: true, noScroll: true });
	}
</script>

<svelte:head><title>Bisnis Unit · PostIt</title></svelte:head>

<section class="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-10 md:py-8">
	<div class="mx-auto max-w-6xl">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">Manajemen SBU</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				Daftar SBU. 
			</p>
		</div>

		{#if form?.error}
			<p
				class="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
			>
				{form.error}
			</p>
		{/if}

		<form method="POST" action="?/create" class="mt-6 rounded-2xl border bg-card p-5 md:p-6" use:enhance={async ({ formElement}) => {
			return async ({ result: serverResult, update }) => {
				// Update halaman untuk memuat ulang data terbaru
				await update();

				// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
				if (serverResult.type === 'success' || serverResult.type === 'redirect') {
					formElement.reset(); // Reset form setelah berhasil submit
					Swal.fire({
						title: 'Berhasil!',
						text: `Data SBU berhasil ditambahkan.`,
						icon: 'success',
						timer: 1500,
						showConfirmButton: false,
						customClass: {
							popup: 'font-sans',
							title: 'font-sans',
							text: 'font-sans',
							htmlContainer: 'font-sans'
						}
					});
				} else {
					// Tampilkan pesan error jika server mengembalikan error/failure
					Swal.fire({
						title: 'Gagal',
						text: 'Terjadi kesalahan saat menambahkan data SBU.',
						icon: 'error',
						customClass: {
							popup: 'font-sans',
							title: 'font-sans',
							htmlContainer: 'font-sans'
						}
					});
				}
			};							
		}}>
			<h2 class="font-semibold">Tambah SBU</h2>
			<div class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-6">
				<label class="text-sm font-medium">
					Nama SBU
					<input class={field} name="nama_sbu" placeholder="" required />
				</label>
				<label class="text-sm font-medium">
					GM SBU
					<select class={field} name="gmsbu_id" required>
						<option value="">Pilih GM</option>
						{#each data.gmUsers as user}<option value={user.legacyId}
								>{user.name}</option
							>{/each}
					</select>
				</label>
				<button
					class="mt-5 rounded-lg bg-primary py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
					type="submit">Tambah SBU</button
            	>
			</div>
		</form>

		<div class="mt-6 overflow-hidden rounded-2xl border bg-card">
			<div
				class="flex flex-col gap-3 border-b px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6"
			>
				<div>
					<h2 class="font-semibold">Daftar SBU</h2>
					<p class="mt-0.5 text-xs text-muted-foreground">
						{data.pagination.total} SBU ditemukan
					</p>
				</div>
				<form method="GET" class="flex w-full flex-nowrap gap-2 md:w-auto">
					<input
						class="{field}  min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary md:w-72"
						name="q"
						bind:value={searchQuery}
						oninput={searchSbus}
						placeholder="Cari data SBU"
					/>
					<!-- <button
						class=" shrink-0 rounded-lg border px-3 py-2 text-sm font-medium transition hover:bg-muted"
						type="submit">Cari</button
					> -->
					<select
						class={field}
						name="status"
						style="width:auto"
						aria-label="Status"
						bind:value={sbuFilter}
						onchange={ filterSbus }
						><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive"
							>Nonaktif</option 
						></select
					>
					{#if data.search || data.statusFilter}<a
							class="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
							href="?">Reset</a
						>{/if}
				</form>
			</div>

			<div class="divide-y lg:hidden">
				{#each data.sbu as sbu (sbu.id)}
					{@const status = statusBadge(sbu.voidStatus)}
					<div class="space-y-4 p-5">
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<p class="text-xs font-medium text-muted-foreground">Nama SBU</p>
								<p class="mt-1 break-words font-semibold">{sbu.nama_sbu}</p>
							</div>
							<span class={['shrink-0 rounded-md px-2 py-0.5 text-xs font-medium', status.class]}>
								{status.label}
							</span>
						</div>
						<div class='flex items-end gap-2 md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-3'>
							<form
								method="POST"
								action="?/update"
								class="contents"
								use:enhance={async () => {
									return async ({ result: serverResult, update }) => {
										await update();
										if (serverResult.type === 'success' || serverResult.type === 'redirect') {
											Swal.fire({
												title: 'Berhasil!',
												text: `Data SBU ${sbu.nama_sbu} berhasil diubah.`,
												icon: 'success',
												timer: 1500,
												showConfirmButton: false,
												customClass: {
													popup: 'font-sans',
													title: 'font-sans',
													htmlContainer: 'font-sans'
												}
											});
										} else {
											Swal.fire({
												title: 'Gagal',
												text: 'Terjadi kesalahan saat mengubah data SBU.',
												icon: 'error',
												customClass: {
													popup: 'font-sans',
													title: 'font-sans',
													htmlContainer: 'font-sans'
												}
											});
										}
									};
								}}
							>
								<input type="hidden" name="sbuId" value={sbu.id} />
								<label class="min-w-0 flex-1 text-sm font-medium md:flex-none">
									<span class='sr-only md:not-sr-only md:mt-2'>Nama SBU</span>
									<input class={field} name="nama_sbu" value={sbu.nama_sbu} required />
								</label>
								<label class="min-w-0 flex-1 text-sm font-medium md:flex-none">
									<span class='sr-only md:not-sr-only md:mt-2'>GM SBU</span>
									<select class={field} name="gmsbu_id" value={sbu.userid_sbu ?? ''} required>
										<option value="">Pilih GM</option>
										{#each data.users as user}
											<option value={user.legacyId}>{user.name}</option>
										{/each}
									</select>
								</label>
								<div class="flex gap-2 pt-1">
									<button
										class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border text-sm font-medium transition hover:bg-muted md:size-auto md:px-4 md:py-2 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
										type="submit"
									>
										<RiSaveLine class="size-6" />
										<span class="hidden md:inline">
											Simpan
										</span>
									</button>
								</div>
							</form>
							<form method="POST" action="?/toggleStatus" use:enhance={async ({ cancel }) => {
								const result = await Swal.fire({
									text: `Yakin ingin ${sbu.voidStatus === 1 ? 'mengaktifkan' : 'menonaktifkan'} sbu "${sbu.nama_sbu}"?`,
									showCancelButton: true,
									confirmButtonText: 'Ya',
									cancelButtonText: 'Batal',
									confirmButtonColor: '#007a55',
									cancelButtonColor: '#d33',
									customClass: {
										popup: 'font-sans',
										title: 'font-sans',
										htmlContainer: 'font-sans',
										confirmButton: 'font-sans',
										cancelButton: 'font-sans'
									}
								});
								if (!result.isConfirmed) {
									cancel();
									return;
								}
								return async ({ result: serverResult, update }) => {
									await update();
									if (serverResult.type === 'success' || serverResult.type === 'redirect') {
										Swal.fire({
											icon: 'success',
											text: `SBU "${sbu.nama_sbu}" berhasil ${sbu.voidStatus === 1 ? 'diaktifkan' : 'dinonaktifkan'}.`,
											confirmButtonText: 'OK',
											confirmButtonColor: '#007a55',
											customClass: {
												popup: 'font-sans',
												title: 'font-sans',
												htmlContainer: 'font-sans',
												confirmButton: 'font-sans'
											}
										});
									} else {
										Swal.fire({
											title: 'Gagal',
											text: 'Terjadi kesalahan saat mengubah status.',
											icon: 'error',
											customClass: {
												popup: 'font-sans',
												title: 'font-sans',
												htmlContainer: 'font-sans'
											}
										});
									}
								};
							}}>
								<input type="hidden" name="sbuId" value={sbu.id} />
								<button
									class={cn(
										'inline-flex size-9 shrink-0 items-center justify-center rounded-lg md:size-auto md:px-4 md:py-2 text-sm font-medium transition',
										sbu.voidStatus === 0
											? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
											: 'bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-400'
									)}
									type="submit"
									name="status"
									value={sbu.voidStatus === 1 ? '1' : '0'}
									formnovalidate
								>
									<RiShutDownLine class="inline size-6" />
									<span class="hidden md:inline">
										{sbu.voidStatus === 1 ? 'Aktifkan' : 'Nonaktifkan'}
									</span>
								</button>
							</form>
						</div>
					</div>
				{:else}
					<p class="px-5 py-10 text-center text-sm text-muted-foreground">
						Tidak ada SBU yang cocok.
					</p>
				{/each}
			</div>

			<div class="hidden overflow-x-auto bg-card lg:block">
				<table class="w-full min-w-[960px] bg-card text-left text-sm">
					<thead class="border-b bg-muted text-xs text-muted-foreground">
						<tr>
							<th class="px-5 py-3 font-medium md:pl-6">Nama SBU</th>
							<th class="px-3 py-3 font-medium">GM SBU</th>
							<th class="px-3 py-3 font-medium">Status</th>
							<th class="px-3 py-3 font medium">Dibuat</th>
							<th class="px-3 py-3 font-medium">Aksi</th>
						</tr>
					</thead>
					<tbody class="divide-y">
						{#each data.sbu as sbu (sbu.id)}
							{@const status = statusBadge(sbu.voidStatus)}
							{@const isOpen = openRow?.id === sbu.id}
							<tr class={['bg-card transition hover:bg-muted', isOpen && 'bg-muted']}>
								<td class="px-3 py-3">
									{sbu.nama_sbu}
								</td>
								<td class="px-3 py-3">
									{sbu.gm_sbu}
								</td>
								<td class="px-3 py-3">
									<span class={['rounded-md px-2 py-0.5 text-xs font-medium', status.class]}
										>{status.label}</span
									>
								</td>
								<td class="px-3 py-3">
									{formattedDate(sbu.inputDate)}
								</td>
								<td class="px-4 py-3">
									<button
										class="rounded-lg border px-3 py-1 text-sm font-medium transition hover:bg-muted"
										type="button"
										aria-expanded={isOpen && openRow?.panel === 'edit'}
										onclick={() => toggleRow(sbu.id, 'edit')}
									>
										Edit
									</button>
								</td>
							</tr>
							{#if isOpen && openRow?.panel === 'edit'}
								<tr class="bg-muted">
									<td colspan="5" class="px-5 pt-1 pb-5 md:px-6">
										<div class="grid items-end gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
										<form
											method="POST"
											action="?/update"
											id={`update-sbu-${sbu.id}`}
											class="contents"
											use:enhance={async ({}) => {
												return async ({ result: serverResult, update }) => {
													// Update halaman untuk memuat ulang data terbaru
													await update();

													// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
													if (serverResult.type === 'success' || serverResult.type === 'redirect') {
														Swal.fire({
															title: 'Berhasil!',
															text: `Data SBU ${sbu.nama_sbu} berhasil diubah.`,
															icon: 'success',
															timer: 1500,
															showConfirmButton: false,
															customClass: {
																popup: 'font-sans',
																title: 'font-sans',
																text: 'font-sans',
																htmlContainer: 'font-sans'
															}
														});
													} else {
														// Tampilkan pesan error jika server mengembalikan error/failure
														Swal.fire({
															title: 'Gagal',
															text: 'Terjadi kesalahan saat mengubah data SBU.',
															icon: 'error',
															customClass: {
																popup: 'font-sans',
																title: 'font-sans',
																htmlContainer: 'font-sans'
															}
														});
													}
												};
										}}>
											<input type="hidden" name="sbuId" value={sbu.id} />
											<label class="block min-w-0 text-sm font-medium">
												Nama SBU
												<input
													class={field}
													name="nama_sbu"
													value={sbu.nama_sbu}
													required
												/>
											</label>
											<label class="block min-w-0 text-sm font-medium">
												GM SBU
												<select class={field} name="gmsbu_id" value={sbu.userid_sbu ?? ''} required>
													<option value="">Pilih GM</option>
													{#each data.users as user}<option value={user.legacyId}>{user.name}</option
														>{/each}
												</select>
											</label>
										</form>
										<div class="flex items-center gap-2">
											<button
												class="inline-flex size-9 shrink-0 items-center justify-self-start whitespace-nowrap rounded-lg border text-sm font-medium transition hover:bg-muted md:size-auto md:px-4 md:py-2 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
												type="submit"
												form={`update-sbu-${sbu.id}`}>
												<RiSaveLine class="inline sm:hidden size-6"/>
												<span class="hidden md:inline">Simpan</span>
											</button>
									
										<!-- <form method="POST" action="?/delete" class="contents" onsubmit={(event) => {
											if (!confirm(`Yakin ingin menghapus sbu "${sbu.nama_sbu}"?`)) {
												event.preventDefault();
											}
										}}>
											<input type="hidden" name="sbuId" value={sbu.id} />
											<button
												class="rounded-lg border px-4 py-2 text-sm font-medium text-destructive transition hover:underline"
												type="submit">Hapus SBU</button
											>
										</form>	 -->
										<form method="POST" action="?/toggleStatus" class="contents" use:enhance={async ({cancel}) => {
											const result = await Swal.fire({
												text: `Yakin ingin ${sbu.voidStatus === 1 ? 'mengaktifkan' : 'menonaktifkan'} sbu "${sbu.nama_sbu}"?`,
												showCancelButton: true,
												confirmButtonText: 'Ya',
												cancelButtonText: 'Batal',
												confirmButtonColor: '#007a55',
												cancelButtonColor: '#d33',
												customClass: {
													popup: 'font-sans',
													title: 'font-sans',
													htmlContainer: 'font-sans',
													confirmButton: 'font-sans',
													cancelButton: 'font-sans'
												}
											});

											if (!result.isConfirmed) {
												cancel();
												return;
											}

											return async ({ result: serverResult, update }) => {
												// Update halaman untuk memuat ulang data terbaru
												await update();

												// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
												if (serverResult.type === 'success' || serverResult.type === 'redirect') {
													Swal.fire({
														icon: 'success',
														text: `SBU "${sbu.nama_sbu}" berhasil ${sbu.voidStatus === 1 ? 'dinonaktifkan' : 'diaktifkan'}.`,
														confirmButtonText: 'OK',
														confirmButtonColor: '#007a55',
														customClass: {
															popup: 'font-sans',
															title: 'font-sans',
															htmlContainer: 'font-sans',
															confirmButton: 'font-sans'
														}
													});
												} else {
													// Tampilkan pesan error jika server mengembalikan error/failure
													Swal.fire({
														title: 'Gagal',
														text: 'Terjadi kesalahan saat mengubah status.',
														icon: 'error',
														customClass: {
															popup: 'font-sans',
															title: 'font-sans',
															htmlContainer: 'font-sans'
														}
													});
												}
											};
										}}>
											<input type="hidden" name="sbuId" value={sbu.id} />
											<button
												class={cn(
													'inline-flex size-9 shrink-0 items-center justify-center rounded-lg md:size-auto md:px-4 md:py-2 text-sm font-medium transition',
													sbu.voidStatus === 0
														? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
														: 'bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-400'
												)}
												type="submit"
												name="status"
												value={sbu.voidStatus === 1 ? '1' : '0'}
												formnovalidate
											>
												<RiShutDownLine class="inline sm:hidden size-6" />
												<span class="hidden md:inline">
													{sbu.voidStatus === 1 ? 'Aktifkan' : 'Nonaktifkan'}
												</span>
											</button>
										</form>
										</div>
										</div>
									</td>
								</tr>
							{/if}
							{:else}
							<tr class="bg-card">
								<td colspan="5" class="px-5 py-10 text-center text-sm text-muted-foreground">
									Tidak ada sbu yang cocok.
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			{#if data.pagination.totalPages > 1}
				<nav
					class="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 md:px-6"
					aria-label="Pagination sbu"
				>
					<p class="text-xs text-muted-foreground">
						Halaman {data.pagination.page} dari {data.pagination.totalPages}
					</p>
					<div class="flex items-center gap-1">
						<a
							href={pageHref(data.pagination.page - 1)}
							aria-disabled={data.pagination.page === 1}
							class="rounded-lg border px-3 py-1.5 text-sm font-medium transition hover:bg-muted aria-disabled:pointer-events-none aria-disabled:opacity-40"
							>Sebelumnya</a
						>
						{#each pageNumbers as page, index (page)}
							{#if index > 0 && page - pageNumbers[index - 1] > 1}<span
									class="px-1 text-muted-foreground">…</span
								>{/if}
							<a
								href={pageHref(page)}
								aria-current={page === data.pagination.page ? 'page' : undefined}
								class="flex size-8 items-center justify-center rounded-lg text-sm font-medium transition hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
								>{page}</a
							>
						{/each}
						<a
							href={pageHref(data.pagination.page + 1)}
							aria-disabled={data.pagination.page === data.pagination.totalPages}
							class="rounded-lg border px-3 py-1.5 text-sm font-medium transition hover:bg-muted aria-disabled:pointer-events-none aria-disabled:opacity-40"
							>Berikutnya</a
						>
					</div>
				</nav>
			{/if}
		</div>
	</div>
</section>
