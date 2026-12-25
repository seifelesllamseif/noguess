//! Whether a newer noguess is out, what changed in it, and putting it in the place of this one, the way this one came here.
use crate::helpers::{held, tell};
use crate::run::{NEVER, find, run};
use serde_json::{Value, json};
use std::cmp::Ordering;
use std::env::{current_exe, temp_dir};
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
const HOME: &str = "https://github.com/seifelesllamseif/noguess";
const RAW: &str = "https://raw.githubusercontent.com/seifelesllamseif/noguess";
/// For how long what was found counts, and how soon someone who asks again gets a new answer.
const KEEP: Duration = Duration::from_secs(3600);
const AGAIN: Duration = Duration::from_secs(60);

/// The newest version there is, and its changelog.
type Found = Result<(String, String), String>;
static SEEN: Mutex<Option<(Instant, Found)>> = Mutex::new(None);

fn numbers(version: &str) -> Vec<u64> {
    version.split('.').map(|n| n.parse().unwrap_or(0)).collect()
}
fn is_newer(one: &str, than: &str) -> bool {
    numbers(one).cmp(&numbers(than)) == Ordering::Greater
}

fn look(fresh: bool) -> Found {
    let mut seen = held(&SEEN);
    if let Some((at, found)) = &*seen && at.elapsed() < if fresh { AGAIN } else { KEEP } { return found.clone() }
    let curl = |args: &[&str]| run("curl", &[&["-fsS", "--connect-timeout", "4", "--max-time", "8"], args].concat(), "", Duration::from_secs(10), &NEVER, &mut |_| {});
    // GitHub sends whoever asks for the latest release on to that one: its name is in the address, and no page is read.
    let found = curl(&["-o", "/dev/null", "-w", "%{redirect_url}", &format!("{HOME}/releases/latest")]).ok()
        .and_then(|to| re!(r"/tag/v(\d+\.\d+\.\d+)\s*$").captures(&to).map(|at| at[1].to_string()))
        .map(|latest| (latest, curl(&[&format!("{RAW}/main/CHANGELOG.md")]).unwrap_or_default()))
        .ok_or("GitHub did not answer".to_string());
    *seen = Some((Instant::now(), found.clone()));
    found
}

/// The releases of a changelog, newest first, without those that are written ahead of the latest. The page makes sense of their Markdown.
fn releases(changelog: &str, latest: &str) -> Vec<Value> {
    changelog.split("\n## ").skip(1).filter_map(|part| {
        let (head, says) = part.split_once('\n').unwrap_or((part, ""));
        let is = re!(r"^(\d+\.\d+\.\d+)(?: \((\d{4}-\d{2}-\d{2})\))?").captures(head)?;
        (!is_newer(&is[1], latest)).then(|| json!({ "version": is[1], "date": is.get(2).map(|date| date.as_str()), "says": says.trim() }))
    }).collect()
}

/// What puts the latest in the place of the program at `exe`: that is up to how it came here. Or why nothing here can.
fn way(exe: &Path, latest: &str) -> Result<Vec<String>, &'static str> {
    let at = exe.to_string_lossy().to_lowercase();
    let has = |parts: &[&str]| parts.iter().any(|part| at.contains(part));
    let words = |all: &[&str]| Ok(all.iter().map(|word| word.to_string()).collect());
    if has(&["/target/debug/", "/target/release/"]) { return Err("This one was built from its source: pull that and build it again") }
    if has(&["/_npx/", "/bunx-", "/dlx-", "/dlx/"]) { return Err("It was started without being installed: start it again to get the newest") }
    if has(&["/cellar/", "/homebrew/", "/linuxbrew/"]) { return words(&["brew", "upgrade", "seifelesllamseif/tap/noguess"]) }
    if has(&["/.bun/"]) { return words(&["bun", "add", "-g", "noguess-cli@latest"]) }
    // For a day pnpm takes `latest` to be an older release; one asked for by its number it installs.
    if has(&["/pnpm/", "/.pnpm/"]) { return words(&["pnpm", "add", "-g", &format!("noguess-cli@^{latest}")]) }
    if has(&["/yarn/"]) { return words(&["yarn", "global", "add", "noguess-cli@latest"]) }
    if has(&["/node_modules/"]) { return words(&["npm", "install", "-g", "noguess-cli@latest"]) }
    if has(&["/.cargo/bin/"]) { return words(&["cargo", "install", "--git", HOME, "--tag", &format!("v{latest}"), "--locked", "--force"]) }
    let dir = exe.parent().unwrap_or(exe).to_string_lossy();
    words(&["sh", "-c", &format!("curl -fsSL --connect-timeout 15 --max-time 60 {RAW}/v{latest}/packaging/install.sh | NOGUESS_INSTALL_DIR=\"$0\" NOGUESS_VERSION={latest} sh"), &dir])
}

