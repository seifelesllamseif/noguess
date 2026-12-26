//! Over to nomiss and back: a guess stays one, and nobody's words are lost.
mod common;
use common::{Ours, all, put};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::fs;
use std::os::unix::fs::{PermissionsExt, symlink};
use std::path::{Path, PathBuf};

const PROBLEM: &str = "01-idea/problem.md";
const WHO: &str = "01-idea/target-audience.md";

fn lending(ours: &Ours) -> String {
    let id = ours.create("Lend tools");
    ours.change(&id, |idea| {
        idea["name"] = "Lend `it`".into();
        idea["open"] = json!([{ "q": "Who pays?", "how": "later" }]);
        let v = &mut idea["versions"][0];
        v["text"] = "Neighbours lend each other tools.\n\n## Not a heading: one building first.".into();
        v["sheet"] = json!({ "next": ["Ask five neighbours"], "points": [
            { "part": "problem", "text": "Tools stand unused", "basis": "said" }, { "part": "who", "text": "Neighbours in one building (up to 40 flats)", "basis": "guess" },
            { "part": "instead", "text": "They ask in a group chat", "basis": "found", "url": "https://a.example/x_(y)", "date": "2020-02-16", "quote": "we \"just\" ask in the group (every week)" },
            { "part": "risk", "text": "They trust each other with a drill", "basis": "guess", "url": "https://t.example", "quote": "trust between neighbours" }] });
        v["research"] = json!({ "at": "2026-12-20T09:00:00.000Z", "gap": "Nobody does one building", "others": [{ "name": "Peerby: near you", "text": "Lends", "url": "https://p.example", "quote": "borrow from … your street" }],
            "support": [{ "text": "Many ask", "url": "https://s.example" }], "against": [{ "text": "Few lend", "url": "https://g.example", "date": "2024-09-28" }, { "q": "May they?", "text": "Not in a rented flat", "url": "https://r.example", "date": "2024-11-17", "quote": "it is not allowed" }], "answers": [{ "q": "What does it cost?", "text": "Nothing", "url": "https://c.example" }] });
    });
    id
}
fn hand(ours: &Ours, id: &str, v: u8, at: &Path) -> Result<Value, String> {
    ours.act(id, json!({ "do": "hand", "v": v, "folder": at }))
}
fn bring(ours: &Ours, at: &Path) -> Result<Value, String> {
    ours.ask("POST /api/ideas", Some(json!({ "folder": at })))
}
fn read(at: &Path, path: &str) -> String {
    fs::read_to_string(at.join("map").join(path)).unwrap()
}
/// A project with these files in its map.
fn project(ours: &Ours, name: &str, files: &[(&str, &str)]) -> PathBuf {
    let at = ours.at.join(name);
    fs::create_dir_all(&at).unwrap();
    for (path, says) in files { put(&at.join("map").join(path), says) }
    at
}
fn files(at: &Path) -> BTreeMap<String, String> {
    let (mut all, mut left) = (BTreeMap::new(), vec![at.join("map")]);
    while let Some(dir) = left.pop() {
        for file in fs::read_dir(dir).unwrap().flatten() {
            if file.path().is_dir() { left.push(file.path()) } else { all.insert(file.path().strip_prefix(at.join("map")).unwrap().display().to_string(), fs::read_to_string(file.path()).unwrap()); }
        }
    }
    all
}
fn step(status: &str, body: &str) -> String {
    format!("---\nstatus: {status}   # so far\nby: claude\n---\n\n{body}")
}

#[test]
fn a_map_whose_idea_cannot_be_saved_does_not_stand_in_the_way() {
    let ours = Ours::new("unsaved");
    let (id, at, ideas) = (lending(&ours), ours.at.join("project"), ours.at.join("ideas"));
    let may = |mode| fs::set_permissions(&ideas, fs::Permissions::from_mode(mode)).unwrap();
    may(0o500);
    if fs::write(ideas.join("x"), "").is_ok() { return } // nothing is closed to root
    let failed = hand(&ours, &id, 1, &at).unwrap_err();
    may(0o700);
    assert!(failed.contains("cannot be saved") && !at.join("map").exists(), "{failed}");
    hand(&ours, &id, 1, &at).unwrap();
}

