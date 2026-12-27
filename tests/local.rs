//! This computer's own: where its projects are, its window to pick a folder, and nomiss.
mod common;
use common::{Ours, all, ask, put, runs, soon};
use serde_json::{Value, json};
use std::fs;
use std::io::Write;
use std::net::TcpStream;
use std::os::unix::fs::symlink;
use std::path::Path;
use std::time::{Duration, SystemTime};

/// A project with a map, worked on so many days ago.
fn project(at: &Path, ago: u64, says: &str) {
    let file = at.join("map/MAP.md");
    put(&file, &format!("---\nstage: 1\n{says}---\n# {}\n", at.file_name().unwrap().display()));
    fs::File::options().write(true).open(file).unwrap().set_modified(SystemTime::now() - Duration::from_secs(ago * 86400)).unwrap();
}
/// An idea that is built there.
fn built(ours: &Ours, name: &str, folder: &str) -> String {
    let id = ours.create(name);
    ours.change(&id, |idea| { idea["versions"][0]["sheet"] = json!({ "points": [], "next": [] }); if !folder.is_empty() { idea["map"] = json!({ "folder": folder, "v": 1 }) } });
    id
}
/// What the window for a folder gives, whichever this computer has.
fn window(ours: &Ours, does: &str) {
    for program in ["osascript", "zenity"] { ours.does(program, does) }
}

#[test]
fn the_projects_with_a_map_are_found_the_last_one_worked_on_first_and_nowhere_a_mac_asks_about() {
    let ours = Ours::new("projects");
    let projects = || ours.ask("GET /api/projects", None).unwrap();
    assert_eq!(projects(), json!([]));
    project(&ours.home("work/socks"), 9, "");
    project(&ours.home("work/a/b/bread"), 2, "");
    project(&ours.home("work/socks/inside"), 0, "");
    project(&ours.home("work/api"), 1, "product: ../socks\n");
    project(&ours.home("work/site/docs"), 0, "");
    put(&ours.home("work/site/package.json"), "{}");
    for no in ["Documents/tax", ".cache/x", "work/node_modules/y", "work/a/b/c/deep"] { project(&ours.home(no), 0, "") }
    assert_eq!(projects(), json!([{ "folder": "~/work/a/b/bread", "name": "bread" }, { "folder": "~/work/socks", "name": "socks" }]));
    put(&ours.home("work/socks/.git/index"), "");
    assert_eq!(projects()[0]["name"], "socks");
    // One that is known stands for where its neighbours are.
    for name in ["one", "two"] { project(&ours.at.join("elsewhere").join(name), 3, "") }
    built(&ours, "One", ours.at.join("elsewhere/one").to_str().unwrap());
    let mut names: Vec<String> = all(&projects(), "name").into_iter().map(String::from).collect();
    names.sort();
    assert_eq!(names, ["bread", "one", "socks", "two"]);
}

