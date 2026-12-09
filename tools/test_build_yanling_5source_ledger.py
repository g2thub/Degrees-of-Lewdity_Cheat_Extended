#!/usr/bin/env python3
"""Behavioral unit tests for tools/build_yanling_5source_ledger.py."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import build_yanling_5source_ledger as builder


def _write(base: Path, rel: str, content: str) -> None:
    target = base / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("w", encoding="utf-8", newline="\n") as fh:
        fh.write(content)


def _create_mini_dol_tree(root: Path) -> None:
    """Create a self-contained synthetic DoL 0.5.13.8 source tree covering all 5 sources."""
    # Source 1: engine/rendering plumbing, empty stub, and real gameplay files
    _write(root, "game/dummy.twee", ":: dummy\n/* placeholder */\n")
    _write(root, "game/00-framework-tools/alias.js", "// engine helper\n")
    _write(root, "game/03-JavaScript/05-renderer/00-canvasmodel.js", "// renderer\n")
    _write(root, "game/03-JavaScript/bedroom-pills.js", "// pills\n")
    _write(root, "game/overworld-town/scav-residential/main.twee", "")
    _write(root, "game/overworld-forest/loc-lake/underwater.twee", ":: Lake Ruin Box\n")
    _write(root, "game/overworld-town/loc-prison/main.twee", ":: Prison Cell\n")
    _write(root, "game/overworld-town/loc-school/main.twee", ":: School Front Courtyard\n")
    _write(root, "game/special-fishing/main.twee", ":: Fishing\n")

    # Source 2: journal.twee + questmarkers.js
    _write(
        root,
        "game/base-system/overlays/journal.twee",
        """:: Widgets Journal [widget]
<<widget "journal">>
\t<h1 class="header gold bold">Hopeless Cycle</h1>
\t<h1 class="header gold bold">Time-Sensitive</h1>
\t<h1 class="header gold bold">Reminders</h1>
\t<h1 class="header gold bold">Inventory</h1>
\t<h1 class="header gold bold">Gardens</h1>
\t<h1 class="header gold bold">Collectibles</h1>
<</widget>>
""",
    )
    _write(
        root,
        "game/base-system/questmarkers.js",
        """const events = [
\t{
\t\tname: "school day",
\t\tcondition() { return true; },
\t\tstarthour: 8,
\t\tendhour: 14,
\t\tpriority: 5,
\t\ttext: "<<schoolday>>",
\t},
\t{
\t\tname: "no school",
\t\tcondition() { return true; },
\t\ttext: "There's no school tomorrow.",
\t\tpriority: 0,
\t},
\t{
\t\tname: "smugglers",
\t\tcondition() { return V.smuggler_known === 1; },
\t\tstarthour: 21,
\t\tendhour: 24,
\t\tpriority: 5,
\t\ttext: "Smugglers tonight.",
\t},
];
setup.events = events;
""",
    )

    # Source 3: debug-menu.js + cheats.twee
    _write(
        root,
        "game/03-JavaScript/debug-menu.js",
        """const stayOnPassageFn = function () { return V.passage; };
setup.debugMenu = { cacheDebugDiv: {} };
setup.debugMenu.eventList = {
\tMain: [
\t\t{
\t\t\tlink: [`Home`, `Bedroom`],
\t\t\twidgets: [`<<endcombat>>`],
\t\t},
\t\t{
\t\t\ttext_only: "\\n",
\t\t},
\t\t{
\t\t\tlink: [`CanvasModel Example`, `CanvasModel Example`],
\t\t\twidgets: [``],
\t\t},
\t],
\tEvents: [
\t\t{
\t\t\tlink: [`Summon the Wraith`, `Wraith Test Start`],
\t\t\twidgets: [`<<endcombat>>`, `<<run Time.timeTravel(new DateTime(Time.year, Time.month, 30, 21))>>`],
\t\t},
\t\t{
\t\t\tlink: [`School Start`, `Oxford Street`],
\t\t\twidgets: [`<<pass 1 day>>`],
\t\t},
\t\t{
\t\t\tlink: [`Put Whitney in the Pillory`, stayOnPassageFn],
\t\t\twidgets: [`<<imprison_whitney>>`],
\t\t},
\t],
\tCharacter: [
\t\t{
\t\t\tlink: [`Unlock all pills`, stayOnPassageFn],
\t\t\twidgets: [`<<run window.getAllPills()>>`],
\t\t},
\t\t{
\t\t\tlink: [`All Fame Up`, stayOnPassageFn],
\t\t\twidgets: [`<<famepregnancy 1000>>`],
\t\t},
\t\t{
\t\t\tlink: [() => `Set all pregnancy events to next `, stayOnPassageFn],
\t\t\twidgets: [`<<set _pregnancy to $sexStats.anus.pregnancy>>`],
\t\t},
\t],
\tFavourites: [],
};
""",
    )
    _write(
        root,
        "game/base-system/overlays/cheats.twee",
        """:: Cheats [widget]