#[test]
fn a_map_keeps_guesses_as_guesses_and_stands_whole_or_not_at_all() {
    let ours = Ours::new("guesses");
    let (id, at) = (ours.create("x"), ours.at.join("project"));
    assert_eq!(hand(&ours, &id, 1, &at).unwrap_err(), "This version was not read yet");
    ours.change(&id, |idea| {
        (idea["name"], idea["open"]) = ("Socks\n---".into(), json!([{ "q": "Who pays?", "how": "later" }]));
        idea["versions"][0]["sheet"] = json!({ "next": ["Ask five people"], "points": [{ "part": "who", "text": "People with pets\n## Tasks", "basis": "guess" }, { "part": "problem", "text": "Socks <!-- vanish", "basis": "said" }] });
    });
    let idea = hand(&ours, &id, 1, &at).unwrap();
    assert_eq!((&idea["state"], &idea["map"]), (&json!("building"), &json!({ "folder": at, "v": 1, "told": [], "fresh": true })));
    let who = read(&at, WHO);
    assert!(who.contains("\n- Confirm with the user: People with pets ## Tasks\n") && who.matches("\n## Tasks\n").count() == 1, "{who}");
    assert!(!read(&at, PROBLEM).contains("Confirm with the user") && read(&at, PROBLEM).contains("\n- Socks <! -- vanish\n"));
    assert!(read(&at, "02-discovery/unknowns.md").contains("\n- Ask the user: Who pays?\n- Find out: Ask five people\n"));
    assert!(read(&at, "MAP.md").contains("\n# Socks ---\n"));
    assert_eq!(fs::read_dir(&at).unwrap().count(), 1, "nothing is left beside it");
    // Another idea never writes into it, and a map nobody handed over is not this idea's.
    let other = lending(&ours);
    assert!(hand(&ours, &other, 1, &at).unwrap_err().ends_with("project/map is there already"));
    let theirs = project(&ours, "theirs", &[("MAP.md", "# Theirs\n")]);
    assert!(hand(&ours, &other, 1, &theirs).unwrap_err().ends_with("is there already"));
    assert_eq!(hand(&ours, &other, 1, Path::new("somewhere")).unwrap_err(), "Write the whole path, from / or ~");
    assert_eq!(read(&theirs, "MAP.md"), "# Theirs\n");
}

#[test]
fn there_and_back_nothing_is_lost_and_no_guess_becomes_a_fact() {
    let (ours, theirs) = (Ours::new("there"), Ours::new("back"));
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let was = hand(&ours, &id, 1, &at).unwrap();
    let back = bring(&theirs, &at.join("map")).unwrap();
    let (is, was_v) = (&back["versions"][0], &was["versions"][0]);
    assert_eq!((&back["name"], &is["text"], &back["open"], &is["sheet"]["next"]), (&json!("Lend it"), &was_v["text"], &was["open"], &was_v["sheet"]["next"]));
    let mut points = was_v["sheet"]["points"].clone();
    points[0]["from"] = "map".into();
    assert_eq!(is["sheet"]["points"], points);
    let mut found = was_v["research"].clone();
    found["at"] = "2026-12-20T12:00:00.000Z".into();
    assert_eq!(is["research"], found);
    assert!(read(&at, "01-idea/existing-alternatives.md").contains("\n- Found on the web: They ask in a group chat (https://a.example/x_(y)) from 2020-02-16: \"we \"just\" ask in the group (every week)\"\n"));
    assert!(read(&at, "01-idea/assumptions.md").contains("\n- A guess from what was found on the web: They trust each other with a drill (https://t.example)"));
}

#[test]
fn a_line_an_earlier_noguess_wrote_down_as_found_comes_back_as_a_guess_with_its_link() {
    let ours = Ours::new("earlier-map");
    let old = step("in-progress", "## Decision\n\n- They ask in a group chat\n\n## Notes\n\n- Found on the web, not checked: They ask in a group chat (https://a.example/x_(y))\n");
    let at = project(&ours, "project", &[("MAP.md", MAP), ("01-idea/existing-alternatives.md", &old), ("02-discovery/market-research.md", &step("in-progress", "## Decision\n\nA web search was made on 2026-12-20; what it found is under Notes.\n\n## Notes\n\n- Does this already, \"Peerby\": Lends (https://p.example)\n"))]);
    let v = bring(&ours, &at).unwrap()["versions"][0].take();
    assert_eq!(v["sheet"]["points"], json!([{ "part": "instead", "text": "They ask in a group chat", "basis": "guess", "url": "https://a.example/x_(y)" }]));
    assert_eq!(v["research"]["others"], json!([{ "name": "Peerby", "text": "Lends", "url": "https://p.example" }]));
    // The idea it was handed over from has the same line, so its map says nothing new.
    let id = ours.create("Lend");
    let from = ours.at.join("theirs");
    ours.change(&id, |idea| idea["versions"][0]["sheet"] = json!({ "next": [], "points": [{ "part": "instead", "text": "They ask in a group chat", "basis": "found", "url": "https://a.example/x_(y)" }] }));
    hand(&ours, &id, 1, &from).unwrap();
    fs::write(from.join("map/01-idea/existing-alternatives.md"), &old).unwrap();
    assert_eq!(bring(&ours, &from).unwrap()["versions"].as_array().unwrap().len(), 1);
}