#[test]
fn an_idea_is_built_in_a_folder_of_its_own_beside_the_last_project_or_where_they_say() {
    let ours = Ours::new("spot");
    let spot = |id: &str| ours.ask(&format!("GET /api/projects?id={id}"), None).unwrap();
    let id = built(&ours, "Lend it, again!", "");
    assert_eq!(spot(&id), json!({ "folder": "~/lend-it-again", "there": false }));
    project(&ours.home("work/socks"), 1, "");
    assert_eq!(spot(&id)["folder"], "~/work/lend-it-again");
    fs::create_dir(ours.home("work/lend-it-again")).unwrap();
    assert_eq!(spot(&id)["folder"], "~/work/lend-it-again-2");
    assert_eq!(spot(&built(&ours, "أدوات الجيران", ""))["folder"], "~/work/my-idea");
    assert_eq!(spot(&built(&ours, "Crème Brûlée", ""))["folder"], "~/work/creme-brulee");
    assert_eq!(spot(&built(&ours, "Lend", "~/work/socks")), json!({ "folder": "~/work/socks", "there": true, "adds": null }));
    assert_eq!(spot(&built(&ours, "Lend", "~/work/gone")), json!({ "folder": "~/work/gone", "there": false, "adds": null }));
    // Where they say, in the computer's own window: the project itself, unless that only holds others.
    let choose = |id: &str| ours.ask("POST /api/projects", Some(json!({ "do": "choose", "id": id }))).unwrap();
    assert_eq!(choose(&id), Value::Null, "there is no such window here");
    window(&ours, r#"printf '%s\n' "$*" > "$HERE/said-to"; cat "$HERE/picked""#);
    for (picked, is) in [("work/site", json!({ "folder": "~/work/site", "there": true })), ("work", json!({ "folder": "~/work/lend-it-again-2", "there": false })), ("", json!({ "folder": "~/lend-it-again", "there": false })), ("empty here", json!({ "folder": "~/empty here", "there": true })), ("repo", json!({ "folder": "~/repo", "there": true }))] {
        if picked == "work/site" { put(&ours.home("work/site/package.json"), "{}") }
        if picked == "repo" { put(&ours.home("repo/.git/index"), "") }
        fs::create_dir_all(ours.home(picked)).unwrap();
        fs::write(ours.at.join("picked"), format!("{}\n", ours.home(picked).display())).unwrap();
        assert_eq!(choose(&id), is, "{picked}");
    }
    assert!(ours.read("said-to").contains("Where is this idea built?") && ours.read("said-to").contains(ours.home("work").to_str().unwrap()));
    fs::write(ours.at.join("picked"), format!("{}\n", ours.home("work").display())).unwrap();
    assert_eq!(choose(""), json!({ "folder": "~/work" }), "for a project it is what they picked");
    window(&ours, "exit 1");
    assert_eq!(choose(&id), json!({ "folder": "" }), "they closed it");
}

#[test]
fn the_window_closes_when_the_page_goes_away() {
    let ours = Ours::new("window");
    window(&ours, r#"echo $$ > "$HERE/pid"; exec sleep 60"#);
    let mut page = TcpStream::connect(("127.0.0.1", ours.port)).unwrap();
    let body = r#"{"do":"choose"}"#;
    write!(page, "POST /api/projects HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nAuthorization: Bearer {}\r\nContent-Length: {}\r\n\r\n{body}", ours.port, ours.key, body.len()).unwrap();
    assert!(soon(|| ours.read("pid").ends_with('\n')));
    let pid = ours.read("pid");
    assert!(runs(&pid));
    drop(page);
    assert!(soon(|| !runs(&pid)), "it stays");
}

#[test]
fn a_folder_is_the_same_one_however_it_is_written_and_a_project_that_was_moved_is_still_its_ideas() {
    let ours = Ours::new("moved");
    let id = built(&ours, "Lend", "");
    let hand = |folder: &str| ours.act(&id, json!({ "do": "hand", "v": 1, "folder": folder })).map(|idea| idea["map"]["folder"].clone());
    fs::create_dir_all(ours.home("work")).unwrap();
    symlink(ours.home("work"), ours.home("link")).unwrap();
    assert_eq!(hand(" ~/link/../link/moves/ ").unwrap(), "~/work/moves");
    fs::rename(ours.home("work/moves"), ours.home("work/moved")).unwrap();
    assert_eq!(hand("~/work/moved").unwrap(), "~/work/moved");
    // A copy of it is not.
    project(&ours.home("work/copy"), 0, "");
    assert_eq!(hand("~/link/copy").unwrap_err(), "~/work/copy/map is there already");
}

#[test]
fn nomiss_opens_on_the_project_at_the_address_it_gives_whether_it_is_open_already_or_not_there() {
    let ours = Ours::new("nomiss");
    let id = built(&ours, "Socks", "");
    let folder = ours.home("work/socks");
    assert_eq!(ours.act(&id, json!({ "do": "hand", "v": 1, "folder": folder })).unwrap()["map"], json!({ "folder": "~/work/socks", "v": 1, "told": {}, "fresh": true }));
    let open = || ours.ask("POST /api/projects", Some(json!({ "do": "open", "id": id })));
    assert_eq!(open(), Ok(Value::Null), "there is no nomiss");
    let (page, wrote) = ("http://127.0.0.1:6421/#k=0123456789abcdef", r#"echo "$PWD $1" >> "$HERE/log"; "#);
    ours.does("nomiss", &format!("{wrote}[ \"$1\" = init ] && exit 0\necho 'port 6420 shows another map, trying the next one'\necho 'nomiss map for socks: {page}  (live)'\nexec sleep 2"));
    assert_eq!(open(), Ok(json!({ "url": page })));
    let at = folder.canonicalize().unwrap();
    assert_eq!(ours.log("log"), [format!("{} init", at.display()), format!("{} serve", at.display())]);
    assert_eq!(ours.get(&id)["map"], json!({ "folder": "~/work/socks", "v": 1, "told": {} }));
    ours.does("nomiss", &format!("{wrote}echo 'socks is already served: {page}  (live)'"));
    assert_eq!(open(), Ok(json!({ "url": page })));
    assert_eq!(ours.log("log"), [format!("{} serve", at.display())], "what its agents know already is not told again");
    ours.does("nomiss", "echo reading >&2; echo 'map/MAP.md cannot be read' >&2; exit 1");
    assert_eq!(open(), Err("nomiss: map/MAP.md cannot be read".into()));
    fs::remove_dir_all(folder.join("map")).unwrap();
    assert_eq!(open(), Err("No map in ~/work/socks any more".into()));
    let left: Vec<_> = fs::read_dir(&ours.at).unwrap().flatten().map(|file| file.file_name()).filter(|name| name.to_string_lossy().starts_with("noguess-")).collect();
    assert!(left.is_empty(), "{left:?}");
}

#[test]
fn nomiss_is_put_here_when_they_say_so() {
    let ours = Ours::new("install");
    let install = || ours.ask("POST /api/projects", Some(json!({ "do": "install" })));
    assert_eq!(install().unwrap_err(), "`npm` is not installed, or not on PATH.");
    ours.does("npm", r#"echo "$*" > "$HERE/log""#);
    assert_eq!((install(), ours.log("log")), (Ok(Value::Null), vec!["install --global nomiss".to_string()]));
    ours.does("npm", "echo \"npm error code EACCES\nnpm error Error: EACCES: permission denied, mkdir '/usr/lib/node_modules/nomiss'\nnpm error A complete log of this run can be found in: /tmp/x.log\" >&2; exit 1");
    assert_eq!(install().unwrap_err(), "npm: EACCES: permission denied, mkdir '/usr/lib/node_modules/nomiss'");
}

#[test]
fn a_pdf_is_drawn_by_a_browser_in_a_private_folder_that_goes_with_it() {
    let ours = Ours::new("pdf");
    let draw = || ask(ours.port, "POST /api/pdf", &[("Authorization", &format!("Bearer {}", ours.key))], Some(&json!({ "html": "<title>Tools</title><p>é" })));
    let open = r#"printf '%s\n' "$@" > "$HERE/args"; for at in "$@"; do case $at in --print-to-pdf=*) to=${at#*=};; esac; done; ls -ld "$(dirname "$to")" > "$HERE/room"; cat "$at" > "$HERE/drawn""#;
    ours.does("google-chrome", &format!("{open}\nprintf '%%PDF é' > \"$to\""));
    let got = draw();
    assert_eq!((got.code, got.header("content-type"), got.header("cache-control"), got.text().as_str()), (200, "application/pdf", "no-store", "%PDF é"));
    let (args, drawn) = (ours.read("args"), ours.read("drawn"));
    let meta = drawn.find("<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'\">").unwrap();
    assert!(meta < drawn.find("<title>Tools").unwrap() && drawn.ends_with("<p>é"), "it says what may not happen there before anything else: {drawn}");
    assert!(ours.read("room").starts_with("drwx------"), "somebody else here can look into it: {}", ours.read("room"));
    assert!(!args.contains(&ours.key) && args.contains("--headless\n") && args.contains("--host-resolver-rules=MAP * ~NOTFOUND\n") && !args.contains("--no-sandbox"), "{args}");
    let room = || fs::read_dir(&ours.at).unwrap().filter(|f| f.as_ref().unwrap().file_name().to_string_lossy().starts_with("noguess-")).count();
    assert_eq!(room(), 0, "what was drawn is still lying there");
    // One that ends without a file, and one that fails: the page prints it itself then.
    for (does, why) in [("", "The PDF was not made: "), ("echo 'no display' >&2; exit 1", "google-chrome: no display")] {
        ours.does("google-chrome", &format!("{open}\n{does}"));
        let got = draw();
        assert!(got.code == 400 && got.json()["error"].as_str().unwrap().starts_with(why), "{}", got.text());
        assert_eq!(room(), 0);
    }
    assert_eq!(ask(ours.port, "POST /api/pdf", &[], Some(&json!({ "html": "" }))).code, 401);
}
