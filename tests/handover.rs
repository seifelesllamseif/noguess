//! Over to nomiss and back: a guess stays one, and nobody's words are lost.
mod common;
use common::{Ours, all, put};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::fs;
use std::os::unix::fs::{PermissionsExt, symlink};
use std::path::{Path, PathBuf};
use std::thread;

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
/// Where an idea is built, without what the map there was told.
fn home(idea: &Value) -> Value {
    let mut map = idea["map"].clone();
    map.as_object_mut().unwrap().shift_remove("told");
    map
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
    assert_eq!((&idea["state"], home(&idea)), (&json!("building"), json!({ "folder": at, "v": 1, "fresh": true })));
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
    assert_eq!((&next["id"], &v["parent"], home(&next)), (&json!(id), &json!(1), json!({ "folder": at, "v": 2, "fresh": true })), "its agents still do not know of the map");
    let points = v["sheet"]["points"].as_array().unwrap();
    assert_eq!(points[0], json!({ "part": "problem", "text": "Tools are dear", "basis": "said", "from": "map" }));
    assert_eq!(points.iter().find(|p| p["part"] == "instead").unwrap()["basis"], "found");
    assert_eq!((v["text"].as_str().unwrap().contains("other drills"), all(&v["sheet"]["points"], "mark")), (true, vec!["", "Neighbours", "", ""]), "what the map says now has other words");
    assert_eq!(v["words"].as_array().unwrap().last().unwrap()["said"], "Tools are dear");
    let other = project(&ours, "other", &[("MAP.md", "---\nstage: 1\n---\n# Other\n\nSomething else.\n")]);
    assert_ne!(bring(&ours, &other).unwrap()["id"], json!(id));
    // Its folder is called something else now: it is still that idea. A copy beside it is another.
    let (new, copy) = (ours.at.join("renamed"), ours.at.join("copy"));
    fs::rename(&at, &new).unwrap();
    let still = bring(&ours, &new).unwrap();
    assert_eq!((&still["id"], still["versions"].as_array().unwrap().len(), home(&still)), (&json!(id), 2, json!({ "folder": new, "v": 2, "fresh": true })));
    for (path, says) in files(&new) { put(&copy.join("map").join(path), &says) }
    assert_ne!(bring(&ours, &copy).unwrap()["id"], json!(id));
    assert_eq!(bring(&ours, &new).unwrap()["id"], json!(id));
    // One that several pages bring in at the same moment is one idea.
    let new = project(&ours, "new", &[("MAP.md", "---\nstage: 1\n---\n# New\n\nSomething new.\n")]);
    let before = ours.ask("GET /api/ideas", None).unwrap().as_array().unwrap().len();
    thread::scope(|scope| for _ in 0..20 { scope.spawn(|| bring(&ours, &new).unwrap()); });
    assert_eq!(ours.ask("GET /api/ideas", None).unwrap().as_array().unwrap().len(), before + 1);
}

#[test]
fn a_line_that_the_project_says_is_right_is_all_else_that_it_was_here() {
    let ours = Ours::new("own-words");
    let (id, at) = (ours.create("Lend"), ours.at.join("project"));
    let mut line = json!({ "part": "who", "text": "**Neighbours** in one building", "basis": "guess", "url": "https://n.example", "quote": "ten in a house", "against": true, "mark": "Lend" });
    ours.change(&id, |idea| idea["versions"][0]["sheet"] = json!({ "next": [], "points": [line] }));
    hand(&ours, &id, 1, &at).unwrap();
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("- Confirm", "- [x] Confirm"));
    // One of theirs in the same words has nothing of it.
    put(&at.join("map").join(PROBLEM), &step("in-progress", "## Decision\n\n- Neighbours in one building\n"));
    (line["basis"], line["from"]) = ("said".into(), "map".into());
    assert_eq!(bring(&ours, &at).unwrap()["versions"][1]["sheet"]["points"], json!([{ "part": "problem", "text": "Neighbours in one building", "basis": "said", "from": "map" }, line]));
    // So is one that somebody put into another part, and what was said of it here since goes first.
    let (id, at) = (ours.create("Lend more"), ours.at.join("moved"));
    let mut lines = json!([
        { "part": "who", "text": "==Neighbours==", "basis": "found", "url": "https://n.example", "quote": "ten in a house" },
        { "part": "who", "text": "Students", "basis": "said", "by": "Lena" },
        { "part": "who", "text": "Builders", "basis": "guess" },
        { "part": "who", "text": "Clubs", "basis": "said" },
        { "part": "who", "text": "Schools", "basis": "found", "url": "https://s.example", "quote": "every one of them" },
        { "part": "problem", "text": "Schools", "basis": "guess" },
    ]);
    ours.change(&id, |idea| idea["versions"][0]["sheet"] = json!({ "next": [], "points": lines }));
    hand(&ours, &id, 1, &at).unwrap();
    // The last one is there already.
    let all = "- ==Neighbours==\n- Students\n- Builders\n- Clubs\n- Schools\n";
    put(&at.join("map").join(PROBLEM), &step("in-progress", &format!("## Decision\n\n{all}\n## Tasks\n\n- Confirm with the user: Schools\n")));
    put(&at.join("map").join(WHO), &read(&at, WHO).replace(all, ""));
    (lines[2]["basis"], lines[3]["basis"]) = ("said".into(), "guess".into());
    ours.change(&id, |idea| idea["versions"][0]["sheet"]["points"] = lines.clone());
    lines.as_array_mut().unwrap().remove(4);
    for line in lines.as_array_mut().unwrap() { line["part"] = "problem".into() }
    assert_eq!(bring(&ours, &at).unwrap()["versions"][1]["sheet"]["points"], lines);
}

#[test]
fn an_unlinked_idea_leaves_its_project_as_it_is_and_is_linked_again_from_either_side() {
    let ours = Ours::new("unlinked");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let linked = hand(&ours, &id, 1, &at).unwrap()["map"].take();
    let map = files(&at);
    let unlink = || assert_eq!(ours.act(&id, json!({ "do": "unlink", "v": 1 })).unwrap()["map"]["off"], true);
    let listed = || ours.ask("GET /api/ideas", None).unwrap()[0]["folder"].take();
    assert_eq!(listed(), linked["folder"]);
    unlink();
    assert_eq!(listed(), Value::Null);
    let back = bring(&ours, &at).unwrap();
    assert_eq!((&back["id"], home(&back)), (&json!(id), home(&json!({ "map": linked }))), "from nomiss it is another idea");
    unlink();
    assert_eq!(hand(&ours, &id, 1, &at).unwrap()["map"], linked);
    assert_eq!(files(&at), map);
    // Of all that were ever built there it is the one that is: nobody unlinked those whose map was thrown away.
    let mut last = id.clone();
    for _ in 0..5 {
        fs::remove_dir_all(at.join("map")).unwrap();
        last = lending(&ours);
        hand(&ours, &last, 1, &at).unwrap();
        assert_eq!(bring(&ours, &at).unwrap()["id"], last.as_str());
    }
    assert!(ours.get(&id)["map"].is_null(), "it has a project still");
    ours.act(&last, json!({ "do": "unlink", "v": 1 })).unwrap();
    assert_eq!(bring(&ours, &at).unwrap()["id"], last.as_str());
    // An earlier noguess left them all there: who unlinks the wrong ones gets the right one.
    let folder = ours.get(&last)["map"]["folder"].clone();
    let all = [last, lending(&ours), lending(&ours)];
    for right in &all {
        for id in &all { ours.change(id, |idea| idea["map"] = json!({ "folder": folder, "v": 1, "off": id != right })); }
        assert_eq!(bring(&ours, &at).unwrap()["id"], right.as_str());
    }
}

#[test]
fn an_idea_that_is_deleted_leaves_its_project_as_it_is_which_is_a_new_idea_from_then_on() {
    let ours = Ours::new("deleted-project");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    hand(&ours, &id, 1, &at).unwrap();
    let map = files(&at);
    ours.act(&id, json!({ "do": "delete" })).unwrap();
    assert_eq!(files(&at), map);
    let new = bring(&ours, &at).unwrap();
    assert_eq!((&new["name"], new["id"] == *id), (&json!("Lend it"), false));
}