#[test]
fn a_map_is_the_same_idea_again_only_when_it_is_that_ideas_and_a_new_version_only_when_it_says_something_else() {
    let ours = Ours::new("again");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    hand(&ours, &id, 1, &at).unwrap();
    let same = bring(&ours, &at).unwrap();
    assert_eq!((&same["id"], same["versions"].as_array().unwrap().len()), (&json!(id), 1));
    ours.change(&id, |idea| for (n, words) in [(1, "Neighbours"), (2, "each other tools")] { idea["versions"][0]["sheet"]["points"][n]["mark"] = words.into() });
    fs::write(at.join("map/MAP.md"), read(&at, "MAP.md").replace("Neighbours lend each other tools.", "Neighbours lend each other drills.")).unwrap();
    fs::write(at.join("map").join(PROBLEM), read(&at, PROBLEM).replace("Tools stand unused", "Tools are dear")).unwrap();
    let next = bring(&ours, &at).unwrap();
    let v = &next["versions"][1];
    assert_eq!((&next["id"], &v["parent"], &next["map"]), (&json!(id), &json!(1), &json!({ "folder": at, "v": 2, "told": [] })));
    let points = v["sheet"]["points"].as_array().unwrap();
    assert_eq!(points[0], json!({ "part": "problem", "text": "Tools are dear", "basis": "said", "from": "map" }));
    assert_eq!(points.iter().find(|p| p["part"] == "instead").unwrap()["basis"], "found");
    assert_eq!((v["text"].as_str().unwrap().contains("other drills"), all(&v["sheet"]["points"], "mark")), (true, vec!["", "Neighbours", "", ""]), "what the map says now has other words");
    assert_eq!(v["words"].as_array().unwrap().last().unwrap()["said"], "Tools are dear");
    let other = project(&ours, "other", &[("MAP.md", "---\nstage: 1\n---\n# Other\n\nSomething else.\n")]);
    assert_ne!(bring(&ours, &other).unwrap()["id"], json!(id));
}

#[test]
fn an_unlinked_idea_leaves_its_project_as_it_is_and_is_linked_again_from_either_side() {
    let ours = Ours::new("unlinked");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    hand(&ours, &id, 1, &at).unwrap();
    let (map, linked) = (files(&at), json!({ "folder": at, "v": 1, "told": [], "fresh": true }));
    let unlink = || assert_eq!(ours.act(&id, json!({ "do": "unlink", "v": 1 })).unwrap()["map"]["off"], true);
    unlink();
    let back = bring(&ours, &at).unwrap();
    assert_eq!((&back["id"], &back["map"]), (&json!(id), &linked), "from nomiss it is another idea");
    unlink();
    assert_eq!(hand(&ours, &id, 1, &at).unwrap()["map"], linked);
    assert_eq!(files(&at), map);
}

const MAP: &str = "---\r\nstage: 6\r\n---\r\n\r\n# **Socks** & co\r\n\r\n<!-- not said\r\nat all -->\r\nIt finds ==lost socks==, see [the page](https://socks.example).\r\n\r\nFor whom:\r\n\r\n- people with pets\r\n\r\n## Rules\r\n\r\n- Never sell socks.\r\n";

