<script lang="ts">
	import { cn } from '$lib/utils';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Swal from 'sweetalert2';
	import RiSaveLine from 'remixicon-svelte/icons/save-line';
	import RiShutDownLine from 'remixicon-svelte/icons/shut-down-line';

	let { data, form } = $props();

	let openRow = $state<{ id: number; panel: 'edit' } | null>(null);
	let searchQuery = $state('');
	let levelFilter = $state('all');

	const field =
		'mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary';

	$effect(() => {
		searchQuery = data.search ?? '';
		levelFilter = data.statusFilter ?? 'all';
	});	

	const pageNumbers = $derived(
		Array.from({ length: data.pagination.totalPages }, (_, index) => index + 1).filter(
			(page) =>
				page === 1 ||
				page === data.pagination.totalPages ||
				Math.abs(page - data.pagination.page) <= 1
		)
	);

	function statusBadge(status: number | null | undefined) {
		if (status === 1) {
			return { 'label': 'Nonaktif', class: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' };
		}
		return { 'label': 'Aktif', class: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' };
	}

	function toggleRow(id: number, panel: 'edit') {
		if (openRow?.id === id && openRow?.panel === panel) {
			openRow = null;
		} else {
			openRow = { id, panel };
		}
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

	function searchLevels(event: Event) {
		const input = event.currentTarget;
		if (!(input instanceof HTMLInputElement) || !input.form) return;

		const params = new URLSearchParams();
		new FormData(input.form).forEach((value, key) => {
			if (typeof value === 'string') params.set(key, value);
		});
		params.set('page', '1');

		void goto(`?${params}`, { replaceState: true, keepFocus: true, noScroll: true });
	}

	function filterLevels(event: Event) {
		const select = event.currentTarget;
		if (!(select instanceof HTMLSelectElement) || !select.form) return;

		const params = new URLSearchParams();
		new FormData(select.form).forEach((value, key) => {
			if (typeof value === 'string' && value) params.set(key, value);
		});

		if (levelFilter === 'all') params.delete('status');
		params.set('page', '1');
		void goto(`?${params}`, { replaceState: true, keepFocus: true, noScroll: true });
	}
</script>

<svelte:head><title>Level · PostIt</title></svelte:head>

<section class="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-10 md:py-8">
	<div class="mx-auto max-w-6xl">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">Manajemen Level</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				Daftar level/jabatan. 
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
						text: `Data level berhasil ditambahkan.`,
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
					// Tampilkan pesan error jika server mengembalikan error/failure
					Swal.fire({
						title: 'Gagal',
						text: 'Terjadi kesalahan saat menambahkan data level.',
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
			<h2 class="font-semibold">Tambah level</h2>
			<div class="mt-4 grid gap-4 grid-cols-[1fr_auto] md:grid-cols-5">
				<label class="text-sm font-medium">
					Jenis Level
					<input class={field} name="nama_level" placeholder="" required />
				</label>
				<button
					class="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
					type="submit">Tambah level</button
				>
			</div>
		</form>

		<div class="mt-6 overflow-hidden rounded-2xl border bg-card">
			<div
				class="flex flex-col gap-3 border-b px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6"
			>
				<div>
					<h2 class="font-semibold">Daftar level</h2>
					<p class="mt-0.5 text-xs text-muted-foreground">
						{data.pagination.total} level ditemukan
					</p>
				</div>
				<form method="GET" class="flex w-full flex-nowrap gap-2 md:w-auto">
					<input
						class="{field} min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary md:w-72"
						name="q"
						bind:value={searchQuery}
						oninput={searchLevels}
						placeholder="Cari nama level"
					/>
					<select
						class={field}
						name="status"
						style="width:auto"
						aria-label="Status"
						bind:value={levelFilter}
						onchange={ filterLevels }
						><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive"
							>Nonaktif</option 
						></select
					>
					{#if data.search || data.statusFilter }<a
							class="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
							href="?">Reset</a
						>{/if}
				</form>
			</div>

			<div class="divide-y lg:hidden">
				{#each data.levels as level (level.id)}
					{@const status = statusBadge(level.voidStatus)}
					<div class="space-y-4 p-5">
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<p class="text-xs font-medium text-muted-foreground">Jenis Level</p>
								<p class="mt-1 break-words font-semibold">{level.nama_level}</p>
							</div>
							<span class={['shrink-0 rounded-md px-2 py-0.5 text-xs font-medium', status.class]}>
								{status.label}
							</span>
						</div>
						<div class="flex items-end gap-2 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-3">
							<form
								method="POST"
								action="?/update"
								class="contents"
								use:enhance={async ({}) => {
									return async ({ result: serverResult, update }) => {
										// Update halaman untuk memuat ulang data terbaru
										await update();

										// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
										if (serverResult.type === 'success' || serverResult.type === 'redirect') {
											Swal.fire({
												title: 'Berhasil!',
												text: `Data Level ${level.nama_level} berhasil diubah.`,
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
											// Tampilkan pesan error jika server mengembalikan error/failure
											Swal.fire({
												title: 'Gagal',
												text: 'Terjadi kesalahan saat mengubah data pengguna.',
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
								<input type="hidden" name="levelid" value={level.id} />
								<label class="min-w-0 flex-1 text-sm font-medium md:flex-none">
									<span class='sr-only md:not-sr-only'>Jenis Level</span>
									<input
										class={field}
										name="nama_level"
										value={level.nama_level}
										required
									/>
								</label>
								<div class="flex gap-2 pt-1">
									<button
										class="inline-flex size-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border text-sm font-medium transition hover:bg-muted lg:size-auto lg:px-4 lg:py-2 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
										type="submit">
										<RiSaveLine class="inline size-6 lg:hidden"/>
										<span class="hidden lg:inline">Simpan</span>
									</button>
								</div>
							</form>
							<form method="POST" action="?/toggleStatus" class="contents" use:enhance={async ({cancel}) => {
								const result = await Swal.fire({
									text: `Yakin ingin ${level.voidStatus === 1 ? 'mengaktifkan' : 'menonaktifkan'} level "${level.nama_level}"?`,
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
									cancel(); // Cancel the form submission if not confirmed
									return;
								}

								return async ({ result: serverResult, update }) => {
									// Update halaman untuk memuat ulang data terbaru
									await update();

									// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
									if (serverResult.type === 'success' || serverResult.type === 'redirect') {
										Swal.fire({
											title: 'Berhasil!',
											text: `Level berhasil ${level.voidStatus === 1 ? 'dinonaktifkan' : 'diaktifkan'}.`,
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
								<input type="hidden" name="levelId" value={level.id} />
								<input type="hidden" name="status" value={level.voidStatus === 1 ? '1' : '0'} />
								<button
									class={cn(
										'inline-flex size-9 shrink-0 items-center justify-center rounded-lg md:size-auto md:px-4 md:py-2 text-sm font-medium transition',
										level.voidStatus === 0
											? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
											: 'bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-400'
									)}
									type="submit"
									formnovalidate
								>
								<RiShutDownLine class="inline size-6 lg:hidden" />
								<span class="hidden lg:inline">
									{level.voidStatus === 1 ? 'Aktifkan' : 'Nonaktifkan'}
								</span>
								</button>	
							</form>
						</div>
					</div>
				{:else}
					<p class="px-5 py-10 text-center text-sm text-muted-foreground">
						Tidak ada level yang cocok.
					</p>
				{/each}
			</div>

			<div class="hidden overflow-x-auto bg-card lg:block">
				<table class="w-full min-w-[960px] bg-card text-left text-sm">
					<thead class="border-b bg-muted text-xs font-semibold text-muted-foreground">
						<tr>
							<th class="px-5 py-3 font-medium md:pl-6">Jenis Level</th>
							<th class="px-5 py-3 font-medium">Status</th>
							<th class="px-5 py-3 font-medium">Dibuat</th>
							<th class="px-5 py-3 font-medium">Aksi</th>
						</tr>
					</thead>
					<tbody class="divide-y">
						{#each data.levels as level (level.id)}
							{@const status = statusBadge(level.voidStatus)}
							{@const isOpen = openRow?.id === level.id}
							<tr class={cn('bg-card transition hover:bg-muted', isOpen && 'bg-muted')}>
								<td class="px-5 py-3 md:px-6">{level.nama_level}</td>
								<td class="px-5 py-3 md:px-6">
									<span class={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', status.class)}>
										{status.label}
									</span>	
								</td>
								<td class="px-5 py-3 md:px-6">{formattedDate(level.inputDate)}</td>
								<td class="px-5 py-3 md:px-6">
									<button
										class="rounded-lg border px-4 py-2 text-sm font-medium transition hover:bg-muted"
										onclick={() => toggleRow(level.id, 'edit')}
									>
										{isOpen ? 'Tutup' : 'Edit'}
									</button>
								</td>
							</tr>
							{#if isOpen && openRow?.panel ==='edit'}
								<tr class="bg-muted">
									<td colspan="4" class="p-5 md:px-6">
										<div class="grid items-end gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
										<form
											method="POST"
											action="?/update"
											id="update-level-${level.id}"
											class="contents"
											use:enhance={async ({}) => {
												return async ({ result: serverResult, update }) => {
													// Update halaman untuk memuat ulang data terbaru
													await update();

													// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
													if (serverResult.type === 'success' || serverResult.type === 'redirect') {
														Swal.fire({
															title: 'Berhasil!',
															text: `Data Level ${level.nama_level} berhasil diubah.`,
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
														// Tampilkan pesan error jika server mengembalikan error/failure
														Swal.fire({
															title: 'Gagal',
															text: 'Terjadi kesalahan saat mengubah data pengguna.',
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
											<input type="hidden" name="levelid" value={level.id} />
											<label class="block min-w-0 text-sm font-medium">
												<span class='sr-only md:not-sr-only'>Jenis Level</span>
												<input
													class={field}
													name="nama_level"
													value={level.nama_level}
													required
												/>
											</label>
										</form>
										<div class="flex items-center gap-2">
											<button
												class="inline-flex size-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border text-sm font-medium transition hover:bg-muted lg:size-auto lg:px-4 lg:py-2 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
												type="submit" form="update-level-${level.id}">
												<RiSaveLine class="inline size-6 lg:hidden"/>
												<span class="hidden lg:inline">Simpan</span>
											</button>
										<!-- <form method="POST" action="?/delete" class="contents" onsubmit={(event) => {
											if (!confirm(`Yakin ingin menghapus level "${level.nama_level}"?`)) {
												event.preventDefault();
											}
										}}>
											<input type="hidden" name="levelId" value={level.id} />
											<button
												class="rounded-lg border px-4 py-2 text-sm font-medium text-destructive transition hover:underline"
												type="submit">Hapus level</button
											>
										</form> -->	
										<form method="POST" action="?/toggleStatus" class="contents" use:enhance={async ({cancel}) => {
											const result = await Swal.fire({
												text: `Yakin ingin ${level.voidStatus === 1 ? 'mengaktifkan' : 'menonaktifkan'} level "${level.nama_level}"?`,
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
												cancel(); // Cancel the form submission if not confirmed
												return;
											}

											return async ({ result: serverResult, update }) => {
												// Update halaman untuk memuat ulang data terbaru
												await update();

												// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
												if (serverResult.type === 'success' || serverResult.type === 'redirect') {
													Swal.fire({
														title: 'Berhasil!',
														text: `Level berhasil ${level.voidStatus === 1 ? 'dinonaktifkan' : 'diaktifkan'}.`,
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
											<input type="hidden" name="levelId" value={level.id} />
											<input type="hidden" name="status" value={level.voidStatus === 1 ? '1' : '0'} />
											<button
												class={cn(
													'inline-flex size-9 shrink-0 items-center justify-center rounded-lg md:size-auto md:px-4 md:py-2 text-sm font-medium transition',
													level.voidStatus === 0
														? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
														: 'bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-400'
												)}
												type="submit"
												formnovalidate
											>
											<RiShutDownLine class="inline size-6 lg:hidden" />
											<span class="hidden lg:inline">
												{level.voidStatus === 1 ? 'Aktifkan' : 'Nonaktifkan'}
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
									<td colspan="4" class="px-5 py-10 text-center text-sm text-muted-foreground md:px-6">
										Tidak ada level yang cocok.
									</td>
								</tr>
						{/each}
					</tbody>
				</table>
			</div>

			{#if data.pagination.totalPages > 1}
				<nav
					class="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 md:px-6"
					aria-label="Pagination level"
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