#[test]
fn a_new_guess_that_nobody_worked_in_yet_comes_back_as_one_and_puts_nothing_beside_it_in_doubt() {
    let ours = Ours::new("not-worked-in");
    let (id, at) = (ours.create("Lend tools"), ours.at.join("project"));
    let points = |all: &[[&str; 2]]| all.iter().map(|[text, basis]| json!({ "part": "who", "text": text, "basis": basis })).collect::<Value>();
    ours.change(&id, |idea| {
        idea["versions"][0]["sheet"] = json!({ "next": [], "points": points(&[["Neighbours", "said"]]) });
        let mut v = idea["versions"][0].clone();
        (v["id"], v["sheet"]["points"]) = (2.into(), points(&[["Neighbours", "said"], ["Clubs", "guess"]]));
        idea["versions"].as_array_mut().unwrap().push(v);
    });
    for v in [1, 2] { hand(&ours, &id, v, &at).unwrap(); }
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("- Neighbours\n", "- Neighbours\n- Schools\n"));
    let next = bring(&ours, &at).unwrap();
    assert_eq!(["text", "basis"].map(|key| all(&next["versions"][2]["sheet"]["points"], key)), [["Neighbours", "Schools", "Clubs"], ["said", "said", "guess"]]);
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
        ("01-idea/assumptions.md", &step("in-progress", "## Decision\n\n| Assumption | Proof |\n| --- | :-: |\n| Socks can be seen | none |\n| Pets sit still | none |\n| Socks can be seen | by day |\n")),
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

    // Back at the first one, what stands there still is neither to be taken out nor to be written, and what never stood there is no more to do.
    hand(&ours, &id, 1, &at).unwrap();
    let (problem, concept) = (read(&at, PROBLEM).replace('\r', ""), read(&at, "01-idea/initial-concept.md"));
    assert_eq!(concept.matches("- [ ] Say in MAP.md what the project is now: ").count(), 1, "{concept}");
    assert!(concept.contains("\n- [x] Say in MAP.md what the project is now: Neighbours lend each other drills.\n"), "{concept}");
    assert!(problem.contains("\n- [x] Write in the Decision what the idea says now: Drills stand unused\n- [x] Take out of the Decision what the idea no longer says: Tools stand unused\n\n## Evidence"), "{problem}");
}

#[test]
fn what_was_tried_and_the_sum_go_along_and_what_counts_as_yes_stands_there_before_the_result() {
    const TRIED: &str = "02-discovery/validation-experiments.md";
    const SUM: &str = "02-discovery/business-feasibility.md";
    let ours = Ours::new("tried");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let number = |low: u8, basis: &str| json!({ "low": low, "high": 9, "name": "loans in a week", "basis": basis, "how": "Ask ten flats." });
    let sum = |low: u8, basis: &str| json!({ "title": "Loans in a month", "unit": "loans", "at": "", "money": "€", "once": [{ "low": 200, "high": 400, "name": "euros for shelves", "basis": "guess", "how": "Ask a shop." }],
        "people": [{ "low": 9000, "high": 20000, "name": "people in flats", "basis": "guess", "how": "Look it up." }, { "low": 4000, "high": 4000, "name": "of them near here", "basis": "said", "how": "" }, { "low": 50, "high": 200, "name": "after a year", "basis": "guess", "how": "Ask ten." }], "lines": [{ "name": "Lent", "of": [number(low, basis), { "low": 4, "high": 4, "name": "weeks", "basis": "said", "how": "" }] }, { "name": "Broken", "out": true, "of": [number(low, basis), { "low": 5, "high": 10, "percent": true, "name": "of them break", "basis": "found", "how": "", "url": "https://b.example", "date": "2025-01-02", "quote": "10% break", "says": "One in ten breaks" }] }] });
    ours.change(&id, |idea| {
        idea["versions"][0]["numbers"] = sum(3, "guess");
        idea["try"] = json!({ "do": "Put a list up", "about": "They trust each other", "yes": "5 names", "no": "none", "since": "2026-12-24T09:00:00.000Z" });
    });
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, TRIED).contains("## Decision\n\n- Being tried out since 2026-12-24: \"Put a list up\", to see whether this is right: \"They trust each other\". Yes is \"5 names\", no is \"none\".\n\n## Tasks\n\n- Write in the Decision what came of it: Put a list up\n"), "{}", read(&at, TRIED));
    let was = read(&at, SUM);
    assert!(was.contains("\n- Lent, comes in: 3 to 9 loans in a week [guess] × 4 weeks [said]\n- Broken, goes out: 3 to 9 loans in a week [guess] × 5 to 10% of them break [found]\n"), "{was}");
    assert!(was.contains("\n- Paid once before it begins: 200 to 400 euros for shelves [guess]\n- How many there are, those within reach, and those after a year: 9000 to 20000 people in flats [guess] > 4000 of them near here [said] > 50 to 200 after a year [guess]\n"), "{was}");
    assert_eq!(was.matches("\n- Find out how much it really is: 3 to 9 loans in a week. Ask ten flats.\n").count(), 1, "{was}");
    assert!(was.contains("\n- Find out how much it really is: 200 to 400 euros for shelves. Ask a shop.\n"), "{was}");
    assert!(was.contains("\n- Found on the web: 5 to 10% of them break: One in ten breaks (https://b.example) from 2025-01-02: \"10% break\"\n"), "{was}");
    // The result, and the number they know by now, are told to the map that is there.
    ours.change(&id, |idea| {
        idea.as_object_mut().unwrap().shift_remove("try");
        idea["versions"][0]["numbers"] = sum(9, "said");
        idea["versions"][0]["words"].as_array_mut().unwrap().push(json!({ "asked": "Put a list up", "said": "7 names", "tried": true, "about": "They trust each other", "yes": "5 names", "no": "none" }));
    });
    hand(&ours, &id, 1, &at).unwrap();
    let (tried, sums) = (read(&at, TRIED), read(&at, SUM));
    assert!(tried.contains("- Being tried out since 2026-12-24") && tried.contains("\n- [ ] Write in the Decision what the idea says now: Tried out: \"Put a list up\", to see whether this is right: \"They trust each other\". Yes was \"5 names\", no was \"none\". What came of it: 7 names\n") && tried.contains("\n- [x] Write in the Decision what came of it: Put a list up\n"), "{tried}");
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
fn a_version_has_something_to_say_to_its_map_only_while_that_does_not_know_it() {
    let ours = Ours::new("adds");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let adds = || ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"].clone();
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!(adds(), 0);
    // Somebody is done there with a question and with what was found, and took both out.
    let (unknown, market) = ("02-discovery/unknowns.md", "02-discovery/market-research.md");
    put(&at.join("map").join(unknown), &step("done", "## Decision\n\n- The landlord pays.\n"));
    put(&at.join("map").join(market), &step("done", "## Decision\n\n- Nobody does it for one house.\n"));
    assert_eq!(adds(), 0, "what they did there is not asked again");
    // Within the same version a guess is right by now, one more is to be found out, and one more search was made.
    ours.act(&id, json!({ "do": "confirm", "v": 1, "n": 1, "text": "Neighbours in one building (up to 40 flats)", "on": true })).unwrap();
    assert_eq!(adds(), 1);
    ours.change(&id, |idea| {
        idea["open"].as_array_mut().unwrap().push(json!({ "q": "Who mends it?", "how": "later" }));
        idea["versions"][0]["research"]["support"].as_array_mut().unwrap().push(json!({ "text": "Some pay", "url": "https://new.example/pay" }));
    });
    assert_eq!(adds(), 3);
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, WHO).contains("\n- [x] Confirm with the user: Neighbours in one building (up to 40 flats)\n"), "{}", read(&at, WHO));
    assert!(read(&at, unknown).ends_with("- The landlord pays.\n\n## Tasks\n\n- [ ] Ask the user: Who mends it?\n"), "{}", read(&at, unknown));
    assert!(read(&at, market).contains("\n- For it: Some pay (https://new.example/pay)\n") && !read(&at, market).contains("p.example"), "{}", read(&at, market));
    assert_eq!(adds(), 0);
    // The address of another page can begin as that one's does.
    ours.change(&id, |idea| idea["versions"][0]["research"]["against"].as_array_mut().unwrap().push(json!({ "text": "It closed", "url": "https://new.example" })));
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, market).contains("\n- Against it: It closed (https://new.example)\n"), "{}", read(&at, market));
    assert_eq!(adds(), 0);
    for url in ["https://new.exam", "https://new"] {
        ours.change(&id, |idea| idea["versions"][0]["research"]["against"].as_array_mut().unwrap().push(json!({ "text": "It moved", "url": url })));
        assert_eq!(adds(), 1, "{url}");
        put(&at.join("map").join(market), &(read(&at, market) + &format!("\nSee {url}. It moved.\n")));
        assert_eq!(adds(), 0, "it stands there already");
    }
    // What they answered here nobody asks them there, unless it is a question once more.
    ours.act(&id, json!({ "do": "close", "v": 1, "q": "Who mends it?" })).unwrap();
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, unknown).ends_with("\n- [x] Ask the user: Who mends it?\n"), "{}", read(&at, unknown));
    ours.change(&id, |idea| idea["open"].as_array_mut().unwrap().push(json!({ "q": "Who mends it?", "how": "later" })));
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, unknown).ends_with("\n- [ ] Ask the user: Who mends it?\n"), "{}", read(&at, unknown));
}

