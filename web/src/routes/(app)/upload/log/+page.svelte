<script lang="ts">
	import RiHistoryLine from 'remixicon-svelte/icons/history-line';

	import UploadSubnav from '$lib/components/upload/upload-subnav.svelte';

	let { data } = $props();

	const actionLabels: Record<string, string> = {
		upload: 'Upload',
		edit: 'Edit',
		delete: 'Hapus',
		revision: 'Jadwal revisi',
		cancel_revision: 'Batal revisi',
		hide: 'Jadwal sembunyikan',
		unhide: 'Batal sembunyikan'
	};

	let logFilter = $state('all');
	let logSearch = $state('');
	let filteredLogs = $derived(
		data.logs.filter((log) => {
			const matchesAction =
				logFilter === 'all' || (logFilter === 'pdf' ? log.pdfReplaced : log.action === logFilter);
			const states = [log.before, log.after].filter((s) => s !== null);
			const text = [
				...states.flatMap((s) => [s.nama_dokumen, s.no_dokumen]),
				log.actor.name,
				log.actor.role
			]
				.join(' ')
				.toLowerCase();
			return matchesAction && text.includes(logSearch.trim().toLowerCase());
		})
	);

	const field =
		'mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary';
</script>

<svelte:head><title>Log Aktivitas MS · PostIt</title></svelte:head>

<section class="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-10 md:py-8">
	<div class="mx-auto max-w-6xl">
		<div class="flex items-start gap-3">
			<span
				class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
			>
				<RiHistoryLine class="size-5" />
			</span>
			<div>
				<h1 class="text-2xl font-semibold tracking-tight">Log Aktivitas MS</h1>
				<p class="mt-1 text-sm text-muted-foreground">
					Riwayat upload, edit, dan hapus dokumen. Waktu ditampilkan dalam WIB.
				</p>
			</div>
		</div>

		<UploadSubnav />

		<div class="mt-3 rounded-2xl border bg-card p-5 md:p-6">
			<div class="flex flex-wrap gap-3">
				<input
					class={field}
					style="flex:1"
					aria-label="Cari log"
					placeholder="Cari nama / nomor dokumen / pengguna"
					bind:value={logSearch}
				/>
				<select class={field} style="width:auto" aria-label="Jenis aksi" bind:value={logFilter}
					><option value="all">Semua aksi</option
					>{#each Object.entries(actionLabels) as [value, label] (value)}<option {value}
							>{label}</option
						>{#if value === 'edit'}<option value="pdf">Ganti PDF</option>{/if}{/each}</select
				>
			</div>
			{#if data.logs.length}<p class="mt-2 text-xs text-muted-foreground">
					Menampilkan {filteredLogs.length} dari {data.logs.length} aktivitas.
				</p>{/if}
			<div class="mt-4 space-y-3 md:hidden">
				{#each filteredLogs as log (log.id)}
					<article class="rounded-lg border bg-background p-4">
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<h2 class="break-words font-medium">
									{(log.after ?? log.before)?.nama_dokumen ?? 'Dokumen'}
								</h2>
								<p class="mt-1 text-xs text-muted-foreground">
									{log.actor.name} ({log.actor.role}) · {new Intl.DateTimeFormat('id-ID', {
										dateStyle: 'medium',
										timeStyle: 'medium',
										timeZone: 'Asia/Jakarta'
									}).format(new Date(log.at))} WIB
								</p>
							</div>
							<span class="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs">
								{actionLabels[log.action] ?? log.action}
							</span>
						</div>
						{#if log.pdfReplaced}
							<p class="mt-2 text-xs text-muted-foreground">File PDF diganti.</p>
						{/if}
						<div class="mt-3 grid gap-2">
							{#each [log.before, log.after] as state, index}
								<div class="rounded-lg bg-muted/40 p-3 text-sm">
									<p class="font-medium">{index === 0 ? 'Sebelum' : 'Sesudah'}</p>
									{#if state}
										<p class="mt-1 break-words">
											{state.nama_dokumen} · {state.no_dokumen}
										</p>
										<p class="mt-1 text-xs text-muted-foreground">
											Rev. {state.no_rev} · {state.type_doc} · Departemen #{state.departement_id}
										</p>
										<p class="mt-1 text-xs text-muted-foreground">
											Berlaku: {state.tgl_berlaku ?? '-'} · Disembunyikan: {state.tgl_hide ?? '-'}
										</p>
									{:else}
										<p class="mt-1">—</p>
									{/if}
								</div>
							{/each}
						</div>
					</article>
				{/each}
			</div>
			<div class="mt-4 hidden overflow-x-auto rounded-lg border bg-card md:block">
				<table class="w-full bg-card text-left text-sm">
					<thead class="border-b bg-muted text-xs text-muted-foreground">
						<tr>
							<th class="p-3">Nama Dokumen</th>
							<th class="p-3">Aksi</th>
							<th class="p-3 text-center">Detail Perubahan</th>
						</tr>
					</thead>
					<tbody>
						{#each filteredLogs as log (log.id)}
							<tr class="py-3 text-sm">
								<td class='min-w-0 p-3'> 
									{(log.after ?? log.before)?.nama_dokumen}
									<div class="mt-1 text-xs text-muted-foreground">
										{log.actor.name} ({log.actor.role}) · {new Intl.DateTimeFormat('id-ID', {
											dateStyle: 'medium',
											timeStyle: 'medium',
											timeZone: 'Asia/Jakarta'
										}).format(new Date(log.at))} WIB
									</div>
								</td>
								<td class='min-w-0 p-3'>
									{actionLabels[log.action] ?? log.action}
									{#if log.pdfReplaced}<p class="mt-1 text-xs text-muted-foreground">
										File PDF diganti.
									</p>{/if}
								</td>
								<td class='mt-2 grid gap-2 sm:grid-cols-2'>
									{#each [log.before, log.after] as state, index}<div
										class="rounded-lg bg-muted/40 p-3"
									>
										<p class="font-medium">{index === 0 ? 'Sebelum' : 'Sesudah'}</p>
										{#if state}<p>{state.nama_dokumen} · {state.no_dokumen}</p>
											<p>
												Rev. {state.no_rev} · {state.type_doc} · Departemen #{state.departement_id}
											</p>
											<p>
												Berlaku: {state.tgl_berlaku ?? '-'} · Disembunyikan: {state.tgl_hide ?? '-'}
											</p>{:else}<p>—</p>{/if}
									</div>{/each}
								</td>
							</tr>
					    {/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</section>