<<widget "cheats-characterStats">>
\t<div class="settingsHeader options">Player</div>
\t<span class="gold">State</span>
\t<div class="settingsHeader options">Fame</div>
\t<span class="gold">Negative Fame</span>
\t<span class="gold">Positive Fame</span>
\t<span class="gold">Crime</span>
<</widget>>
<<widget "cheats-npcs">>
\t<div class="settingsHeader options">Primary Relationships</div>
\t<div class="settingsHeader options">Reputation</div>
\t<span class="gold">Farm Status</span>
\t<span class="gold">Farm Progress</span>
\t<span class="gold">Wolf Pack</span>
\t<span class="gold">School</span>
\t<span class="gold">Asylum</span>
\t<span class="gold">Prison</span>
\t<span class="gold">Docks</span>
\t<span class="gold">Pirates</span>
\t<span class="gold">Pound</span>
\t<span class="gold">Orphanage</span>
<</widget>>
""",
    )

    # Source 4: feats.js (active + commented-out stub)
    _write(
        root,
        "game/04-Variables/feats.js",
        """setup.feats = {
\t"Locked In Gold": {
\t\ttitle: "Locked In Gold",
\t\tdesc: "Won't protect you from frustration.",
\t\tdifficulty: 2,
\t\tseries: "",
\t\tfilter: ["All", "Discoveries-Other"],
\t\thint: "Hint: Better to lock it away than lose it.",
\t},
\t/* "Broken Dam":{ //Not in the code right now
\t\ttitle: "Broken Dam",
\t\tdesc: "Get impregnated thanks to a broken condom.",
\t\tdifficulty: 2,
\t\tseries: "",
\t\tfilter: ["All", "Pregnancy"],
\t\thint: "Hint: ."
\t}, */
\t/* "Seed Spreader":{  ToDo: Pregnancy: uncomment once you can impregnate more that 3 named npc's
\t\ttitle: "Seed Spreader",
\t\tdesc: "Impregnate three NPCs in a single day.",
\t\tdifficulty: 1,
\t\tseries: "",
\t\tfilter: ["All", "Pregnancy"],
\t\thint: "Hint: ."
\t}, */
\t"Robin the Lover": {
\t\ttitle: "Robin the Lover",
\t\tdesc: "You gave your virginity to them.",
\t\tdifficulty: 1,
\t\tseries: "",
\t\tfilter: ["All", "Social"],
\t},
};
""",
    )

    # Source 5: characters (variables-static.twee + npcNamed.twee) & antiques (museumAntiques.twee)
    _write(
        root,
        "game/04-Variables/variables-static.twee",
        """:: Widgets variablesStatic [widget]
<<widget "variablesStatic">>
\t<<set setup.NPCNameList = ["Robin","Bailey"]>>
\t<<set setup.loveInterestNpc = ["Robin"]>>
\t<<set setup.loveAlias to {
\t\t"Robin": () => "Love",
\t\t"Bailey": () => "Respect",
\t\t"hacker": () => "Respect"
\t}>>
\t<<set setup.perName to {
\t\t"hacker": () => V.per_npc["hacker"]?.name_known is 1 ? V.mickeyName : "Mickey"
\t}>>
<</widget>>
""",
    )
    _write(
        root,
        "game/04-Variables/npcNamed.twee",
        """:: npcNamed [widget]
<<widget "npcNamed">>
\t<<set _tit to ["orphan", "caretaker"]>>
\t<<set _tpe to ["human", "human"]>>
<</widget>>
""",
    )
    _write(
        root,
        "game/overworld-town/loc-museum/museumAntiques.twee",
        """:: MuseumAntiques [widget]