#[test]
fn what_a_copy_lacks_goes_to_a_map_that_is_there_as_the_guess_it_is_and_comes_back_as_one() {
    const HARD: &str = "01-idea/hard-to-copy.md";
    let ours = Ours::new("hard");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let adds = || ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"].clone();
    hand(&ours, &id, 1, &at).unwrap();
    assert!(!at.join("map").join(HARD).exists() && !read(&at, "MAP.md").contains("hard-to-copy"), "an idea that says nothing of it has no such step");
    let night = |says: &str| ours.work(&id, json!({ "do": "copy", "v": 1 }), json!({ "prompt": "Build me that", "morning": ["The app"], "lacks": [{ "text": says, "takes": "a year", "first": "Ask one" }] })).unwrap();
    let hard = |idea: &Value| idea["versions"].as_array().unwrap().last().unwrap()["sheet"]["points"].as_array().unwrap().iter().filter(|p| p["part"] == "hard").map(|p| format!("{} {}", p["text"].as_str().unwrap(), p["basis"].as_str().unwrap())).collect::<Vec<_>>();
    night("A permit of the city");
    assert_eq!(adds(), 1);
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, HARD).contains("\n## Decision\n\n- A permit of the city\n\n## Tasks\n\n- Confirm with the user: A permit of the city\n"), "{}", read(&at, HARD));
    assert_eq!(adds(), 0);
    // Another night within the same version. The map says what it was told before that, which is no news here.
    night("Forty flats trust it");
    let back = bring(&ours, &at).unwrap();
    assert_eq!((back["versions"].as_array().unwrap().len(), hard(&back), adds()), (1, vec!["Forty flats trust it guess".to_string()], json!(1)));
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, HARD).contains("- [x] Confirm with the user: A permit of the city\n") && read(&at, HARD).contains("- [ ] Confirm with the user, then write in the Decision, what the idea says now: Forty flats trust it\n- [ ] Take out of the Decision what the idea no longer says: A permit of the city\n"), "{}", read(&at, HARD));
    let back = bring(&ours, &at).unwrap();
    assert_eq!((back["versions"].as_array().unwrap().len(), hard(&back), adds()), (1, vec!["Forty flats trust it guess".to_string()], json!(0)));
    // Something else is new there: what they called right here since the last time stays all the same.
    night("Ten years of repairs");
    ours.act(&id, json!({ "do": "confirm", "v": 1, "n": 4, "text": "Ten years of repairs", "on": true })).unwrap();
    put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("Tools stand unused", "Tools rust"));
    let back = bring(&ours, &at).unwrap();
    assert_eq!((back["versions"].as_array().unwrap().len(), hard(&back), adds()), (2, vec!["Ten years of repairs said".to_string()], json!(1)));
    // Somebody there says that it is so, or took something to be hard to copy without asking them.
    put(&at.join("map").join(HARD), &read(&at, HARD).replace("- [ ] Confirm with", "- [x] Confirm with").replace("- A permit of the city\n\n", "- Forty flats trust it\n\n").replace("- [ ] Take out", "- [x] Take out"));
    assert_eq!(hard(&bring(&ours, &at).unwrap()), ["Forty flats trust it said", "Ten years of repairs said"]);
    let other = project(&ours, "other", &[("MAP.md", "---\nstage: 1\n---\n\n# Loans\n\nNeighbours lend tools.\n"), (HARD, &step("done", "## Decision\n\nNothing of it is hard to copy.\n"))]);
    assert_eq!(hard(&bring(&ours, &other).unwrap()), ["Nothing of it is hard to copy. guess"]);
}

#[test]
fn what_is_new_since_goes_to_a_map_that_is_there_and_no_way_back_loses_it() {
    let ours = Ours::new("new-since");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let adds = || ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"].clone();
    let now = |idea: &Value| idea["versions"].as_array().unwrap().last().unwrap()["sheet"]["points"].as_array().unwrap().iter().filter(|p| p["now"] == true).map(|p| format!("{} {} {}", p["text"].as_str().unwrap(), p["basis"].as_str().unwrap(), p["date"].as_str().unwrap())).collect::<Vec<_>>();
    hand(&ours, &id, 1, &at).unwrap();
    ours.change(&id, |idea| idea["versions"][0]["sheet"]["points"].as_array_mut().unwrap().extend([
        json!({ "part": "why", "text": "Berlin pays for it", "basis": "found", "url": "https://n.example", "date": "2026-12-20", "quote": "the city pays", "now": true }),
        json!({ "part": "who", "text": "Students ask for it", "basis": "guess", "url": "https://m.example", "date": "2026-12-01", "now": true })]));
    // It says the same there as before, which is no news here: these two were never told it.
    let both = ["Berlin pays for it found 2026-12-20", "Students ask for it guess 2026-12-01"];
    let back = bring(&ours, &at).unwrap();
    assert_eq!((back["versions"].as_array().unwrap().len(), now(&back), adds()), (1, both.map(String::from).to_vec(), json!(2)));
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, "01-idea/value-proposition.md").contains("Berlin pays for it") && read(&at, "01-idea/value-proposition.md").contains("- Found on the web: Berlin pays for it (https://n.example) from 2026-12-20: \"the city pays\"\n"), "{}", read(&at, "01-idea/value-proposition.md"));
    assert!(read(&at, WHO).contains("- [ ] Confirm with the user, then write in the Decision, what the idea says now: Students ask for it\n"), "{}", read(&at, WHO));
    let back = bring(&ours, &at).unwrap();
    assert_eq!((back["versions"].as_array().unwrap().len(), now(&back), adds()), (1, both.map(String::from).to_vec(), json!(0)));
}

