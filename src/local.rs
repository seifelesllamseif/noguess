//! What this computer has: its folders, its own window to choose one, a browser that makes a PDF, and nomiss.
use crate::helpers::{held, secret};
use crate::run::{NEVER, STARTS, find, run, says};
use std::env::{home_dir, temp_dir};
use std::fs::{self, DirBuilder, File};
use std::io;
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use std::os::unix::process::CommandExt;
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::sync::atomic::AtomicBool;
use std::thread::{self, sleep};
use std::time::Duration;

/// A folder as someone writes it, in full: through links, so that two ways to write it are the same one.
pub fn place(folder: &str) -> Result<PathBuf, String> {
    let folder = folder.trim();
    let at = match folder.strip_prefix('~').filter(|rest| rest.is_empty() || rest.starts_with('/')) {
        Some(rest) => home_dir().unwrap_or_default().join(rest.trim_start_matches('/')),
        None => folder.into(),
    };
    if !at.is_absolute() { return Err("Write the whole path, from / or ~".into()) }
    Ok(at.canonicalize().unwrap_or_else(|_| at.components().fold(PathBuf::new(), |mut at, part| {
        if part == Component::ParentDir { at.pop(); } else { at.push(part) }
        at
    })))
}

pub fn short(at: &Path) -> String {
    match home_dir().and_then(|home| at.strip_prefix(home).ok()) {
        Some(rest) if rest.as_os_str().is_empty() => "~".into(),
        Some(rest) => format!("~/{}", rest.display()),
        None => at.display().to_string(),
    }
}

/// The Mac's own, in front of the browser and without an icon in the Dock.
const PANEL: &str = r#"ObjC.import("AppKit")
function run([title, from]) {
  const app = $.NSApplication.sharedApplication, panel = $.NSOpenPanel.openPanel
  app.setActivationPolicy(1)
  panel.canChooseFiles = false
  panel.canChooseDirectories = true
  panel.canCreateDirectories = true
  panel.message = title
  panel.prompt = "Choose"
  panel.directoryURL = $.NSURL.fileURLWithPath(from)
  app.activateIgnoringOtherApps(true)
  return Number(panel.runModal) === 1 ? ObjC.unwrap(panel.URL.path) : ""
}"#;

/// The folder someone picks in the computer's own window: nothing when they close it, none where it has no such window.
pub fn choose(title: &str, from: &Path, gone: &AtomicBool) -> Result<Option<String>, String> {
    let from = from.to_string_lossy();
    if cfg!(target_os = "macos") { return says("osascript", &["-l", "JavaScript", "-e", PANEL, title, &from], None, gone) }
    match says("zenity", &["--file-selection", "--directory", &format!("--title={title}"), &format!("--filename={from}/")], None, gone)? {
        None => says("kdialog", &["--title", title, "--getexistingdirectory", &from], None, gone),
        picked => Ok(picked),
    }
}

/// What can draw a page into a file by itself, without a window: by name where the computer finds programs so, and where a Mac keeps them.
const BROWSERS: [&str; 10] = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "brave-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Chromium.app/Contents/MacOS/Chromium"];
/// Held for as long as one is drawn: what is stopped half way leaves the page behind.
pub static DRAWS: Mutex<()> = Mutex::new(());
/// Said ahead of all else on that page: no script runs there, and nothing is asked of the web.
const ONLY: &str = r#"<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">"#;

/// A page as a PDF, drawn by a browser this computer has. It begins as a new one each time, in a folder of its own that goes with it: nothing
/// the person has in theirs is in there.
pub fn pdf(html: &str) -> Result<Vec<u8>, String> {
    let browser = BROWSERS.iter().find(|browser| find(browser).is_some()).ok_or("No browser here can make one by itself")?;
    let _one = held(&DRAWS);
    let dir = temp_dir().join(format!("noguess-{}", secret()));
    let (page, file, own) = (dir.join("page.html"), dir.join("page.pdf"), dir.join("own"));
    let failed = |e: io::Error| format!("The PDF was not made: {e}");
    let made = DirBuilder::new().mode(0o700).create(&dir).and_then(|()| fs::write(&page, [ONLY, html].concat())).map_err(failed)
        .and_then(|()| run(browser, &["--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--disable-breakpad", "--disable-background-networking",
            "--disable-component-update", "--use-mock-keychain", "--password-store=basic", "--host-resolver-rules=MAP * ~NOTFOUND", "--no-pdf-header-footer",
            &format!("--user-data-dir={}", own.display()), &format!("--print-to-pdf={}", file.display()), &page.to_string_lossy()], "", Duration::from_secs(40), &NEVER, &mut |_| {}))
        .and_then(|_| fs::read(&file).map_err(failed));
    let _ = fs::remove_dir_all(dir);
    made
}

/// Puts nomiss on this computer, once the person pressed the button that says so.
pub fn install(gone: &AtomicBool) -> Result<(), String> {
    run("npm", &["install", "--global", "nomiss"], "", Duration::from_secs(180), gone, &mut |_| {}).map(|_| ())
}

/// nomiss on the map in `project`, at the address it gives, or none where there is no nomiss. It goes on without us, and its own page stops
/// it. `fresh`: the project's agents do not know of the map yet.
pub fn nomiss(project: &Path, fresh: bool) -> Result<Option<String>, String> {
    if fresh && says("nomiss", &["init"], Some(project), &NEVER)?.is_none() { return Ok(None) }
    let Some(program) = find("nomiss") else { return Ok(None) };
    // Into a file: what it says once we are gone has to go somewhere too.
    let dir = temp_dir().join(format!("noguess-{}", secret()));
    let begin = || -> io::Result<_> {
        DirBuilder::new().mode(0o700).create(&dir)?;
        let out = File::options().write(true).create_new(true).mode(0o600).open(dir.join("said"))?;
        let _one = held(&STARTS);
        Command::new(program).arg("serve").current_dir(project).process_group(0).stdin(Stdio::null()).stdout(out.try_clone()?).stderr(out).spawn()
    };
    let opened = begin().map_err(|e| format!("nomiss: {e}")).and_then(|mut it| {
        let mut said = String::new();
        for _ in 0..100 {
            let over = !matches!(it.try_wait(), Ok(None));
            said = fs::read_to_string(dir.join("said")).unwrap_or(said);
            if let Some(url) = re!(r"http://127\.0\.0\.1:\d+/\S*").find(&said) {
                let url = url.as_str().to_string();
                thread::spawn(move || it.wait()); // or it would stay a dead one of ours
                return Ok(Some(url));
            }
            if over { return Err(format!("nomiss: {}", said.trim().lines().last().unwrap_or("it ended without a word"))) }
            sleep(Duration::from_millis(100));
        }
        thread::spawn(move || it.wait());
        Err("nomiss did not open its page".into())
    });
    let _ = fs::remove_dir_all(dir);
    opened
}