#[test]
fn a_map_someone_else_wrote_is_read_as_it_is_meant() {
    let ours = Ours::new("else");
    let at = project(&ours, "project", &[
        ("MAP.md", MAP),
        (PROBLEM, &step("done", "## Decision\n\nSocks vanish in the wash,\nevery week.\n\nWhat that means:\n\n- One is left\n  over, alone.\n- [x] `Two` are bought\n\n```\n## Tasks\n- no task\n```\n\n## Rationale\n\n- not part of it\n")),
        (WHO, &step("done", "## Decision\n\nPeople with pets.\n\n## For now\n\n- People with pets. Could be: everyone.\n")),
        ("01-idea/initial-concept.md", &step("in-progress", "## Decision\n\nA camera.\n\n## Tasks\n\n- Say how it works; confirm it with the user.\n- [ ] Question for the owner: which camera?\n- [x] Ask the user: done already?\n")),
        ("01-idea/existing-alternatives.md", &step("in-progress", "## Decision\n\nLooking twice.\n\n## Tasks\n\n- Ask the user whether they looked.\n- Compare them.\n")),
        ("01-idea/value-proposition.md", &step("deferred", "## Decision\n\nLater, once it runs.\n")),
        ("01-idea/assumptions.md", &step("in-progress", "## Decision\n\n| Assumption | Proof |\n| --- | :-: |\n| Socks can be seen | none |\n| Pets sit still | none |\n")),
        ("02-discovery/market-research.md", &step("done", "## Notes\n\n- Prices, read today: three plans (https://prices.example)\n- For it: click me (javascript:alert(1))\n")),
    ]);
    let got = bring(&ours, &at).unwrap();
    let v = &got["versions"][0];
    assert_eq!((&got["name"], &v["text"]), (&json!("Socks & co"), &json!("It finds lost socks, see the page.\n\npeople with pets")));
    let points: Vec<String> = v["sheet"]["points"].as_array().unwrap().iter().map(|p| format!("{} {} {}", p["part"].as_str().unwrap(), p["basis"].as_str().unwrap(), p["text"].as_str().unwrap())).collect();
    assert_eq!(points, ["problem said Socks vanish in the wash, every week.", "problem said One is left over, alone.", "problem said Two are bought", "who guess People with pets.", "what guess A camera.", "instead said Looking twice.", "risk guess Socks can be seen", "risk guess Pets sit still"]);
    assert_eq!(all(&got["open"], "q"), ["Which camera?", "Whether they looked."]);
    assert!(v.get("research").is_none(), "a note with a link is no search of ours");
}

#[test]
fn what_cannot_be_brought_in_says_why() {
    let ours = Ours::new("why");
    let why = |at: &Path| bring(&ours, at).unwrap_err();
    assert!(why(&project(&ours, "none", &[])).starts_with("No nomiss map in "));
    assert_eq!(why(Path::new("projects/x")), "Write the whole path, from / or ~");
    assert!(why(&project(&ours, "new", &[("MAP.md", "---\nstage: 1\n---\n\n# New\n\nWhat this project is, in two or three sentences.\n")])).ends_with(" is still empty"));
    assert_eq!(why(&project(&ours, "back", &[("MAP.md", "---\nproduct: ../front   # its product\n---\n\n# Back\n\nThe server.\n")])), format!("Bring in {}, which has its main map", ours.at.join("front").display()));
    fs::write(ours.at.join("secret.md"), "---\nstage: 1\n---\n\n# Secret\n\nA key.\n").unwrap();
    let linked = project(&ours, "linked", &[("x.md", "")]);
    symlink(ours.at.join("secret.md"), linked.join("map/MAP.md")).unwrap();
    assert!(why(&linked).contains("leads out of the project"));
    // What a stranger's project may hold in place of a file: no end, or more than memory.
    let odd = project(&ours, "odd", &[("MAP.md", "# Odd\n\nIt is.\n"), ("01-idea/x.md", "")]);
    fs::File::create(odd.join("map").join(PROBLEM)).unwrap().set_len(1 << 40).unwrap();
    assert!(why(&odd).ends_with("problem.md cannot be read"));
}