#[test]
fn a_guess_it_told_them_to_take_out_is_one_still_where_somebody_put_it_and_one_they_took_back_is_theirs() {
    let (hard, risk) = ("01-idea/hard-to-copy.md", "01-idea/assumptions.md");
    let ours = Ours::new("put-away");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let night = |says: &str| ours.work(&id, json!({ "do": "copy", "v": ours.get(&id)["current"] }), json!({ "prompt": "Build me that", "morning": ["The app"], "lacks": [{ "text": says, "takes": "a year", "first": "Ask one" }] })).unwrap();
    let now = |idea: &Value| idea["versions"].as_array().unwrap().last().unwrap()["sheet"]["points"].as_array().unwrap().iter().skip(3).map(|p| format!("{} {} {}", p["part"].as_str().unwrap(), p["text"].as_str().unwrap(), p["basis"].as_str().unwrap())).collect::<Vec<_>>();
    let change = |path: &str, from: &str, to: &str| { let file = read(&at, path); assert!(file.contains(from), "{file}"); put(&at.join("map").join(path), &file.replacen(from, to, 1)) };
    night("A permit");
    hand(&ours, &id, 1, &at).unwrap();
    // They call it right there, and then no more: no night takes it back, as if they had done so here.
    change(hard, "- Confirm with the user: A permit", "- [x] Confirm with the user: A permit");
    assert_eq!(now(&bring(&ours, &at).unwrap())[1], "hard A permit said");
    change(hard, "- [x] Confirm with the user: A permit", "- [ ] Confirm with the user: A permit");
    assert_eq!(now(&bring(&ours, &at).unwrap())[1], "hard A permit guess");
    assert_eq!(now(&night("Ten years"))[1..], ["hard A permit guess", "hard Ten years guess"]);
    hand(&ours, &id, 3, &at).unwrap();
    // Another night takes that back, which stands there by then, and somebody finds that it belongs to another step.
    change(hard, "- [ ] Confirm with the user, then write in the Decision, what the idea says now: Ten years", "- [ ] Confirm with the user: Ten years");
    change(hard, "- A permit\n", "- A permit\n- Ten years\n");
    night("Forty flats");
    hand(&ours, &id, 3, &at).unwrap();
    assert!(read(&at, hard).contains("- [x] Confirm with the user: Ten years\n") && read(&at, hard).contains("- [ ] Take out of the Decision what the idea no longer says: Ten years\n"), "{}", read(&at, hard));
    change(hard, "- A permit\n- Ten years\n", "- A permit\n");
    change(risk, "- They trust each other with a drill\n", "- They trust each other with a drill\n- Ten years\n");
    let there = files(&at);
    for done in ["- [ ] Take out", "- [x] Take out"] {
        for (path, says) in &there { put(&at.join("map").join(path), says) }
        change(hard, "- [ ] Take out", done);
        for _ in 0..2 { assert_eq!(now(&bring(&ours, &at).unwrap()), ["risk They trust each other with a drill guess", "risk Ten years guess", "hard A permit guess", "hard Forty flats guess"], "{done}") }
    }
}

#[test]
fn a_map_that_an_earlier_noguess_told_nothing_of_it_is_told_what_a_copy_lacks() {
    let ours = Ours::new("earlier-hard");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    hand(&ours, &id, 1, &at).unwrap();
    ours.change(&id, |idea| { idea["map"].as_object_mut().unwrap().shift_remove("told"); });
    ours.work(&id, json!({ "do": "copy", "v": 1 }), json!({ "prompt": "Build me that", "morning": ["The app"], "lacks": [{ "text": "Forty flats trust it", "takes": "a year", "first": "Ask one" }] })).unwrap();
    assert_eq!(ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"], 1);
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, "01-idea/hard-to-copy.md").contains("- Confirm with the user: Forty flats trust it\n"));
}

#[test]
fn what_an_earlier_noguess_told_a_map_stays_done_and_what_it_did_not_tell_it_is_told() {
    let ours = Ours::new("earlier-told");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let adds = || ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"].clone();
    ours.change(&id, |idea| idea["try"] = json!({ "do": "Put a list up", "about": "They trust each other", "yes": "5 names", "no": "none", "since": "2026-12-24T09:00:00.000Z" }));
    let told = hand(&ours, &id, 1, &at).unwrap()["map"]["told"].take();
    // It kept that of the tries and the numbers, in one list, or nothing where there were none. Somebody is done there with what was not known.
    let unknown = "02-discovery/unknowns.md";
    let done = |file: String| file.replace("- Ask the user", "- [x] Ask the user").replace("- Find out", "- [x] Find out");
    put(&at.join("map").join(unknown), &done(read(&at, unknown)).replace("status: in-progress", "status: done"));
    let there = files(&at);
    for kept in [told["02-discovery/validation-experiments"].clone(), Value::Null] {
        ours.change(&id, |idea| { idea["map"] = json!({ "folder": at, "v": 1 }); if !kept.is_null() { idea["map"]["told"] = kept.clone() } });
        assert_eq!(adds(), 0);
        bring(&ours, &at).unwrap();
        assert_eq!(adds(), 0, "it was only opened from there");
        hand(&ours, &id, 1, &at).unwrap();
        assert_eq!(files(&at), there, "what is done there is not to be done again");
        ours.change(&id, |idea| idea["map"] = json!({ "folder": at, "v": 1 }));
    }
    ours.change(&id, |idea| {
        idea["open"].as_array_mut().unwrap().push(json!({ "q": "Which street?", "how": "later" }));
        idea["versions"][0]["brief"] = json!([{ "of": "not", "text": "Payments", "basis": "said" }]);
    });
    assert_eq!(adds(), 2);
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, unknown).contains("\n- [ ] Ask the user: Which street?\n") && read(&at, unknown).contains("\n- [x] Ask the user: Who pays?\n"), "{}", read(&at, unknown));
    // Nor did it keep what it asked there. What was answered here since is no question again, and is done there.
    ours.change(&id, |idea| {
        idea["map"]["told"] = json!([]);
        idea["open"].as_array_mut().unwrap().retain(|o| o["q"] != "Which street?");
        idea["versions"][0]["words"].as_array_mut().unwrap().push(json!({ "asked": "Which street?", "said": "Ours" }));
    });
    assert!(!all(&bring(&ours, &at).unwrap()["open"], "q").contains(&"Which street?"));
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, unknown).contains("\n- [x] Ask the user: Which street?\n"), "{}", read(&at, unknown));
    // Where something else is new there, what is done stays that too.
    let (id, at) = (lending(&ours), ours.at.join("worked on"));
    hand(&ours, &id, 1, &at).unwrap();
    ours.change(&id, |idea| idea["map"] = json!({ "folder": at, "v": 1 }));
    put(&at.join("map").join(unknown), &done(read(&at, unknown) + "- Ask the user: Is it theirs?\n"));
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("## Decision\n\n", "## Decision\n\n- Clubs\n"));
    let there = files(&at);
    assert_eq!(bring(&ours, &at).unwrap()["current"], 2);
    hand(&ours, &id, 2, &at).unwrap();
    assert_eq!(files(&at), there);
    // And what was never asked here is not done because they ask it once more.
    put(&at.join("map").join(unknown), &read(&at, unknown).replace("- [x] Ask the user: Is it", "- [ ] Ask the user: Is it"));
    let there = files(&at);
    hand(&ours, &id, 2, &at).unwrap();
    assert_eq!(files(&at), there);
}

