//! A newer noguess, from a stand-in for GitHub and for npm: nothing is asked of either, and nothing on this computer is replaced.
mod common;
use common::{Ours, folder, noguess, put, soon};
use serde_json::{Value, json};
use std::fs;
use std::os::unix::fs::{PermissionsExt, symlink};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::thread;

/// GitHub: the latest is 9.9.9, and one that is not out yet is written ahead of it.
const GITHUB: &str = r##"
echo asked >> "$HERE/asked"
case "$*" in
  *releases/latest*) printf 'https://github.com/seifelesllamseif/noguess/releases/tag/v9.9.9';;
  *CHANGELOG.md*) printf '# Changelog\n\n## 10.0.0\n\n- Not out\n\n## 9.9.9 (2027-01-02)\n\n- **Better.** Much\n';;
  *) exit 1;;
esac
"##;

/// One that npm put there, which another one can take the place of.
fn installed(name: &str) -> (Ours, PathBuf) {
    let at = folder(name);
    for dir in ["bin", "does", "home"] { fs::create_dir(at.join(dir)).unwrap() }
    for tool in ["sleep", "chmod", "mv"] { symlink(Path::new("/bin").join(tool), at.join("bin").join(tool)).unwrap() }
    let exe = at.join("lib/node_modules/noguess-cli/noguess");
    put(&exe, "");
    fs::remove_file(&exe).unwrap();
    fs::copy(env!("CARGO_BIN_EXE_noguess"), &exe).unwrap();
    // The same surroundings as ever, with that one in its place.
    let usual = noguess(&at, &["--port", "0"]);
    let mut it = Command::new(&exe);
    it.args(usual.get_args()).env_clear().envs(usual.get_envs().filter_map(|(name, value)| Some((name, value?)))).stdin(std::process::Stdio::null());
    let ours = Ours::by(at, it);
    ours.does("curl", GITHUB);
    (ours, exe)
}

#[test]
fn the_page_puts_the_newest_in_the_place_of_this_one() {
    // In one test: on Linux a program does not start while another test starts one in the middle of its copy.
    one_built_from_its_source_and_one_without_a_network_say_so();
    let (ours, exe) = installed("update");
    let is = ours.ask("GET /api/update", None).unwrap();
    assert_eq!((&is["version"], &is["latest"], &is["newer"], &is["why"]), (&json!(env!("CARGO_PKG_VERSION")), &json!("9.9.9"), &json!(true), &Value::Null));
    assert_eq!(is["releases"], json!([{ "version": "9.9.9", "date": "2027-01-02", "says": "- **Better.** Much" }]));
    // Whoever asks again gets what was found: GitHub is not asked each time a page opens.
    for path in ["GET /api/update", "GET /api/update?fresh=1"] { ours.ask(path, None).unwrap(); }
    assert_eq!(ours.log("asked").len(), 2);

    // npm without a network: the one that runs goes on.
    ours.does("npm", "echo 'npm error network ENOTFOUND registry.npmjs.org' >&2; exit 1");
    assert!(ours.ask("POST /api/update", Some(json!({}))).unwrap_err().contains("ENOTFOUND"));
    // npm says that all went well, and brought nothing.
    ours.does("npm", "exit 0");
    assert!(ours.ask("POST /api/update", Some(json!({}))).unwrap_err().contains("not there"));
    let id = ours.create("Lend tools");

    let new = ours.at.join("new");
    put(&new, &format!("#!/bin/sh\n[ \"$1\" = --version ] && echo 'noguess 9.9.9' || echo \"$$ $*\" > '{}'\n", ours.at.join("became").display()));
    fs::set_permissions(&new, fs::Permissions::from_mode(0o755)).unwrap();
    // Two pages ask for it at once: npm would write over itself. One brings it, and the other has no answer from the one that is gone.
    ours.does("npm", &format!("echo \"$*\" >> \"$HERE/npm\"; sleep 0.5; mv '{}' '{}'", new.display(), exe.display()));
    let brought = thread::scope(|scope| [(), ()].map(|()| scope.spawn(|| ours.ask("POST /api/update", Some(json!({}))))).map(|page| page.join().is_ok_and(|said| said.is_ok())));
    assert_eq!(brought.iter().filter(|one| **one).count(), 1);
    assert!(soon(|| !ours.read("became").trim().is_empty()), "the new one was not started: {}", ours.read("said"));
    assert_eq!(ours.read("npm").trim(), "install -g noguess-cli@latest");
    assert_eq!(ours.read("became").trim(), format!("{} --port {}", ours.it.id(), ours.port), "it is not in the same place");
    assert!(ours.read(&format!("ideas/{id}.json")).contains("Lend tools"));
}

fn one_built_from_its_source_and_one_without_a_network_say_so() {
    let ours = Ours::new("update-not");
    ours.does("curl", "echo 'curl: (6) Could not resolve host' >&2; exit 6");
    assert_eq!(ours.ask("GET /api/update", None).unwrap_err(), "GitHub did not answer");
    assert!(ours.ask("POST /api/update", Some(json!({}))).is_err());

    let ours = Ours::new("update-source");
    ours.does("curl", GITHUB);
    assert!(ours.ask("GET /api/update", None).unwrap()["why"].as_str().unwrap().contains("built from its source"));
    assert!(ours.ask("POST /api/update", Some(json!({}))).unwrap_err().contains("built from its source"));
}
