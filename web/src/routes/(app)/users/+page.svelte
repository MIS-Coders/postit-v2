<script lang="ts">
	import PasswordStrength from '$lib/components/auth/password-strength.svelte';
	import UsersPagination from '$lib/components/users/users-pagination.svelte';
	import UsersSubnav from '$lib/components/users/users-subnav.svelte';
	import { cn } from '$lib/utils';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Swal from 'sweetalert2';
	import RiFilterLine from 'remixicon-svelte/icons/filter-2-line';
	import RiFilterOffLine from 'remixicon-svelte/icons/filter-off-line';
	import RiRotateLockFill from 'remixicon-svelte/icons/rotate-lock-fill';
	import RiEditLine from 'remixicon-svelte/icons/edit-line';

	let { data, form } = $props();

	let openRow = $state<{ id: string; panel: 'edit' | 'reset' } | null>(null);
	let newUserPassword = $state('');
	let resetPassword = $state('');
	let passwordCopied = $state(false);
	let filterOpen = $state(false);
	let searchQuery = $state('');

	const field =
		'mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary';

	$effect(() => {
		searchQuery = data.search;
	});

	function formattedDate(date: Date | string | null) {
		if (!date) return '-';
		return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(date));
	}

	function toggleRow(id: string, panel: 'edit' | 'reset') {
		openRow = openRow?.id === id && openRow.panel === panel ? null : { id, panel };
		resetPassword = panel === 'reset' && data.role === 'superadmin' ? temporaryPassword() : '';
		passwordCopied = false;
	}

	function temporaryPassword() {
		const required = [
			'ABCDEFGHJKLMNPQRSTUVWXYZ',
			'abcdefghijkmnopqrstuvwxyz',
			'23456789',
			'!@#$%&*?'
		];
		const all = required.join('');
		const randomIndex = (length: number) => {
			const values = new Uint32Array(1);
			crypto.getRandomValues(values);
			return values[0] % length;
		};
		const characters = required.map((set) => set[randomIndex(set.length)]);
		while (characters.length < 14) characters.push(all[randomIndex(all.length)]);
		for (let index = characters.length - 1; index > 0; index--) {
			const swap = randomIndex(index + 1);
			[characters[index], characters[swap]] = [characters[swap], characters[index]];
		}
		return characters.join('');
	}

	function regeneratePassword() {
		resetPassword = temporaryPassword();
		passwordCopied = false;
	}

	async function copyPassword() {
		await navigator.clipboard.writeText(resetPassword);
		passwordCopied = true;
	}

	function statusBadge(status: string | null | undefined) {
		if (status === 'inactive')
			return {
				label: 'Nonaktif',
				class: 'bg-red-100 text-red-800 border dark:bg-red-950 dark:text-red-300'
			};
		return {
			label: 'Aktif',
			class: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
		};
	}

	function pageHref(page: number) {
		const params = new URLSearchParams();
		if (searchQuery) params.set('q', searchQuery);
		if (data.roleFilter) params.set('role', data.roleFilter);
		if (data.statusFilter) params.set('status', data.statusFilter);
		if (data.deptFilter !== null && data.deptFilter !== undefined) {
			params.set('dept', String(data.deptFilter));
		}
		if (data.sbuFilter !== null && data.sbuFilter !== undefined) {
			params.set('sbu', String(data.sbuFilter));
		}
		params.set('page', String(page));
		return `?${params.toString()}`;
	}

	function searchUsers(event: Event) {
		const input = event.currentTarget;
		if (!(input instanceof HTMLInputElement) || !input.form) return;

		const params = new URLSearchParams();
		new FormData(input.form).forEach((value, key) => {
			if (typeof value === 'string') params.set(key, value);
		});
		params.set('page', '1');

		void goto(`?${params}`, { replaceState: true, keepFocus: true, noScroll: true });
	}

	function shortText(text: string) {
		const value = text.trim();

		const exceptions = [
			/^IK-Mutu$/i,
			/^IK-Lingkungan$/i,
			/^IK-K3$/i,
			/^PT Berlian Inti Mekar - Palembang$/i,
			/^PT Berlian Inti Mekar - Rengat$/i,
			/^PT Berlian Inti Mekar - Siak$/i
		];

		if (exceptions.some((pattern) => pattern.test(value))) {
			return value;
		}

		if (value.includes(' - ')) {
			return value.split(' - ')[0].trim();
		}

		return value;
	}
</script>

<svelte:head><title>Pengguna · PostIt</title></svelte:head>