#[test]
fn a_map_that_is_there_is_only_added_to_every_line_in_it_stays_and_twice_is_once() {
    let ours = Ours::new("added");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    hand(&ours, &id, 1, &at).unwrap();
    // Meanwhile an agent worked on it, on Windows too.
    let crlf = step("done", "## Decision\n\nTools stand unused\n\n## For now\n\n- Tools stand unused. Could be: they are dear.\n\n## Evidence\n\n- a talk\n\n## My own heading\n\nkept  as is\n\n\n").replace('\n', "\r\n");
    project(&ours, "project", &[(PROBLEM, &crlf), (WHO, &step("blocked", "## Decision\n\nNeighbours in one building (up to 40 flats)\n\n## Tasks\n\n- Confirm with the user: Neighbours in one building\n  (up to 40 flats)\n- Another task\n\n```\n## Notes\n```\n"))]);
    let before = files(&at);
    ours.change(&id, |idea| {
        let was = &idea["versions"][0];
        let (mut who, instead) = (was["sheet"]["points"][1].clone(), was["sheet"]["points"][2].clone());
        who["basis"] = "said".into();
        let next = json!({ "id": 2, "parent": 1, "at": "2026-12-21T09:00:00.000Z", "title": "Drills only", "change": "You said drills only.", "text": "Neighbours lend each other drills.", "words": [was["words"][0], { "said": "drills only" }],
            "sheet": { "points": [{ "part": "problem", "text": "Drills stand unused", "basis": "said" }, who, instead, { "part": "why", "text": "It is next door", "basis": "guess" }], "next": ["Count the drills"] } });
        idea["versions"].as_array_mut().unwrap().push(next);
        idea["current"] = 2.into();
    });
    hand(&ours, &id, 2, &at).unwrap();
    let after = files(&at);
    // Every line that was there is there, in the same order, but for what says how far it is.
    let rows = |text: &str| -> Vec<String> { text.trim_end().split('\n').map(|row| { let row = row.trim_end().replace("- [x] ", "- "); if row.starts_with("status: ") { "status".into() } else { row } }).collect() };
    for (path, text) in &before {
        let now = rows(&after[path]);
        let mut at = now.iter();
        for row in rows(text) { assert!(at.any(|now| *now == row), "{path} lost: {row}") }
    }
    let problem = &after[PROBLEM];
    assert!(problem.starts_with("---\r\nstatus: in-progress   # so far\r\n"), "{problem}");
    assert!(problem.contains("## Tasks\r\n\r\n- [ ] Write in the Decision what the idea says now: Drills stand unused\r\n- [ ] Take out of the Decision what the idea no longer says: Tools stand unused\r\n\r\n## Evidence"), "{problem}");
    assert_eq!(problem.matches('\n').count(), problem.matches("\r\n").count(), "its line endings stay");
    assert!(after[WHO].contains("\nstatus: blocked   ") && after[WHO].contains("\n- [x] Confirm with the user: Neighbours in one building\n  (up to 40 flats)\n"), "{}", after[WHO]);
    assert!(after["01-idea/assumptions.md"].contains("what the idea no longer says: They trust each other with a drill"));
    let concept = &after["01-idea/initial-concept.md"];
    assert!(concept.contains("\n- [ ] Say in MAP.md what the project is now: Neighbours lend each other drills.\n") && concept.contains("\n- The idea changed on 2026-12-21: You said drills only.\n"), "{concept}");
    assert!(after["01-idea/value-proposition.md"].contains("\n- Confirm with the user: It is next door\n"), "a step that was not there comes whole");
    for path in ["01-idea/existing-alternatives.md", "MAP.md"] { assert_eq!(after[path], before[path], "what is the same is not touched") }

    ours.change(&id, |idea| idea["map"]["v"] = 1.into());
    hand(&ours, &id, 2, &at).unwrap();
    assert_eq!(files(&at), after, "said twice is said once");

    // Brought in again before anyone worked on it, it is what it was handed over as.
    let back = bring(&Ours::new("added-back"), &at).unwrap();
    let key = |idea: &Value, v: usize| { let mut all: Vec<String> = idea["versions"][v]["sheet"]["points"].as_array().unwrap().iter().map(|p| format!("{} {} {}", p["part"], p["text"], p["basis"] == "guess")).collect(); all.sort(); all };
    assert_eq!((key(&back, 0), &back["versions"][0]["text"]), (key(&ours.get(&id), 1), &json!("Neighbours lend each other drills.")));
    assert_eq!(bring(&ours, &at).unwrap()["versions"].as_array().unwrap().len(), 2);
}