fn ours() -> PathBuf {
    current_exe().and_then(|exe| exe.canonicalize()).unwrap_or_default()
}

/// This version, the latest one with what changed, and whether a press can bring it here.
pub fn status(fresh: bool) -> Result<Value, String> {
    let (latest, changelog) = look(fresh)?;
    let newer = is_newer(&latest, VERSION);
    let why = way(&ours(), &latest).err().filter(|_| newer);
    Ok(json!({ "version": VERSION, "latest": latest, "newer": newer, "why": why, "releases": releases(&changelog, &latest) }))
}

/// Gets the latest, and gives where it is: in the place of this one, or in PATH, where a package manager gave it another one.
pub fn update() -> Result<PathBuf, String> {
    let (latest, _) = look(false)?;
    if !is_newer(&latest, VERSION) { return Err("This is the newest already".into()) }
    let exe = ours();
    let words = way(&exe, &latest)?;
    tell(&format!("noguess: {}", words.join(" ")));
    let args: Vec<&str> = words[1..].iter().map(String::as_str).collect();
    let came = run(&words[0], &args, "", Duration::from_secs(600), &NEVER, &mut |_| {});
    // What it says of itself counts: some end badly over something else, and some end well without it.
    let is_new = |at: &PathBuf| at.to_str().and_then(|at| run(at, &["--version"], "", Duration::from_secs(10), &NEVER, &mut |_| {}).ok()).is_some_and(|said| said.trim() == format!("noguess {latest}"));
    match [Some(exe), find("noguess")].into_iter().flatten().find(is_new) {
        Some(new) => Ok(new),
        None => Err(came.err().unwrap_or(format!("{latest} is not there to install yet: try again in a few minutes"))),
    }
}

/// Goes on as the new one, in this one's place: the port and the ideas are let go of as it begins, and what this one started ends.
pub fn becomes(new: &Path, port: u16) {
    let why = Command::new(new).args(["--port", &port.to_string()]).current_dir(temp_dir()).exec();
    tell(&format!("noguess: {}: {why}", new.display()));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_newest_is_the_highest_number_and_what_is_written_ahead_is_not_out() {
        assert!(is_newer("0.10.0", "0.9.9") && !is_newer("0.1.1", "0.1.1") && !is_newer("0.1.0", "0.1.1"));
        let all = releases("# Changelog\n\n## 0.3.0\n\n- Later\n\n## 0.2.0 (2027-01-02)\n\n- **Now.** Yes\n\n## 0.1.0 (2026-01-02)\n\n- First\n", "0.2.0");
        assert_eq!(all, [json!({ "version": "0.2.0", "date": "2027-01-02", "says": "- **Now.** Yes" }), json!({ "version": "0.1.0", "date": "2026-01-02", "says": "- First" })]);
        assert_eq!(releases(include_str!("../CHANGELOG.md"), "999.0.0").last().unwrap()["version"], "0.1.0", "the changelog cannot be read");
    }

    #[test]
    fn it_is_brought_the_way_it_came() {
        for (at, first) in [("/opt/homebrew/Cellar/noguess/0.1.1/bin/noguess", "brew upgrade"), ("/usr/local/Cellar/noguess/0.1.1/bin/noguess", "brew upgrade"), ("/home/a/.bun/install/global/node_modules/x/noguess", "bun add"),
            ("/home/a/.local/share/pnpm/global/5/node_modules/x/noguess", "pnpm add"), ("/usr/lib/node_modules/noguess-cli/node_modules/x/noguess", "npm install"), ("/home/a/.config/yarn/global/node_modules/x/noguess", "yarn global"),
            ("/home/a/.cargo/bin/noguess", "cargo install"), ("/home/a/.local/bin/noguess", "sh -c")] {
            assert!(way(Path::new(at), "0.2.0").unwrap().join(" ").starts_with(first), "{at}");
        }
        for at in ["/home/a/noguess/target/release/noguess", "/home/a/.npm/_npx/1f/node_modules/x/noguess"] { assert!(way(Path::new(at), "0.2.0").is_err(), "{at}") }
        assert_eq!(way(Path::new("/home/a b/bin/noguess"), "0.2.0").unwrap().last().unwrap(), "/home/a b/bin", "a folder is no part of what the shell reads");
    }
}