<<widget "museumAntiqueText">>
\t\t<<set _museumAntiqueText to {
\t\t\t"antiquegoldchastitybelt":{
\t\t\t\tmuseum: "The gold chastity belt rests on a pillow.",
\t\t\t\tname: "Golden Chastity Belt",
\t\t\t\tjournalName: "Golden chastity belt",
\t\t\t\ticon: "antiques/antique-chastity.png"
\t\t\t},
\t\t\t"antiquebox":{
\t\t\t\tmuseum: "The ivory box sits on a pedestal.",
\t\t\t\tname: "Waterlogged Ivory Box",
\t\t\t\tjournalName: "Ivory jewellery case",
\t\t\t\ticon: "antiques/antique-ivory-box.png"
\t\t\t}
\t\t}>>
<</widget>>
<<widget "museumPaintingText">>
\t\t<<set _museumPaintingText to {
\t\t\t"paintingsnake":{
\t\t\t\tname: "Hopeless Cycle",
\t\t\t\tjournalName: "Snake painting",
\t\t\t\tinlineFull: "painting-snake.png"
\t\t\t}
\t\t}>>
<</widget>>
""",
    )


class BuildYanling5SourceLedgerTests(unittest.TestCase):
    def test_builds_all_5_sources_with_zero_unregistered_items(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _create_mini_dol_tree(root)

            ledger = builder.build_ledger(root, dol_commit="fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad")

            self.assertEqual(ledger["schemaVersion"], 1)
            self.assertEqual(ledger["dolVersion"], "0.5.13.8")
            self.assertEqual(ledger["summary"]["unregisteredItems"], 0)
            self.assertEqual(len(ledger["domains"]), 13)

            # Source 1: dirs & files
            dirs = {d["path"]: d for d in ledger["sources"]["game_files"]["directories"]}
            files = {f["path"]: f for f in ledger["sources"]["game_files"]["files"]}
            self.assertEqual(dirs["00-framework-tools"]["status"], "excluded")
            self.assertEqual(dirs["00-framework-tools"]["excludeCategory"], "engine_plumbing")
            self.assertEqual(dirs["03-JavaScript/05-renderer"]["status"], "excluded")
            self.assertEqual(dirs["03-JavaScript/05-renderer"]["excludeCategory"], "rendering_plumbing")
            self.assertEqual(dirs["overworld-town/scav-residential"]["status"], "excluded")
            self.assertEqual(dirs["overworld-town/scav-residential"]["excludeCategory"], "empty_stub")
            self.assertEqual(files["overworld-town/scav-residential/main.twee"]["status"], "excluded")
            self.assertEqual(files["overworld-forest/loc-lake/underwater.twee"]["status"], "mapped")
            self.assertEqual(files["overworld-forest/loc-lake/underwater.twee"]["domainId"], "D05")
            self.assertEqual(files["overworld-town/loc-prison/main.twee"]["domainId"], "D11")
            self.assertEqual(files["special-fishing/main.twee"]["domainId"], "D06")
            self.assertEqual(files["03-JavaScript/bedroom-pills.js"]["domainId"], "D01")

            # Source 2: journal & quests
            jsecs = {j["title"]: j for j in ledger["sources"]["journal_and_quests"]["journalSections"]}
            self.assertEqual(len(jsecs), 6)
            self.assertEqual(jsecs["Time-Sensitive"]["sectionGroup"], "core")
            self.assertEqual(jsecs["Hopeless Cycle"]["domainId"], "D05")
            qms = {q["name"]: q for q in ledger["sources"]["journal_and_quests"]["questReminders"]}
            self.assertEqual(len(qms), 3)
            self.assertEqual(qms["smugglers"]["domainId"], "D10")
            self.assertTrue(qms["no school"]["isFallback"])

            # Source 3: debug menu (text_only skipped) & cheats (9 regional reputations)
            dbg = {d["label"]: d for d in ledger["sources"]["debug_and_cheats"]["debugMenuEntries"]}
            self.assertEqual(len(dbg), 8)
            self.assertEqual(dbg["CanvasModel Example"]["status"], "excluded")
            self.assertEqual(dbg["CanvasModel Example"]["excludeCategory"], "rendering_plumbing")
            self.assertEqual(dbg["Unlock all pills"]["status"], "mapped")
            self.assertEqual(dbg["Unlock all pills"]["domainId"], "D01")
            self.assertEqual(dbg["Summon the Wraith"]["domainId"], "D04")
            self.assertEqual(dbg["School Start"]["domainId"], "D08")
            self.assertEqual(dbg["Put Whitney in the Pillory"]["domainId"], "D10")
            self.assertEqual(dbg["All Fame Up"]["domainId"], "D07")
            self.assertIn("Set all pregnancy events to next", dbg)
            self.assertEqual(dbg["Set all pregnancy events to next"]["domainId"], "D04")
            cheats = ledger["sources"]["debug_and_cheats"]["cheatSections"]
            rep_sections = [c for c in cheats if c["isRegionalReputation"]]
            self.assertEqual(len(rep_sections), 9)

            # Source 4: feats (active mapped, commented-out stubs excluded)
            feats = {f["featId"]: f for f in ledger["sources"]["feats"]["items"]}
            self.assertEqual(len(feats), 4)
            self.assertEqual(feats["Locked In Gold"]["status"], "mapped")
            self.assertEqual(feats["Locked In Gold"]["domainId"], "D05")
            self.assertEqual(feats["Robin the Lover"]["domainId"], "D12B")
            self.assertEqual(feats["Broken Dam"]["status"], "excluded")
            self.assertEqual(feats["Broken Dam"]["excludeCategory"], "empty_stub")
            self.assertEqual(feats["Seed Spreader"]["status"], "excluded")
            self.assertEqual(feats["Seed Spreader"]["excludeCategory"], "empty_stub")

            # Source 5: characters & antiques/paintings
            chars = {c["npcKey"]: c for c in ledger["sources"]["characters_and_antiques"]["characters"]}
            self.assertEqual(len(chars), 3)
            self.assertEqual(chars["Robin"]["characterType"], "named")
            self.assertTrue(chars["Robin"]["isLoveInterest"])
            self.assertEqual(chars["Robin"]["domainId"], "D12B")
            self.assertEqual(chars["hacker"]["characterType"], "persistent")
            self.assertEqual(chars["hacker"]["domainId"], "D12B")
            self.assertIn("D10", chars["hacker"]["secondaryDomainIds"])

            ants = {a["itemKey"]: a for a in ledger["sources"]["characters_and_antiques"]["antiques"]}
            self.assertEqual(len(ants), 2)
            self.assertEqual(ants["antiquegoldchastitybelt"]["domainId"], "D05")
            self.assertIn("D03", ants["antiquegoldchastitybelt"]["secondaryDomainIds"])
            paints = {p["itemKey"]: p for p in ledger["sources"]["characters_and_antiques"]["paintings"]}
            self.assertEqual(len(paints), 1)
            self.assertEqual(paints["paintingsnake"]["domainId"], "D05")

    def test_cli_generates_deterministic_lf_json_and_check_detects_drift(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "dol"
            out = Path(tmp) / "audit-5source-ledger.json"
            _create_mini_dol_tree(root)

            rc = builder.main([
                "--dol-root", str(root),
                "--output", str(out),
                "--dol-commit", "fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad",
            ])
            self.assertEqual(rc, 0)
            raw = out.read_bytes()
            self.assertNotIn(b"\r\n", raw)
            self.assertTrue(raw.endswith(b"\n"))

            # --check passes when up to date
            rc_ok = builder.main([
                "--dol-root", str(root),
                "--output", str(out),
                "--dol-commit", "fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad",
                "--check",
            ])
            self.assertEqual(rc_ok, 0)

            # Mutating output causes --check to fail
            parsed = json.loads(raw.decode("utf-8"))
            parsed["summary"]["totalItems"] = 999999
            with out.open("w", encoding="utf-8", newline="\n") as fh:
                fh.write(json.dumps(parsed) + "\n")
            rc_drift = builder.main([
                "--dol-root", str(root),
                "--output", str(out),
                "--dol-commit", "fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad",
                "--check",
            ])
            self.assertNotEqual(rc_drift, 0)

    def test_fails_closed_on_unclassified_game_directory(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _create_mini_dol_tree(root)
            _write(root, "game/overworld-town/loc-mystery-unclassified/main.twee", ":: Mystery\n")
            with self.assertRaises(ValueError):
                builder.build_ledger(root, dol_commit="fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad")


if __name__ == "__main__":
    unittest.main()