<section class="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-10 md:py-8">
	<div class="mx-auto w-full max-w-6xl">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">Manajemen Pengguna</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				Tambah, ubah role, atau hapus akses pengguna PostIt.
			</p>
		</div>

		<UsersSubnav />

		{#if form?.error}
			<p
				class="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
			>
				{form.error}
			</p>
		{/if}

		{#if form?.success}
			<p
				class="mt-5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
			>
				{form.success}
			</p>
		{/if}

		<form
			method="POST"
			action="?/create"
			class="mt-6 rounded-2xl border bg-card p-5 md:p-6"
			use:enhance={async ({ formElement }) => {
				return async ({ result: serverResult, update }) => {
					// Update halaman untuk memuat ulang data terbaru
					await update();

					// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
					if (serverResult.type === 'success' || serverResult.type === 'redirect') {
						formElement.reset(); // Reset form setelah berhasil submit
						Swal.fire({
							title: 'Berhasil!',
							text: `Data Pengguna berhasil ditambahkan.`,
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
							text: 'Terjadi kesalahan saat menambahkan data pengguna.',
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
			<h2 class="font-semibold">Tambah pengguna</h2>
			<p class="mt-2 text-xs text-muted-foreground">
				Pengguna wajib membuat password sendiri saat login pertama.
			</p>
			<div class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-6">
				<label class="text-sm font-medium">NIK<input class={field} name="nik" required /></label>
				<label class="text-sm font-medium"
					>Nama<input class={field} name="name" autocomplete="name" required /></label
				>
				<label class="text-sm font-medium"
					>Username<input class={field} name="username" autocomplete="username" required /></label
				>
				<label class="text-sm font-medium"
					>Email<input
						class={field}
						name="email"
						type="email"
						autocomplete="email"
						required
					/></label
				>
				<label class="text-sm font-medium"
					>Bisnis Unit
					<select class={field} name="sbuId" required>
						<option value="">Pilih Bisnis Unit</option>
						{#each data.sbus as sbu}<option value={sbu.id}>{sbu.namaSbu}</option>{/each}
					</select>
				</label>
				<label class="text-sm font-medium"
					>Departement
					<select class={field} name="departementId" required>
						<option value="">Pilih departement</option>
						{#each data.departments as department}<option value={department.id}
								>{department.namaDepartement}</option
							>{/each}
					</select>
				</label>
				<label class="text-sm font-medium"
					>Jabatan
					<select class={field} name="levelId" required>
						<option value="">Pilih jabatan</option>
						{#each data.levels as level}<option value={level.id}>{level.namaLevel}</option>{/each}
					</select>
				</label>
				<label class="text-sm font-medium"
					>Role
					<select class={field} name="role" value="user">
						{#each data.assignableRoles as role}<option value={role}>{role}</option>{/each}
					</select>
				</label>
				<label class="text-sm font-medium"
					>Password awal<input
						class={field}
						name="password"
						type="password"
						minlength="8"
						autocomplete="new-password"
						aria-describedby="new-user-password-strength"
						bind:value={newUserPassword}
						required
					/></label
				>
				<!-- indikator di samping kolom password, mengisi sisa baris -->
				<PasswordStrength
					id="new-user-password-strength"
					password={newUserPassword}
					class="md:pt-6 xl:col-span-3"
				/>
			</div>
			<button
				class="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
				type="submit">Tambah pengguna</button
			>
		</form>

		<div class="mt-6 rounded-2xl border bg-card">
			<div
				class="flex flex-col gap-3 border-b px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6"
			>
				<div>
					<h2 class="font-semibold">Daftar pengguna</h2>
					<p class="mt-0.5 text-xs text-muted-foreground">
						{data.pagination.total} pengguna ditemukan
					</p>
				</div>
				<form method="GET" class="flex w-full flex-wrap gap-2 md:w-auto md:flex-nowrap">
					<input
						class="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary md:w-64"
						name="q"
						bind:value={searchQuery}
						placeholder="Cari nama, username, email, nik…"
						oninput={searchUsers}
					/>
					<details class="relative shrink-0" bind:open={filterOpen}>
						<summary
							class="flex h-full cursor-pointer list-none items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm font-medium transition hover:bg-muted"
						>
							{#if filterOpen}
								<RiFilterOffLine class="size-4" />
							{:else}
								<RiFilterLine class="size-4" />
							{/if}
							Filter
							{#if data.roleFilter || data.statusFilter || data.deptFilter || data.sbuFilter}
								<span class="rounded-full bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">
									{[data.roleFilter, data.statusFilter, data.deptFilter, data.sbuFilter].filter(
										Boolean
									).length}
								</span>
							{/if}
						</summary>
						<div
							class="absolute top-full right-auto left-0 z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border p-4 shadow-lg md:right-0 md:left-auto backdrop-blur-md"
						>
							<div class="grid gap-3">
								<label class="text-sm font-medium">
									Departemen
									<select class={field} name="dept" value={String(data.deptFilter ?? '')}>
										<option value="">Semua departemen</option>
										{#each data.departments as department}
											<option value={String(department.id)}>
												{shortText(department.namaDepartement)}
											</option>
										{/each}
									</select>
								</label>
								<label class="text-sm font-medium">
									SBU
									<select class={field} name="sbu" value={String(data.sbuFilter ?? '')}>
										<option value="">Semua SBU</option>
										{#each data.sbus as sbu}
											<option value={String(sbu.id)}>
												{shortText(sbu.namaSbu ?? '')}
											</option>
										{/each}
									</select>
								</label>
								<div class="grid gap-3 md:grid-cols-2">
									<label class="text-sm font-medium">
										Status
										<select class={field} name="status" value={data.statusFilter ?? ''}>
											<option value="">Semua status</option>
											{#each data.allStatus as status}
												<option value={status}>
													{status === 'active' ? 'Aktif' : 'Nonaktif'}
												</option>
											{/each}
										</select>
									</label>
									<label class="text-sm font-medium">
										Role
										<select class={field} name="role" value={data.roleFilter ?? ''}>
											<option value="">Semua role</option>
											{#each data.allRoles as role}<option value={role}>{role}</option>{/each}
										</select>
									</label>
								</div>
							</div>
							<div class="mt-4 flex items-center justify-between">
								<button
									class="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
									type="submit"
									onclick={() => (filterOpen = false)}>Terapkan</button
								>
							</div>
						</div>
					</details>
					<!-- <button
						class="rounded-lg border px-3 py-2 text-sm font-medium transition hover:bg-muted"
						type="submit">Cari</button
					> -->
					{#if data.search || data.roleFilter || data.statusFilter || data.deptFilter || data.sbuFilter}
						<a
							class="rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
							href="?" onclick={() => (filterOpen = false)}>Reset</a
						>
					{:else}
						<span></span>
					{/if}
				</form>
			</div>
			<div class="overflow-x-auto bg-card">
				<table class="w-full bg-card text-left text-sm">
					<thead class="border-b bg-muted text-xs text-muted-foreground">
						<tr>
							<th class="px-5 py-3 font-medium md:pl-6">Pengguna</th>
							<th class="px-3 py-3 font-medium sr-only md:not-sr-only">NIK</th>
							<th class="px-3 py-3 font-medium sr-only md:not-sr-only">SBU</th>
							<th class="px-3 py-3 font-medium sr-only md:not-sr-only">Departement</th>
							<th class="px-3 py-3 font-medium sr-only md:not-sr-only">Jabatan</th>
							<th class="px-3 py-3 font-medium sr-only md:not-sr-only">Role</th>
							<th class="px-3 py-3 font-medium">Status</th>
							<th class="px-3 py-3 font-medium sr-only md:not-sr-only">Dibuat</th>
							<th class="px-5 py-3 text-right font-medium md:pr-6">Aksi</th>
						</tr>
					</thead>
					<tbody class="divide-y">
						{#each data.users as account (account.id)}
							{@const status = statusBadge(account.accountStatus)}
							{@const isOpen = openRow?.id === account.id}
							<tr class={['bg-card transition hover:bg-muted', isOpen && 'bg-muted']}>
								<td class="px-5 py-3 md:pl-6">
									<p class="font-medium">{account.name}</p>
									<p class="text-xs text-muted-foreground">
										{account.username ?? '-'}<span class='not-sr-only md:sr-only'> · {account.department ?? '-'} </span>
										<span class='sr-only md:not-sr-only'> · {account.email}</span>
									</p>
								</td>
								<td class="px-3 py-3 tabular-nums sr-only md:not-sr-only">{account.nik ?? '-'}</td>
								<td class="px-3 py-3 sr-only md:not-sr-only">{account.sbu ?? '-'}</td>
								<td class="px-3 py-3 sr-only md:not-sr-only">{account.department ?? '-'}</td>
								<td class="px-3 py-3 sr-only md:not-sr-only">{account.level ?? '-'}</td>
								<td class="px-3 py-3 sr-only md:not-sr-only">
									<span class="rounded-md border bg-background px-2 py-0.5 text-xs font-medium"
										>{account.role}</span
									>
								</td>
								<td class="px-3 py-3">
									<span class={['rounded-md px-2 py-0.5 text-xs font-medium', status.class]}
										>{status.label}</span
									>
								</td>
								<td class="px-3 py-3 whitespace-nowrap text-muted-foreground sr-only md:not-sr-only"
									>{formattedDate(account.inputDate)}</td
								>
								<td class="px-5 py-3 md:pr-6">
									<div class="flex items-center justify-end gap-3 text-xs whitespace-nowrap">
										<button
											class={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-lg md:size-auto md:px-4 md:py-2 text-sm font-medium transition', 'bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-400')}
											type="button"
											aria-expanded={isOpen && openRow?.panel === 'edit'}
											onclick={() => toggleRow(account.id, 'edit')}><RiEditLine class="inline size-4 md:hidden" /><span class="hidden md:inline">Edit</span></button
										>
										{#if account.id !== data.userId}
											<button
												class={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-lg md:size-auto md:px-4 md:py-2 text-sm font-medium transition', 'bg-destructive/10 text-destructive hover:bg-destructive/20 dark:text-destructive-400')}
												type="button"
												aria-expanded={isOpen && openRow?.panel === 'reset'}
												onclick={() => toggleRow(account.id, 'reset')}><RiRotateLockFill class="inline size-4 md:hidden" /><span class="hidden md:inline">Reset password</span></button
											>
										{:else}
											<span class="text-muted-foreground">Akun Anda</span>
										{/if}
									</div>
								</td>
							</tr>
							{#if isOpen && openRow?.panel === 'edit'}
								<tr class="bg-muted">
									<td colspan="9" class="px-5 pt-1 pb-5 md:px-6">
										<form
											method="POST"
											action="?/update"
											id="userForm"
											class="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2 md:items-end xl:grid-cols-5"
											use:enhance={async ({}) => {
												return async ({ result: serverResult, update }) => {
													// Update halaman untuk memuat ulang data terbaru
													await update();

													// Tampilkan pesan sukses jika respons dari server adalah success atau redirect
													if (serverResult.type === 'success' || serverResult.type === 'redirect') {
														Swal.fire({
															title: 'Berhasil!',
															text: `Data Pengguna ${account.name} berhasil diubah.`,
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
														openRow = null;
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
														openRow = null;
													}
												};
											}}
										>
											<input type="hidden" name="userId" value={account.id} />
											<label class="text-sm font-medium"
												>NIK<input class={field} name="nik" value={account.nik} required /></label
											>
											<label class="text-sm font-medium"
												>Nama<input
													class={field}
													name="name"
													value={account.name}
													required
												/></label
											>
											<label class="text-sm font-medium"
												>Username<input
													class={field}
													name="username"
													value={account.username ?? ''}
													required
												/></label
											>
											<label class="text-sm font-medium"
												>SBU
												<select class={field} name="sbuId" value={account.sbuId ?? ''} required>
													<option value="">Pilih SBU</option>
													{#each data.sbus as sbu}<option value={sbu.id}>{sbu.namaSbu}</option
														>{/each}
												</select>
											</label>
											<label class="text-sm font-medium"
												>Departement
												<select
													class={field}
													name="departementId"
													value={account.departmentId ?? ''}
													required
												>
													<option value="">Pilih departement</option>
													{#each data.departments as department}<option value={department.id}
															>{department.namaDepartement}</option
														>{/each}
												</select>
											</label>
											<label class="text-sm font-medium"
												>Jabatan
												<select class={field} name="levelId" value={account.levelId ?? ''} required>
													<option value="">Pilih jabatan</option>
													{#each data.levels as level}<option value={level.id}
															>{level.namaLevel}</option
														>{/each}
												</select>
											</label>
											<label class="text-sm font-medium"
												>Email<input
													class={`${field} text-muted-foreground`}
													value={account.email}
													disabled
												/></label
											>
											<label class="text-sm font-medium"
												>Role
												{#if account.id === data.userId}
													<input name="role" type="hidden" value={account.role} />
													<select class={field} value={account.role} disabled>
														{#each data.assignableRoles as role}<option value={role}>{role}</option
															>{/each}
													</select>
												{:else}
													<select class={field} name="role" value={account.role}>
														{#each data.assignableRoles as role}<option value={role}>{role}</option
															>{/each}
													</select>
												{/if}
											</label>
										</form>

										<div class="mt-4 flex items-center gap-2 md:col-span-2 xl:col-span-5">
											<button
												class="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
												type="submit"
												form="userForm">Simpan</button
											>
											<button
												class="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
												type="button"
												onclick={() => (openRow = null)}>Batal</button
											>
											<!-- {#if account.id !== data.userId}
													<button
														class="ml-auto rounded-lg px-4 py-2 text-sm font-medium text-destructive transition hover:underline"
														type="submit"
														formaction="?/delete"
														formnovalidate
														onclick={(event) => {
															if (!confirm(`Yakin ingin menghapus pengguna "${account.name}"?`)) {
																event.preventDefault();
															}
														}}>Hapus pengguna</button
													>
												{/if} -->

											{#if account.id !== data.userId}
												<form
													method="POST"
													action="?/toggleStatus"
													class="contents"
													use:enhance={async ({ cancel }) => {
														const result = await Swal.fire({
															text: `Yakin ingin ${account.voidStatus === 1 ? 'mengaktifkan' : 'menonaktifkan'} pengguna "${account.name}"?`,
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
															if (
																serverResult.type === 'success' ||
																serverResult.type === 'redirect'
															) {
																Swal.fire({
																	title: 'Berhasil!',
																	text: `Pengguna berhasil ${account.voidStatus === 1 ? 'dinonaktifkan' : 'diaktifkan'}.`,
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
																openRow = null;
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
																openRow = null;
															}
														};
													}}
												>
													<input type="hidden" name="userId" value={account.id} />
													<input
														type="hidden"
														name="status"
														value={account.voidStatus === 1 ? '1' : '0'}
													/>
													<button
														class={cn(
															'ml-auto rounded-lg px-4 py-2 text-sm font-medium transition',
															account.voidStatus === 0
																? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
																: 'bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-400'
														)}
														type="submit"
														formnovalidate
													>
														{account.voidStatus === 1 ? 'Aktifkan' : 'Nonaktifkan'}
													</button>
												</form>
											{/if}
										</div>
									</td>
								</tr>
							{:else if isOpen && openRow?.panel === 'reset'}
								<tr class="bg-muted">
									<td colspan="9" class="px-5 pt-1 pb-5 md:px-6">
										<form
											method="POST"
											action="?/resetPassword"
											class="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-[20rem_minmax(0,1fr)] md:gap-x-6"
										>
											<input type="hidden" name="userId" value={account.id} />
											<label class="text-sm font-medium">
												Password sementara untuk {account.name}
												<div class="mt-1 flex gap-2">
													<input
														class="w-full rounded-lg border bg-background px-3 py-2 font-mono text-sm outline-none focus:border-primary"
														name="password"
														type={data.role === 'superadmin' ? 'text' : 'password'}
														minlength="8"
														autocomplete="new-password"
														aria-describedby="reset-password-strength"
														bind:value={resetPassword}
														readonly={data.role === 'superadmin'}
														required
													/>
													{#if data.role === 'superadmin'}
														<button
															class="rounded-lg border px-3 py-2 text-xs font-medium transition hover:bg-muted"
															type="button"
															onclick={copyPassword}>{passwordCopied ? 'Tersalin' : 'Salin'}</button
														>
													{/if}
												</div>
											</label>
											<PasswordStrength
												id="reset-password-strength"
												password={resetPassword}
												class="md:pt-6"
											/>
											<p class="text-xs text-muted-foreground md:self-center">
												{#if data.role === 'superadmin'}
													Password lama tidak dapat dilihat. Salin password sementara ini dan
													berikan kepada pengguna.
												{:else}
													Sesi pengguna akan diakhiri dan ia wajib membuat password baru saat login
													berikutnya.
												{/if}
											</p>
											<div class="flex gap-2 md:justify-end">
												{#if data.role === 'superadmin'}
													<button
														class="rounded-lg border px-4 py-2 text-sm font-medium transition hover:bg-muted"
														type="button"
														onclick={regeneratePassword}>Buat ulang</button
													>
												{/if}
												<button
													class="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
													type="button"
													onclick={() => (openRow = null)}>Batal</button
												>
												<button
													class="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
													type="submit">Reset password</button
												>
											</div>
										</form>
									</td>
								</tr>
							{/if}
						{:else}
							<tr class="bg-card">
								<td colspan="9" class="px-5 py-10 text-center text-sm text-muted-foreground">
									Tidak ada pengguna yang cocok.
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<UsersPagination
				page={data.pagination.page}
				totalPages={data.pagination.totalPages}
				href={pageHref}
			/>
		</div>
	</div>
</section>