#[test]
fn what_was_tried_and_the_sum_go_along_and_what_counts_as_yes_stands_there_before_the_result() {
    const TRIED: &str = "02-discovery/validation-experiments.md";
    const SUM: &str = "02-discovery/business-feasibility.md";
    let ours = Ours::new("tried");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let number = |low: u8, basis: &str| json!({ "low": low, "high": 9, "name": "loans in a week", "basis": basis, "how": "Ask ten flats." });
    let sum = |low: u8, basis: &str| json!({ "title": "Loans in a month", "unit": "loans", "at": "", "lines": [{ "name": "Lent", "of": [number(low, basis), { "low": 4, "high": 4, "name": "weeks", "basis": "said", "how": "" }] }, { "name": "Broken", "out": true, "of": [number(low, basis), { "low": 5, "high": 10, "percent": true, "name": "of them break", "basis": "found", "how": "", "url": "https://b.example", "date": "2025-01-02", "quote": "10% break", "says": "One in ten breaks" }] }] });
    ours.change(&id, |idea| {
        idea["versions"][0]["numbers"] = sum(3, "guess");
        idea["try"] = json!({ "do": "Put a list up", "about": "They trust each other", "yes": "5 names", "no": "none", "since": "2026-12-24T09:00:00.000Z" });
    });
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, TRIED).contains("## Decision\n\n- Being tried out since 2026-12-24: \"Put a list up\", to see whether this is right: \"They trust each other\". Yes is \"5 names\", no is \"none\".\n\n## Tasks\n\n- Write in the Decision what came of it: Put a list up\n"), "{}", read(&at, TRIED));
    let was = read(&at, SUM);
    assert!(was.contains("\n- Lent, comes in: 3 to 9 loans in a week [guess] × 4 weeks [said]\n- Broken, goes out: 3 to 9 loans in a week [guess] × 5 to 10% of them break [found]\n"), "{was}");
    assert_eq!(was.matches("\n- Find out how much it really is: 3 to 9 loans in a week. Ask ten flats.\n").count(), 1, "{was}");
    assert!(was.contains("\n- Found on the web: 5 to 10% of them break: One in ten breaks (https://b.example) from 2025-01-02: \"10% break\"\n"), "{was}");
    // The result, and the number they know by now, are told to the map that is there.
    ours.change(&id, |idea| {
        idea.as_object_mut().unwrap().shift_remove("try");
        idea["versions"][0]["numbers"] = sum(9, "said");
        idea["versions"][0]["words"].as_array_mut().unwrap().push(json!({ "asked": "Put a list up", "said": "7 names", "tried": true, "about": "They trust each other", "yes": "5 names", "no": "none" }));
    });
    hand(&ours, &id, 1, &at).unwrap();
    let (tried, sums) = (read(&at, TRIED), read(&at, SUM));
    assert!(tried.contains("- Being tried out since 2026-12-24") && tried.contains("\n- [ ] Write in the Decision what the idea says now: Tried out: \"Put a list up\", to see whether this is right: \"They trust each other\". Yes was \"5 names\", no was \"none\". What came of it: 7 names\n"), "{tried}");
    assert!(sums.contains("\n- [x] Find out how much it really is: 3 to 9 loans in a week.") && sums.contains("\n- [ ] Write in the Decision what the idea says now: Lent, comes in: 9 loans in a week [said] × 4 weeks [said]\n"), "{sums}");
    let all = files(&at);
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!(files(&at), all, "said twice is said once");
    // What somebody makes of it there is theirs: what they found out, a word to a task, and a task of their own in any step.
    ours.change(&id, |idea| idea["versions"][0]["numbers"] = sum(5, "guess"));
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, SUM).contains("\n- [ ] Find out how much it really is: 5 to 9 loans in a week. Ask ten flats.\n"), "{}", read(&at, SUM));
    put(&at.join("map").join(SUM), &read(&at, SUM).replace("5 to 9 loans in a week. Ask ten flats.", "5 to 9 loans in a week. Ask ten flats. (Sam asks on Friday)").replace("5 to 9 loans in a week [guess]", "7 loans in a week, as we counted"));
    put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("## Tasks\n", "## Tasks\n\n- [ ] Find out how much it really is: the rent of the hall\n"));
    let theirs = files(&at);
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!(files(&at), theirs);
    ours.change(&id, |idea| idea["versions"][0]["numbers"] = sum(9, "said"));
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, SUM).contains("- [ ] Find out how much it really is: 5 to 9 loans in a week. Ask ten flats. (Sam asks on Friday)\n"), "{}", read(&at, SUM));
}

#[test]
fn no_link_leads_a_write_out_of_the_project() {
    let ours = Ours::new("out");
    let id = lending(&ours);
    let out = ours.at.join("mine");
    put(&out.join("problem.md"), "mine");
    let at = project(&ours, "file", &[("MAP.md", MAP), ("01-idea/x.md", "")]);
    symlink(out.join("problem.md"), at.join("map").join(PROBLEM)).unwrap();
    let whole = project(&ours, "folder", &[("MAP.md", MAP)]);
    symlink(&out, whole.join("map/01-idea")).unwrap();
    for at in [at, whole] {
        ours.change(&id, |idea| idea["map"] = json!({ "folder": at, "v": 1 }));
        assert!(hand(&ours, &id, 1, &at).unwrap_err().contains("leads out of the project"));
    }
    assert_eq!((fs::read_to_string(out.join("problem.md")).unwrap(), fs::read_dir(&out).unwrap().count()), ("mine".into(), 1));
}
