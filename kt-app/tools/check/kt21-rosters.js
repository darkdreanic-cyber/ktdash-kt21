// Run in the old Kill Team 2021 page rosters.html (page.evaluate, or --script of store.mjs dump): one filled roster for every kill team of
// the site, named after its ids ("IMP KAS"), made by the site's own "fill my team". Gives { "IMP-KAS": <roster id>, ... }.
// The operatives are numbered and named by their type, so two builds get the same words; the ids and the date of each roster differ on every run.
(() => {
	const ids = {};
	for (const { factionid, killteamid } of KT21DATA.killteams) {
		const made = KTLocal.handle('POST', 'api/roster.php', JSON.stringify({ rostername: `${factionid} ${killteamid}`, factionid, killteamid }));
		const rosterid = made.body.rosterid || JSON.parse(made.body).rosterid;
		const ops = KTFill.starter(factionid, killteamid).parts.flatMap((p) => p.ops);
		if (!ops.length) throw new Error(`kt21-rosters.js: no operatives for ${factionid} ${killteamid}`);
		KTLocal.addOperatives(rosterid, ops.map((o, i) => ({ rosterid, factionid, killteamid, fireteamid: o.op.fireteamid, opid: o.op.opid, opname: `${i + 1} ${o.op.opname}`, wepids: o.weapons.map((w) => w.wepid).join(','), eqids: '', notes: '' })));
		ids[`${factionid}-${killteamid}`] = rosterid;
	}
	return ids;
})();