#[test]
fn what_a_map_was_told_is_known_step_by_step_and_a_task_that_moved_is_left_alone() {
    let ours = Ours::new("told-steps");
    let (id, at) = (ours.create("Lend tools"), ours.at.join("project"));
    let adds = || ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"].clone();
    let point = |part: &str, text: &str| json!({ "part": part, "text": text, "basis": "guess" });
    let long = "Neighbours in one building who would rather ask than buy a drill they use once";
    ours.change(&id, |idea| {
        idea["open"] = json!([{ "q": "Who pays?", "how": "later" }]);
        idea["versions"][0]["sheet"] = json!({ "next": [], "points": [point("who", "They `lend`"), point("problem", "They lend"), point("who", long)] });
    });
    hand(&ours, &id, 1, &at).unwrap();
    // Somebody puts the question where it belongs, and a guess with what nobody knows.
    let (unknown, ask, sure) = ("02-discovery/unknowns.md", "- Ask the user: Who pays?\n", "- Confirm with the user: They `lend`\n");
    put(&at.join("map").join(WHO), &read(&at, WHO).replace(sure, ask).replace("than buy", "than\n  buy"));
    put(&at.join("map").join(unknown), &read(&at, unknown).replace(ask, sure));
    let there = files(&at);
    assert_eq!(adds(), 0);
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!(files(&at), there);
    // The same words in another part are another line. One that goes on over two rows is one task.
    let right = |n: u8, text: &str, on: bool| { ours.act(&id, json!({ "do": "confirm", "v": 1, "n": n, "text": text, "on": on })).unwrap(); };
    for on in [true, false] {
        right(1, "They lend", on);
        right(2, long, on);
        assert_eq!(adds(), 2);
        hand(&ours, &id, 1, &at).unwrap();
        let (problem, who, mark) = (read(&at, PROBLEM), read(&at, WHO), if on { "x" } else { " " });
        assert!(problem.contains(&format!("\n- [{mark}] Confirm with the user: They lend\n")), "{problem}");
        assert!(who.contains(&format!("\n- [{mark}] Confirm with the user: Neighbours in one building who would rather ask than\n  buy")) && who.matches("Confirm with").count() == 1, "{who}");
    }
    // Known in one part and a guess in another, they stay that when nobody touched them, and who agrees there does so with the one.
    let (id, at) = (ours.create("Lend books"), ours.at.join("twice"));
    ours.change(&id, |idea| idea["versions"][0]["sheet"] = json!({ "next": [], "points": [point("problem", "Students"), point("who", "Students"), point("instead", "Students")] }));
    hand(&ours, &id, 1, &at).unwrap();
    ours.act(&id, json!({ "do": "confirm", "v": 1, "n": 0, "text": "Students", "on": true })).unwrap();
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!(bring(&ours, &at).unwrap()["versions"].as_array().unwrap().len(), 1);
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("- Confirm", "- [x] Confirm"));
    let standing = |v: usize| all(&bring(&ours, &at).unwrap()["versions"][v]["sheet"]["points"], "basis").join(" ");
    assert_eq!(standing(1), "said said guess");
    // Who wants it confirmed again for the one is not answered by who confirms the other here.
    hand(&ours, &id, 2, &at).unwrap();
    put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("- [x] Confirm", "- [ ] Confirm"));
    ours.act(&id, json!({ "do": "confirm", "v": 2, "n": 2, "text": "Students", "on": true })).unwrap();
    hand(&ours, &id, 2, &at).unwrap();
    assert!(read(&at, PROBLEM).contains("- [ ] Confirm with the user: Students\n") && read(&at, "01-idea/existing-alternatives.md").contains("- [x] Confirm with the user: Students\n"), "{}", read(&at, PROBLEM));
    // Here they see it that way too, and by the time it is opened again that is what was said last there: agreed to since, it is known.
    ours.change(&id, |idea| idea["versions"][1]["sheet"]["points"][0]["basis"] = "guess".into());
    assert_eq!(standing(1), "guess said said");
    put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("- [ ] Confirm", "- [x] Confirm"));
    assert_eq!(standing(2), "said said said");
    // Nor does the one that is known answer for the other where somebody has their own words for what is to be confirmed there.
    let (id, at) = (ours.create("Lend songs"), ours.at.join("own words"));
    ours.change(&id, |idea| idea["versions"][0]["sheet"] = json!({ "next": [], "points": [json!({ "part": "problem", "text": "Students", "basis": "said" }), point("who", "Students")] }));
    hand(&ours, &id, 1, &at).unwrap();
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("Confirm with the user: Students", "Confirm all of it with the user"));
    assert_eq!(bring(&ours, &at).unwrap()["versions"].as_array().unwrap().len(), 1);
    // And what is to be confirmed is about the one that is a guess, in whatever step somebody puts it.
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("- Confirm all of it with the user\n", ""));
    put(&at.join("map/01-idea/value-proposition.md"), &step("in-progress", "## Tasks\n\n- Confirm with the user: Students\n"));
    assert_eq!(bring(&ours, &at).unwrap()["versions"].as_array().unwrap().len(), 1);
}

#[test]
fn a_guess_and_a_question_that_came_from_a_project_go_back_to_it() {
    let ours = Ours::new("project-guess");
    let at = project(&ours, "project", &[("MAP.md", "---\nstage: 1\n---\n# Tools\n\nNeighbours lend.\n"), (WHO, &step("in-progress", "## Decision\n\n- Neighbours in flats\n- People with a cellar\n\n## Tasks\n\n1. [ ] Confirm with the user: Neighbours in flats\n")), ("02-discovery/unknowns.md", &step("in-progress", "## Tasks\n\n- [ ] Ask the user: Which city?\n"))]);
    let id = bring(&ours, &at).unwrap()["id"].as_str().unwrap().to_string();
    let adds = || ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"].clone();
    let right = |v: u8, n: u8, text: &str| { ours.act(&id, json!({ "do": "confirm", "v": v, "n": n, "text": text, "on": true })).unwrap(); };
    assert_eq!(adds(), 0, "it says what its map says");
    right(1, 0, "Neighbours in flats");
    ours.act(&id, json!({ "do": "close", "v": 1, "q": "Which city?" })).unwrap();
    ours.change(&id, |idea| idea["open"].as_array_mut().unwrap().push(json!({ "q": "Who pays?", "how": "later" })));
    // Opened from there again before that went over, it is still what the person said here, and what they answered is no question again.
    let is = |versions: usize, open: &[&str]| { let now = bring(&ours, &at).unwrap(); assert_eq!((now["versions"].as_array().unwrap().len(), all(&now["open"], "q")), (versions, open.to_vec())); };
    is(1, &["Who pays?"]);
    assert_eq!(adds(), 2);
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, WHO).contains("\n1. [x] Confirm with the user: Neighbours in flats\n"), "{}", read(&at, WHO));
    assert!(read(&at, "02-discovery/unknowns.md").ends_with("\n- [x] Ask the user: Which city?\n- [ ] Ask the user: Who pays?\n"), "{}", read(&at, "02-discovery/unknowns.md"));
    // The same with a guess that somebody makes of a line there later.
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("## Tasks\n\n", "## Tasks\n\n- [ ] Confirm with the user: People with a cellar\n"));
    let next = bring(&ours, &at).unwrap();
    assert_eq!((next["versions"].as_array().unwrap().len(), all(&next["versions"][1]["sheet"]["points"], "basis")), (2, vec!["said", "guess"]));
    right(2, 1, "People with a cellar");
    assert_eq!(adds(), 1);
    hand(&ours, &id, 2, &at).unwrap();
    assert!(!read(&at, WHO).contains("- [ ] Confirm"), "{}", read(&at, WHO));
    // Nothing is new there but what somebody asks. It comes along, once, however it is written.
    put(&at.join("map/02-discovery/unknowns.md"), &(read(&at, "02-discovery/unknowns.md") + "- [ ] Ask the user: Since when?\n- [ ] Ask the user: who **pays**?\n"));
    is(2, &["Who pays?", "Since when?"]);
    ours.act(&id, json!({ "do": "close", "v": 2, "q": "Since when?" })).unwrap();
    is(2, &["Who pays?"]);
    assert_eq!(adds(), 1);
    // One that begins with a small letter which grows into another one is itself again.
    ours.change(&id, |idea| idea["open"] = json!([{ "q": "ılık su gerekir mi?", "how": "later" }]));
    hand(&ours, &id, 2, &at).unwrap();
    is(2, &["ılık su gerekir mi?"]);
    // What both came to ask by themselves is one question, in whatever marks and letters.
    ours.change(&id, |idea| idea["open"].as_array_mut().unwrap().push(json!({ "q": "Does **it** rain in May?", "how": "later" })));
    put(&at.join("map/02-discovery/unknowns.md"), &(read(&at, "02-discovery/unknowns.md") + "- [ ] Ask the user: does it rain in may?\n"));
    assert_eq!(adds(), 0);
    is(2, &["ılık su gerekir mi?", "Does **it** rain in May?"]);
    // Nor is it asked there again once somebody is done with it.
    put(&at.join("map/02-discovery/unknowns.md"), &read(&at, "02-discovery/unknowns.md").replace("- [ ] Ask the user: does it", "- [x] Ask the user: does it"));
    assert_eq!(adds(), 0);
}

