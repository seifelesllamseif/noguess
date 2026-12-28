//! Think an idea through, version by version. This is the command: it serves the page on this computer until it is stopped.
#[macro_use]
mod helpers;
mod act;
mod handover;
mod http;
mod idea;
mod local;
mod page;
mod run;
mod server;
mod share;
mod store;
mod think;
mod tunnel;
mod update;
mod web;

use std::fs::{File, TryLockError};
use std::io::{self, ErrorKind, IsTerminal, Read, Seek, Write, stdout};
use std::net::TcpListener;
use std::process::ExitCode;
use std::thread::sleep;
use std::time::Duration;

fn say(line: &str) -> Result<(), String> {
    let _ = writeln!(stdout(), "{line}"); // whoever read along may be gone: that is no reason to end
    Ok(())
}

fn help() -> String {
    format!("noguess: think an idea through, version by version

Usage: noguess [folder] [options]

It gives you a link to open in your browser, and runs until you press Ctrl-C.
In a project with a nomiss map, or with the folder of one, it opens the idea behind it.
Your ideas are files in {}.

Options:
  --port <n>     Port to try first [default: 6410, or NOGUESS_PORT]
  -V, --version  Print the version
  -h, --help     Print this", store::dir().display())
}

fn begin() -> Result<(), String> {
    let mut args = std::env::args_os().skip(1).map(|arg| arg.to_string_lossy().into_owned());
    let mut port = std::env::var("NOGUESS_PORT").ok().filter(|port| !port.is_empty()).unwrap_or("6410".into());
    let mut folder = None;
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "-h" | "--help" => return say(&help()),
            "-V" | "--version" => return say(concat!("noguess ", env!("CARGO_PKG_VERSION"))),
            "--port" => port = args.next().ok_or("--port needs a number")?,
            other if folder.is_none() && !other.starts_with('-') => folder = Some(other.to_string()),
            other => port = other.strip_prefix("--port=").ok_or(format!("Unknown option '{other}': noguess --help has them all"))?.into(),
        }
    }
    // The project they name, or else the one they are in, wherever that is. The page brings it in: one noguess alone writes to the ideas.
    let mut at = std::path::absolute(folder.as_deref().unwrap_or(".")).unwrap_or_default();
    while folder.is_none() && !at.join("map/MAP.md").exists() && !at.join(".git").exists() && at.pop() {}
    let from = match handover::bring(&at.to_string_lossy(), &|_, _| None) {
        Ok(its) => its.folder,
        Err(why) if folder.is_some() => return Err(why),
        Err(_) => String::new(),
    };
    let first: u16 = port.parse().map_err(|_| format!("{port} is no port"))?;
    let failed = |e: io::Error| format!("{}: {e}", store::dir().display());
    store::make().map_err(failed)?;

    // One for one folder of ideas: two would write over each other. The lock goes with whoever holds it, however they end.
    let mut running = File::options().read(true).write(true).create(true).truncate(false).open(store::dir().join(".running")).map_err(failed)?;
    if let Err(TryLockError::WouldBlock) = running.try_lock() {
        // It writes its port there once it has one, and its key before that.
        for _ in 0..20 {
            let mut at = String::new();
            running.rewind().and_then(|()| running.read_to_string(&mut at)).map_err(failed)?;
            if let (Ok(at), Some(key)) = (at.parse(), store::key()) { return say(&format!("noguess is open already: {}", server::link(at, &key, &from))) }
            sleep(Duration::from_millis(100));
        }
        return Err("it is open already".into());
    }
    running.set_len(0).map_err(failed)?;
    let key = store::open().map_err(failed)?;
    for port in first..=first.saturating_add(20) {
        match TcpListener::bind(("127.0.0.1", port)) {
            Ok(listener) => {
                let port = listener.local_addr().map_err(failed)?.port(); // of 0 it is any that is free
                running.write_all(port.to_string().as_bytes()).map_err(failed)?;
                say(&format!("noguess: {}", server::link(port, &key, &from)))?;
                // Whoever looks at a terminal; an agent that started it reads the link alone.
                if stdout().is_terminal() { say("Press Ctrl-C to stop it")? }
                server::serve(listener, key)
            }
            Err(e) if e.kind() == ErrorKind::AddrInUse => say(&format!("port {port} is in use, trying the next one"))?,
            Err(e) => return Err(format!("port {port}: {e}")),
        }
    }
    Err("no port is free".into())
}

fn main() -> ExitCode {
    // A relative folder in PATH, or an empty one, is wherever noguess runs: no program is started from there, by noguess or by what it starts.
    if let Some(path) = std::env::var_os("PATH") && let Ok(path) = std::env::join_paths(std::env::split_paths(&path).filter(|dir| dir.is_absolute())) {
        // Before anything else runs.
        unsafe { std::env::set_var("PATH", path) }
    }
    match begin() {
        Ok(()) => ExitCode::SUCCESS,
        Err(why) => { helpers::tell(&format!("noguess: {why}")); ExitCode::FAILURE }
    }
}