#[test]
fn what_is_a_guess_again_is_asked_again_and_who_said_it_is_right_stands_there() {
    let ours = Ours::new("guess-again");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let who = "Neighbours in one building (up to 40 flats)";
    let right = |on: bool| ours.act(&id, json!({ "do": "confirm", "v": 1, "n": 1, "text": who, "on": on })).unwrap();
    let (open, done) = (format!("\n- [ ] Confirm with the user: {who}\n"), format!("\n- [x] Confirm with the user: {who}\n"));
    hand(&ours, &id, 1, &at).unwrap();
    right(true);
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, WHO).contains(&done), "{}", read(&at, WHO));
    // They take it back, and what is done there by now is to be done again.
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("status: in-progress", "status: done").replace("- Go over", "- [x] Go over"));
    right(false);
    assert_eq!(ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"], 1);
    hand(&ours, &id, 1, &at).unwrap();
    let is = read(&at, WHO);
    assert!(is.contains(&open) && !is.contains(&done) && is.contains("- [x] Go over") && is.contains("status: in-progress"), "{is}");
    let who_is = |idea: &Value| idea["versions"].as_array().unwrap().last().unwrap()["sheet"]["points"].as_array().unwrap().iter().find(|p| p["part"] == "who").unwrap().clone();
    assert_eq!(who_is(&bring(&ours, &at).unwrap())["basis"], "guess");
    // Somebody else says that it is right: that is who, and not the person themselves.
    ours.change(&id, |idea| { let p = &mut idea["versions"][0]["sheet"]["points"][1]; (p["basis"], p["by"]) = ("said".into(), "Lena".into()) });
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, WHO).contains(&done) && read(&at, WHO).contains(&format!("\n## Notes\n\n- Lena said so: {who}\n")), "{}", read(&at, WHO));
    // One that was known from the beginning was never asked there.
    ours.change(&id, |idea| idea["versions"][0]["sheet"]["points"][0]["basis"] = "guess".into());
    hand(&ours, &id, 1, &at).unwrap();
    assert!(read(&at, "01-idea/problem.md").contains("\n- [ ] Confirm with the user: Tools stand unused\n"), "{}", read(&at, "01-idea/problem.md"));
    // What a later version guesses is to be confirmed and written there. Once it is confirmed, it is only to be written.
    ours.work(&id, json!({ "do": "say", "v": 1, "said": "for one street" }), json!({ "text": "t", "points": [{ "part": "who", "text": "People with a cellar" }] })).unwrap();
    hand(&ours, &id, 2, &at).unwrap();
    let maybe = "Confirm with the user, then write in the Decision, what the idea says now: People with a cellar";
    assert!(read(&at, WHO).contains(&format!("\n- [ ] {maybe}\n")), "{}", read(&at, WHO));
    ours.change(&id, |idea| for p in idea["versions"][1]["sheet"]["points"].as_array_mut().unwrap() { if p["text"] == "People with a cellar" { p["basis"] = "said".into() } });
    hand(&ours, &id, 2, &at).unwrap();
    let is = read(&at, WHO);
    assert!(is.contains(&format!("\n- [x] {maybe}\n")) && is.contains("\n- [ ] Write in the Decision what the idea says now: People with a cellar\n"), "{is}");
    // And a guess again before anybody wrote it, it is to be confirmed first.
    ours.change(&id, |idea| for p in idea["versions"][1]["sheet"]["points"].as_array_mut().unwrap() { if p["text"] == "People with a cellar" { p["basis"] = "guess".into() } });
    hand(&ours, &id, 2, &at).unwrap();
    let is = read(&at, WHO);
    assert!(is.contains(&format!("\n- [ ] {maybe}\n")) && is.contains("\n- [x] Write in the Decision what the idea says now: People with a cellar\n"), "{is}");
    assert_eq!(ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap()["adds"], 0);
}

#[test]
fn the_brief_goes_into_its_two_steps_and_what_the_person_changes_of_it_is_told_there() {
    const FIRST: &str = "03-product-definition/mvp.md";
    const EDGE: &str = "03-product-definition/scope-boundaries.md";
    let ours = Ours::new("brief");
    let (id, at) = (lending(&ours), ours.at.join("project"));
    let line = |of: &str, text: &str, basis: &str| json!({ "of": of, "text": text, "basis": basis });
    let (first, map, works) = ("One person lends one drill", "A map of the street", "5 of 10 flats lend something");
    ours.change(&id, |idea| idea["versions"][0]["brief"] = json!([line("first", first, "guess"), line("not", map, "guess"), line("not", "Payments", "said"), line("works", works, "guess")]));
    hand(&ours, &id, 1, &at).unwrap();
    let ends = "- Go over the step's Done when lines: nobody has checked them yet.\n";
    assert!(read(&at, FIRST).ends_with(&format!("## Decision\n\n- The first version: {first}\n- It works when: {works}\n\n## Tasks\n\n- Confirm with the user: The first version: {first}\n- Confirm with the user: It works when: {works}\n{ends}")), "{}", read(&at, FIRST));
    assert!(read(&at, EDGE).ends_with(&format!("## Decision\n\n- Not in it: {map}\n- Not in it: Payments\n\n## Tasks\n\n- Confirm with the user: Not in it: {map}\n{ends}")), "{}", read(&at, EDGE));
    // They say that the first version is right, put the map into it, and set another number: none of it needs a new version.
    ours.change(&id, |idea| idea["versions"][0]["brief"] = json!([line("first", first, "said"), line("in", map, "said"), line("not", "Payments", "said"), line("works", "Ten loans", "said")]));
    hand(&ours, &id, 1, &at).unwrap();
    let (is, not) = (read(&at, FIRST), read(&at, EDGE));
    for said in [format!("- [x] Confirm with the user: The first version: {first}"), format!("- [x] Confirm with the user: It works when: {works}"), format!("- [ ] Write in the Decision what the idea says now: In it too: {map}"),
        "- [ ] Write in the Decision what the idea says now: It works when: Ten loans".into(), format!("- [ ] Take out of the Decision what the idea no longer says: It works when: {works}")] { assert!(is.contains(&format!("\n{said}\n")), "{said}\n{is}") }
    for said in [format!("- [x] Confirm with the user: Not in it: {map}"), format!("- [ ] Take out of the Decision what the idea no longer says: Not in it: {map}")] { assert!(not.contains(&format!("\n{said}\n")), "{said}\n{not}") }
    let all = files(&at);
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!(files(&at), all, "said twice is said once");
    // Out of it again: what is still to be done about it in the map is not.
    ours.change(&id, |idea| idea["versions"][0]["brief"][1]["of"] = "not".into());
    hand(&ours, &id, 1, &at).unwrap();
    let (is, not) = (read(&at, FIRST), read(&at, EDGE));
    assert!(is.contains(&format!("\n- [x] Write in the Decision what the idea says now: In it too: {map}\n")) && not.contains(&format!("\n- [x] Take out of the Decision what the idea no longer says: Not in it: {map}\n")), "{is}\n{not}");
    assert_eq!((is.matches("- [ ] ").count(), not.matches("- [ ] ").count()), (2, 0), "{is}\n{not}");
    // And into it once more, while a line of it that was right is a guess again.
    ours.change(&id, |idea| { let brief = &mut idea["versions"][0]["brief"]; (brief[1]["of"], brief[0]["basis"]) = ("in".into(), "guess".into()) });
    hand(&ours, &id, 1, &at).unwrap();
    let (is, not) = (read(&at, FIRST), read(&at, EDGE));
    for said in [format!("- [ ] Write in the Decision what the idea says now: In it too: {map}"), format!("- [ ] Confirm with the user: The first version: {first}")] { assert!(is.contains(&format!("\n{said}\n")), "{said}\n{is}") }
    assert!(not.contains(&format!("\n- [ ] Take out of the Decision what the idea no longer says: Not in it: {map}\n")), "{not}");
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

#[test]
fn what_somebody_in_the_project_wrote_to_do_is_theirs() {
    let ours = Ours::new("theirs");
    let own = step("in-progress", "## Tasks\n\n- [ ] Ask the user: whether the city allows it\n- [ ] Question for the owner: is a deposit wanted?\n- [ ] Confirm with the user: the budget for this year\n- [ ] Find out how much it really is: the rent\n- [ ] Measure the cellar\n");
    let at = project(&ours, "project", &[("MAP.md", "---\nstage: 1\n---\n# Tools\n\nNeighbours lend.\n"), (WHO, &step("in-progress", "## Decision\n\n- Neighbours\n")), ("02-discovery/unknowns.md", &own)]);
    let id = bring(&ours, &at).unwrap()["id"].as_str().unwrap().to_string();
    let there = files(&at);
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!(files(&at), there, "brought in and handed back, nothing happens to it");
    // What they did there is not asked again, and what was answered here is nothing to ask there, in whatever words.
    put(&at.join("map/02-discovery/unknowns.md"), &own.replace("- [ ] Measure", "- [x] Measure"));
    for q in ["Whether the city allows it", "Is a deposit wanted?"] { ours.act(&id, json!({ "do": "close", "v": 1, "q": q })).unwrap(); }
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!(read(&at, "02-discovery/unknowns.md"), own.replace("- [ ] Measure", "- [x] Measure").replace("- [ ] Ask", "- [x] Ask").replace("- [ ] Question", "- [x] Question"));
    // One they were done with before was not asked here. Open again there it stays that, and asked here it is asked there.
    let asked = |status: &str, done: &str| step(status, &format!("## Tasks\n\n- {done} Ask the user: Who pays?\n"));
    let (was, is, unknown) = (asked("done", "[x]"), asked("in-progress", "[ ]"), "map/02-discovery/unknowns.md");
    let before = project(&ours, "before", &[("MAP.md", "---\nstage: 1\n---\n# Tools\n\nNeighbours lend.\n"), ("02-discovery/unknowns.md", &was)]);
    let first = bring(&ours, &before).unwrap()["id"].as_str().unwrap().to_string();
    put(&before.join(unknown), &is);
    hand(&ours, &first, 1, &before).unwrap();
    assert_eq!(read(&before, "02-discovery/unknowns.md"), is);
    put(&before.join(unknown), &was);
    ours.change(&first, |idea| idea["open"] = json!([{ "q": "Who pays?", "how": "later" }]));
    hand(&ours, &first, 1, &before).unwrap();
    assert_eq!(read(&before, "02-discovery/unknowns.md"), is);
    // Something else that is to be confirmed puts nothing in doubt that is known here. A line of their own beside it is.
    put(&at.join("map").join(WHO), &step("in-progress", "## Decision\n\n- Neighbours\n- Students too\n\n## Tasks\n\n- [ ] Confirm with the user that a cellar can be used\n"));
    let next = bring(&ours, &at).unwrap();
    assert_eq!(all(&next["versions"][1]["sheet"]["points"], "basis"), ["said", "guess"], "{}", next["versions"][1]["sheet"]);
    let there = files(&at);
    hand(&ours, &id, 2, &at).unwrap();
    assert_eq!(files(&at), there);
    // A guess is one in whatever step they put it, and leaves the lines alone where it was.
    let at = project(&ours, "moved", &[("MAP.md", "---\nstage: 1\n---\n# Drills\n\nNeighbours lend.\n"), (PROBLEM, &step("in-progress", "## Decision\n\n- They are dear\n\n## Tasks\n\n- [ ] Confirm with the user: Students pay\n")), (WHO, &step("in-progress", "## Decision\n\n- Students pay\n"))]);
    assert_eq!(all(&bring(&ours, &at).unwrap()["versions"][0]["sheet"]["points"], "basis"), ["said", "guess"]);
    // The same words can be another line of theirs. Who says here that it is right says so of the one here.
    let own = step("in-progress", "## Decision\n\n- Students\n\n## Tasks\n\n- [ ] Confirm with the user: Students\n");
    let over = |name: &str, points: &[[&str; 2]]| {
        let (id, at) = (ours.create(name), ours.at.join(name));
        ours.change(&id, |idea| idea["versions"][0]["sheet"] = json!({ "next": [], "points": points.iter().map(|[part, basis]| json!({ "part": part, "text": "Students", "basis": basis })).collect::<Value>() }));
        hand(&ours, &id, 1, &at).unwrap();
        (id, at)
    };
    let right = |id: &str, at: &Path, on: bool| { ours.act(id, json!({ "do": "confirm", "v": 1, "n": 0, "text": "Students", "on": on })).unwrap(); hand(&ours, id, 1, at).unwrap(); };
    // The next version, with these parts of the first and new ones.
    let next = |id: &str, at: &Path, parts: &[&str]| {
        ours.change(id, |idea| {
            let mut v = idea["versions"][0].clone();
            (v["id"], v["parent"], v["sheet"]["points"]) = (2.into(), 1.into(), parts.iter().map(|part| json!({ "part": part, "text": "Students", "basis": "said" })).collect());
            idea["versions"].as_array_mut().unwrap().push(v);
        });
        hand(&ours, id, 2, at).unwrap();
    };
    let (id, at) = over("same words", &[["problem", "guess"]]);
    put(&at.join("map").join(WHO), &own);
    for (on, is) in [(true, "[x]"), (false, "[ ]"), (true, "[x]")] {
        right(&id, &at, on);
        assert!(read(&at, WHO) == own && read(&at, PROBLEM).contains(&format!("\n- {is} Confirm with the user: Students\n")), "{}{}", read(&at, WHO), read(&at, PROBLEM));
    }
    assert_eq!(all(&bring(&ours, &at).unwrap()["versions"][1]["sheet"]["points"], "basis"), ["said", "guess"]);
    // Nor is one that is known here in doubt by what is to be confirmed of theirs.
    let (_, at) = over("known", &[["problem", "said"]]);
    put(&at.join("map").join(WHO), &own);
    assert_eq!(all(&bring(&ours, &at).unwrap()["versions"][1]["sheet"]["points"], "basis"), ["said", "guess"]);
    // A step the idea has nothing in, or one that is put off, has lines of its own too.
    for (path, status) in [("03-product-definition/mvp.md", "in-progress"), (WHO, "deferred")] {
        let ((id, at), own) = (over(status, &[["problem", "guess"]]), own.replace("in-progress", status));
        put(&at.join("map").join(path), &own);
        right(&id, &at, true);
        assert_eq!(read(&at, path), own);
    }
    // What is new here is told in its step, though the same words stand in another.
    let (id, at) = over("new here", &[["risk", "said"]]);
    put(&at.join("map").join(WHO), &own);
    put(&at.join("map").join(PROBLEM), &step("in-progress", "## Decision\n\n- They are dear\n"));
    next(&id, &at, &["risk", "problem"]);
    assert!(read(&at, WHO) == own && read(&at, PROBLEM).contains("the idea says now: Students\n"), "{}{}", read(&at, WHO), read(&at, PROBLEM));
    // Put there with its task, it is the one here.
    let (id, at) = over("moved words", &[["problem", "guess"]]);
    put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("- Students\n", "").replace("- Confirm with the user: Students\n", ""));
    put(&at.join("map").join(WHO), &own);
    right(&id, &at, true);
    assert_eq!(read(&at, WHO), own.replace("- [ ]", "- [x]"));
    // What is said of it from here on is said there, and nowhere else: that it is a guess again, or that it is out.
    let left = read(&at, PROBLEM);
    right(&id, &at, false);
    assert_eq!((read(&at, WHO), read(&at, PROBLEM)), (own.clone(), left.clone()));
    next(&id, &at, &[]);
    assert!(read(&at, WHO).contains("- [ ] Take out of the Decision what the idea no longer says: Students\n") && read(&at, PROBLEM) == left, "{}{}", read(&at, WHO), read(&at, PROBLEM));
    // One the idea has in another step too is not looked for there.
    let (id, at) = over("both known", &[["problem", "said"], ["who", "said"]]);
    put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("- Students\n", "- Pupils\n"));
    ours.change(&id, |idea| idea["versions"][0]["sheet"]["points"][0]["basis"] = "guess".into());
    hand(&ours, &id, 1, &at).unwrap();
    assert_eq!([PROBLEM, WHO].map(|path| read(&at, path).contains("Confirm with the user")), [true, false]);
    // It is out wherever they put it, but where the idea has it by now as well.
    for (name, parts) in [("out", &[][..]), ("put there here too", &["who"][..])] {
        let ((id, at), risk) = (over(name, &[["problem", "said"]]), "01-idea/assumptions.md");
        put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("- Students\n", ""));
        for path in [WHO, risk] { put(&at.join("map").join(path), &step("in-progress", "## Decision\n\n- Students\n")); }
        next(&id, &at, parts);
        assert_eq!([PROBLEM, WHO, risk].map(|path| read(&at, path).contains("Take out")), [false, parts.is_empty(), true], "{name}");
    }
    // What they want confirmed of one that is known there is about that one, whatever became of the other.
    let (id, at) = over("two of them", &[["problem", "guess"], ["who", "said"]]);
    put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("- Students\n", "- Pupils\n"));
    put(&at.join("map").join(WHO), &own);
    right(&id, &at, true);
    assert_eq!(read(&at, WHO), own);
    next(&id, &at, &["who"]);
    assert_eq!(read(&at, WHO), own);
    // Nobody agrees with a search by going back to before it. A file with nothing in it is as good as none.
    let (id, at, market) = (lending(&ours), ours.at.join("searched"), "02-discovery/market-research.md");
    hand(&ours, &id, 1, &at).unwrap();
    let found = read(&at, market);
    put(&at.join("map").join(WHO), "\r\n");
    ours.change(&id, |idea| { let mut v = idea["versions"][0].clone(); (v["id"], v["research"], v["sheet"]["points"][1]["text"]) = (2.into(), json!(null), "Students".into()); idea["versions"].as_array_mut().unwrap().push(v); });
    hand(&ours, &id, 2, &at).unwrap();
    assert_eq!(read(&at, market), found);
    // Nor is it done what they wrote instead of what was to be said.
    let (concept, say) = ("01-idea/initial-concept.md", "- [ ] Say in MAP.md what the project is now: ");
    for (v, text) in [(1, "One building first."), (2, "One street.")] {
        ours.change(&id, |idea| idea["versions"][v - 1]["text"] = text.into());
        hand(&ours, &id, v as u8, &at).unwrap();
        assert!(read(&at, concept).contains(&format!("\n{say}{text}\n")), "{}", read(&at, concept));
        if v == 1 { put(&at.join("map").join(concept), &read(&at, concept).replace(text, "One house.")) }
    }
    assert!(read(&at, concept).contains(&format!("\n{say}One house.\n")), "{}", read(&at, concept));
    assert!(read(&at, WHO).starts_with("---\nstatus: in-progress\n") && read(&at, WHO).contains("the idea says now: Students\n"), "{}", read(&at, WHO));
}

#[test]
fn a_line_that_somebody_puts_into_another_step_is_what_it_was_and_a_question_is_one_wherever_it_stands() {
    let ours = Ours::new("elsewhere");
    let (id, at, risk) = (ours.create("Lend tools"), ours.at.join("project"), "01-idea/assumptions.md");
    let point = |part: &str, text: &str, basis: &str| json!({ "part": part, "text": text, "basis": basis });
    ours.change(&id, |idea| idea["versions"][0]["sheet"] = json!({ "next": [], "points": [point("who", "Students", "guess"), point("who", "Neighbours", "said"), point("who", "Builders", "guess"), point("risk", "They lend a drill", "guess"), point("risk", "It rains", "guess")] }));
    hand(&ours, &id, 1, &at).unwrap();
    // They go where something else is to be confirmed, and what is to be confirmed of the one, or was of the other, stays behind. One line there is agreed to.
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("- Students\n- Neighbours\n- Builders\n", "").replace("- Confirm with the user: Builders", "- [x] Confirm with the user: Builders"));
    put(&at.join("map").join(risk), &read(&at, risk).replace("- It rains\n\n", "- It rains\n- Students\n- Neighbours\n- Builders\n\n").replace("- Confirm with the user: They lend a drill\n", "- [x] Confirm with the user: They lend a drill\n- Confirm with the user: the budget\n- Ask the user: Who pays?\n"));
    let there = files(&at);
    let next = bring(&ours, &at).unwrap();
    let is = |next: &Value, n: usize| next["versions"][n]["sheet"]["points"].as_array().unwrap().iter().map(|p| (p["text"].as_str().unwrap().to_string(), p["basis"] == "guess")).collect::<Vec<_>>();
    assert_eq!(is(&next, 1), [("They lend a drill", false), ("It rains", true), ("Students", true), ("Neighbours", false), ("Builders", false)].map(|(says, guess)| (says.to_string(), guess)));
    hand(&ours, &id, 2, &at).unwrap();
    assert_eq!(files(&at), there, "a question that is asked there needs no file of its own");
    // What the person says of them here is done where it stands, and nobody asks it again.
    ours.act(&id, json!({ "do": "confirm", "v": 2, "n": 2, "text": "Students", "on": true })).unwrap();
    ours.act(&id, json!({ "do": "close", "v": 2, "q": "Who pays?" })).unwrap();
    hand(&ours, &id, 2, &at).unwrap();
    assert!(read(&at, WHO).contains("\n- [x] Confirm with the user: Students\n") && read(&at, risk).contains("\n- [x] Ask the user: Who pays?\n"), "{}{}", read(&at, WHO), read(&at, risk));
    let same = bring(&ours, &at).unwrap();
    assert_eq!((same["versions"].as_array().unwrap().len(), &same["open"]), (2, &json!([])));
    // It moves again, and is a guess here before anyone brought that in. Then it is one where it stands, and a line of their own beside it is none.
    put(&at.join("map").join(risk), &read(&at, risk).replace("- Neighbours\n", "- The cellar is dry\n").replace("- Confirm with the user: the budget\n", ""));
    put(&at.join("map").join(PROBLEM), &step("in-progress", "## Decision\n\n- Neighbours\n"));
    ours.change(&id, |idea| idea["versions"][1]["sheet"]["points"][3]["basis"] = "guess".into());
    hand(&ours, &id, 2, &at).unwrap();
    let all = is(&bring(&ours, &at).unwrap(), 2);
    assert!(all.iter().filter(|(says, guess)| says == "Neighbours" && *guess).count() == 1 && all.contains(&("The cellar is dry".into(), false)), "{all:?}");
    // The idea puts one there as well. What is to be confirmed of it goes along.
    let (id, at, dear) = (ours.create("Lend drills"), ours.at.join("sorted"), "Confirm with the user: They are dear");
    ours.change(&id, |idea| {
        idea["versions"][0]["sheet"] = json!({ "next": [], "points": [point("who", "They are dear", "guess")] });
        let mut v = idea["versions"][0].clone();
        (v["id"], v["sheet"]["points"][0]["part"]) = (2.into(), "problem".into());
        idea["versions"].as_array_mut().unwrap().push(v);
    });
    hand(&ours, &id, 1, &at).unwrap();
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("\n- They are dear\n", "\n"));
    put(&at.join("map").join(PROBLEM), &step("in-progress", "## Decision\n\n- They are dear\n"));
    hand(&ours, &id, 2, &at).unwrap();
    assert!(read(&at, PROBLEM).contains(&format!("\n- [ ] {dear}\n")) && read(&at, WHO).contains(&format!("\n- [x] {dear}\n")), "{}{}", read(&at, PROBLEM), read(&at, WHO));
    // Who agrees to one that was moved can take that back, at the place where it was.
    let (id, at) = (ours.create("Lend books"), ours.at.join("taken back"));
    ours.change(&id, |idea| idea["versions"][0]["sheet"] = json!({ "next": [], "points": [point("problem", "Students", "guess"), point("who", "Neighbours", "said")] }));
    hand(&ours, &id, 1, &at).unwrap();
    put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace("- Students\n", ""));
    put(&at.join("map").join(WHO), &read(&at, WHO).replace("- Neighbours\n", "- Neighbours\n- Students\n"));
    for (n, [was, now]) in [["- Confirm", "- [ ] Confirm"], ["- [ ] Confirm", "- [x] Confirm"], ["- [x] Confirm", "- [ ] Confirm"]].into_iter().enumerate() {
        put(&at.join("map").join(PROBLEM), &read(&at, PROBLEM).replace(was, now));
        assert_eq!(is(&bring(&ours, &at).unwrap(), n + 1), [("Neighbours", false), ("Students", n != 1)].map(|(says, guess)| (says.to_string(), guess)), "{now}");
    }
}
